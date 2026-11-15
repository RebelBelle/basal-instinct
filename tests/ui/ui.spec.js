// Automated UI checks: the mechanical findings the design audits kept
// raising (sideways scroll, contrast, focus, tap targets, image weight) run
// on every `npm run check`, so audits can stick to judgment calls.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {
  AXE_TAGS,
  IMAGES,
  MAX_TAB_STOPS,
  OVERFLOW_TOLERANCE_PX,
  THEMES,
  VIEWPORT_HEIGHT,
  VIEWPORT_WIDTHS,
} from './budgets.js';
import { mockSignedIn, mockSignedOut } from './fixtures.js';
import { THEME_STORAGE_KEY } from '../../src/lib/theme.js';

const PAGES = [
  { name: 'Home', mock: mockSignedOut, ready: '.hero-layout' },
  { name: 'Dashboard', mock: mockSignedIn, ready: '.recharts-surface' },
];

async function openPage(page, { mock, ready }, width, theme) {
  await page.addInitScript(
    ([key, value]) => {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        // The page falls back to the device theme.
      }
    },
    [THEME_STORAGE_KEY, theme],
  );
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
  await page.setViewportSize({ width, height: VIEWPORT_HEIGHT });
  await mock(page);
  await page.goto('/');
  await page.locator(ready).first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

// Elements that stick out past the viewport edge without a scrolling or
// clipping parent to contain them. html and body clip, which hides the
// scrollbar but still cuts content off, so scrollWidth can't be trusted.
function findOverflow(tolerance) {
  const viewport = document.documentElement.clientWidth;
  const contained = (element) => {
    for (
      let parent = element.parentElement;
      parent;
      parent = parent.parentElement
    ) {
      if (parent === document.body || parent === document.documentElement)
        return false;
      const style = getComputedStyle(parent);
      if (style.overflowX !== 'visible' || style.clipPath !== 'none')
        return true;
    }
    return false;
  };
  const offenders = [];
  for (const element of document.body.querySelectorAll('*')) {
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) continue;
    const style = getComputedStyle(element);
    // Hidden carousel slides wait off to the side; only shown content counts.
    if (style.visibility === 'hidden' || parseFloat(style.opacity) === 0)
      continue;
    if (rect.right <= viewport + tolerance && rect.left >= -tolerance) continue;
    if (contained(element)) continue;
    if (offenders.some((parent) => parent.contains(element))) continue;
    offenders.push(element);
  }
  return offenders.map((element) => {
    const rect = element.getBoundingClientRect();
    const name = element.className?.baseVal ?? element.className;
    return `${element.tagName.toLowerCase()}.${String(name).trim().replace(/\s+/g, '.')} (${Math.round(rect.left)}..${Math.round(rect.right)} of ${viewport}px)`;
  });
}

function describeFocus() {
  const element = document.activeElement;
  if (!element || element === document.body) return null;
  const read = () => {
    const style = getComputedStyle(element);
    return [
      style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0
        ? `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`
        : 'none',
      style.boxShadow,
      style.backgroundColor,
      style.borderColor,
      style.color,
      style.textDecorationLine,
    ].join('|');
  };
  const focused = read();
  element.blur();
  const resting = read();
  element.focus();
  const rect = element.getBoundingClientRect();
  const name = element.className?.baseVal ?? element.className;
  return {
    label: `${element.tagName.toLowerCase()}${name ? `.${String(name).trim().split(/\s+/)[0]}` : ''} "${(element.getAttribute('aria-label') || element.textContent || '').trim().slice(0, 40)}"`,
    visible:
      rect.width > 0 &&
      rect.height > 0 &&
      getComputedStyle(element).visibility !== 'hidden' &&
      parseFloat(getComputedStyle(element).opacity) > 0,
    indicated: focused !== resting,
  };
}

function imageReport(maxOversize) {
  const bytes = performance
    .getEntriesByType('resource')
    .filter(
      (entry) =>
        entry.initiatorType === 'img' ||
        /\.(png|jpe?g|webp|avif|gif|svg)(\?|$)/.test(entry.name),
    )
    .reduce(
      (total, entry) =>
        total + (entry.encodedBodySize || entry.transferSize || 0),
      0,
    );
  const oversized = [...document.images]
    .filter((image) => image.complete && image.naturalWidth)
    .map((image) => {
      const shown = image.getBoundingClientRect().width * devicePixelRatio;
      return {
        src: image.currentSrc || image.src,
        ratio: shown ? image.naturalWidth / shown : 0,
      };
    })
    .filter(({ ratio }) => ratio > maxOversize)
    .map(
      ({ src, ratio }) =>
        `${src.split('/').pop()} is ${ratio.toFixed(1)}x its shown size`,
    );
  return { bytes, oversized };
}

for (const target of PAGES) {
  test.describe(target.name, () => {
    for (const theme of THEMES) {
      for (const width of VIEWPORT_WIDTHS) {
        test(`${theme} at ${width}px`, async ({ page }) => {
          await openPage(page, target, width, theme);

          await test.step('No sideways overflow', async () => {
            expect
              .soft(await page.evaluate(findOverflow, OVERFLOW_TOLERANCE_PX))
              .toEqual([]);
          });

          await test.step('No axe violations (WCAG 2.2 AA)', async () => {
            const { violations } = await new AxeBuilder({ page })
              .withTags([...AXE_TAGS])
              .analyze();
            const summary = violations.flatMap((violation) =>
              violation.nodes.map((node) => {
                const detail = [...node.any, ...node.all][0]?.message ?? '';
                return `${violation.id}: ${node.target.join(' ')} — ${detail}`;
              }),
            );
            expect.soft(summary).toEqual([]);
          });

          await test.step('Every tab stop is visible and shows focus', async () => {
            const problems = [];
            let first = null;
            for (let stop = 1; stop <= MAX_TAB_STOPS; stop += 1) {
              await page.keyboard.press('Tab');
              const focus = await page.evaluate(describeFocus);
              // Focus left the page or wrapped back to the first stop.
              if (!focus || focus.label === first) break;
              first ??= focus.label;
              const key = `Tab stop ${stop} ${focus.label}`;
              if (!focus.visible)
                problems.push(`${key} is focusable but hidden`);
              else if (!focus.indicated)
                problems.push(`${key} has no visible focus style`);
            }
            expect.soft(problems).toEqual([]);
          });

          await test.step('Images stay within budget', async () => {
            const { bytes, oversized } = await page.evaluate(
              imageReport,
              IMAGES.maxOversize,
            );
            expect.soft(oversized).toEqual([]);
            expect
              .soft(bytes, 'image bytes on the page')
              .toBeLessThanOrEqual(IMAGES.maxPageBytes);
          });
        });
      }
    }
  });
}

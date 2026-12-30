// Automated UI checks: the mechanical findings the design audits kept
// raising (sideways scroll, contrast, focus, tap targets, image weight) run
// on every `npm run check`, so audits can stick to judgment calls.
import { readdirSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {
  AXE_TAGS,
  DEMO_VIEWPORT_WIDTHS,
  IMAGES,
  MAX_TAB_STOPS,
  OVERFLOW_TOLERANCE_PX,
  TEXT_TOLERANCE_PX,
  THEMES,
  VIEWPORT_HEIGHT,
  VIEWPORT_WIDTHS,
} from './budgets.js';
import { mockSignedIn, mockSignedOut } from './fixtures.js';
import { THEME_STORAGE_KEY } from '../../src/lib/theme.js';

async function mockSteadyHistory(page, value) {
  await mockSignedIn(page);
  const end = Date.now();
  const readingCount = 10 * 24 * 12;
  await page.route('**/api/nightscout/readings**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        records: Array.from({ length: readingCount + 1 }, (_, index) => ({
          date: end - (readingCount - index) * 5 * 60 * 1000,
          sgv: value,
        })),
        hasEarlierReadings: true,
      }),
    }),
  );
}

// Tags elements whose text is drawn in the --muted token.
function markMutedText() {
  const probe = document.createElement('span');
  probe.style.color = 'var(--muted)';
  document.body.append(probe);
  const muted = getComputedStyle(probe).color;
  probe.remove();
  for (const element of document.body.querySelectorAll('*')) {
    if (getComputedStyle(element).color === muted)
      element.setAttribute('data-muted-text', '');
  }
}

const PAGES = [
  { name: 'Home', mock: mockSignedOut, path: '/', ready: '.hero-layout' },
  {
    name: 'Dashboard',
    mock: mockSignedIn,
    path: '/',
    ready: '.recharts-surface',
  },
  {
    name: 'Medical Disclaimer',
    mock: mockSignedOut,
    path: '/medical-disclaimer',
    ready: '.disclaimer-page',
  },
  {
    name: 'Settings',
    mock: mockSignedIn,
    path: '/settings',
    ready: '.settings-table',
  },
  {
    name: 'Design System',
    mock: mockSignedOut,
    path: '/design-system',
    ready: '.design-system-layout',
  },
  // Every demo page, so a new demo is checked without editing this list
  ...readdirSync(
    new URL('../../src/design-system/components/', import.meta.url),
  )
    .filter((file) => file.endsWith('.demo.jsx'))
    .map((file) => file.replace('.demo.jsx', ''))
    .map((demo) => ({
      name: `Design System ${demo}`,
      mock: mockSignedOut,
      path: `/design-system#${demo.toLowerCase()}`,
      ready: '.design-system-component',
      widths: DEMO_VIEWPORT_WIDTHS,
    })),
];

async function openPage(page, { mock, path, ready }, width, theme) {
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
  await page.goto(path);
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

// Text that is cut off with an ellipsis or drawn over other text. Each text
// run is measured as laid out, so wrapped lines are checked line by line.
function findTextCollisions(tolerance) {
  const shown = (element) => {
    for (let node = element; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.visibility === 'hidden' || parseFloat(style.opacity) === 0)
        return false;
      if (style.clip !== 'auto' || style.clipPath.startsWith('inset(50%'))
        return false;
    }
    return true;
  };
  const describe = (element) => `"${element.textContent.trim().slice(0, 30)}"`;
  // The part of a text run that its scrolling or clipping parents leave showing
  const visiblePart = (rect, element) => {
    let { left, right, top, bottom } = rect;
    for (let node = element; node; node = node.parentElement) {
      if (node === document.body) break;
      const style = getComputedStyle(node);
      if (style.overflowX === 'visible' && style.overflowY === 'visible')
        continue;
      const box = node.getBoundingClientRect();
      left = Math.max(left, box.left);
      right = Math.min(right, box.right);
      top = Math.max(top, box.top);
      bottom = Math.min(bottom, box.bottom);
    }
    return {
      left,
      right,
      top,
      bottom,
      width: right - left,
      height: bottom - top,
    };
  };
  const problems = [];
  const runs = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let text = walker.nextNode(); text; text = walker.nextNode()) {
    const element = text.parentElement;
    if (!text.textContent.trim() || element.closest('svg, script, style'))
      continue;
    if (!shown(element)) continue;
    const range = document.createRange();
    range.selectNodeContents(text);
    for (const full of range.getClientRects()) {
      const rect = visiblePart(full, element);
      if (rect.width > 1 && rect.height > 1) runs.push({ element, rect });
    }
    const style = getComputedStyle(element);
    if (
      style.textOverflow === 'ellipsis' &&
      element.scrollWidth > element.clientWidth + tolerance
    )
      problems.push(`${describe(element)} is cut off`);
  }
  for (let a = 0; a < runs.length; a += 1)
    for (let b = a + 1; b < runs.length; b += 1) {
      const first = runs[a].rect;
      const second = runs[b].rect;
      const width =
        Math.min(first.right, second.right) - Math.max(first.left, second.left);
      const height =
        Math.min(first.bottom, second.bottom) - Math.max(first.top, second.top);
      if (
        runs[a].element !== runs[b].element &&
        width > tolerance &&
        height > tolerance
      )
        problems.push(
          `${describe(runs[a].element)} overlaps ${describe(runs[b].element)}`,
        );
    }
  return [...new Set(problems)];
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
    // An open menu's trigger keeps its ring while it is open, focused or not
    indicated:
      focused !== resting || element.getAttribute('aria-expanded') === 'true',
  };
}

// Buttons whose name isn't shown as text (an icon, a switch, an initial)
// need a tooltip naming them: a bubble repeating the aria-label, or an
// info tooltip trigger.
function findUnnamedIconButtons() {
  const problems = [];
  for (const button of document.querySelectorAll('button')) {
    const rect = button.getBoundingClientRect();
    const label = button.getAttribute('aria-label')?.trim();
    if (!rect.width || !rect.height || !label) continue;
    if (button.closest('.tooltip-anchor')) continue;
    const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT);
    let text = '';
    for (let node = walker.nextNode(); node; node = walker.nextNode())
      if (!node.parentElement.closest('.tooltip')) text += node.textContent;
    if (text.trim() && label.includes(text.trim())) continue;
    const tip = button.querySelector(':scope > .tooltip')?.textContent.trim();
    if (!tip) problems.push(`"${label}" has no tooltip`);
    else if (tip !== label)
      problems.push(`"${label}" has a tooltip that reads "${tip}"`);
  }
  return problems;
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

// Overflow, text collisions, and axe, for whatever the page shows now
async function checkLayoutAndAxe(page, state) {
  await test.step(`No sideways overflow${state}`, async () => {
    expect
      .soft(await page.evaluate(findOverflow, OVERFLOW_TOLERANCE_PX))
      .toEqual([]);
  });

  await test.step(`No cut-off or overlapping text${state}`, async () => {
    expect
      .soft(await page.evaluate(findTextCollisions, TEXT_TOLERANCE_PX))
      .toEqual([]);
  });

  await test.step(`No axe violations (WCAG 2.2 AA)${state}`, async () => {
    // Secondary text in --muted is lighter than 4.5:1 by design, so
    // it skips the contrast rule; all other text is still checked.
    await page.evaluate(markMutedText);
    const { violations } = await new AxeBuilder({ page })
      .withTags([...AXE_TAGS])
      .analyze();
    const mutedContrast = (violation, node) =>
      violation.id === 'color-contrast' &&
      node.html.includes('data-muted-text');
    const summary = violations.flatMap((violation) =>
      violation.nodes
        .filter((node) => !mutedContrast(violation, node))
        .map((node) => {
          const detail = [...node.any, ...node.all][0]?.message ?? '';
          return `${violation.id}: ${node.target.join(' ')} — ${detail}`;
        }),
    );
    expect.soft(summary, state).toEqual([]);
  });
}

for (const target of PAGES) {
  test.describe(target.name, () => {
    for (const theme of THEMES) {
      for (const width of target.widths ?? VIEWPORT_WIDTHS) {
        test(`${theme} at ${width}px`, async ({ page }) => {
          await openPage(page, target, width, theme);
          await checkLayoutAndAxe(page, '');

          // On phones the nav bleeds into the gutter by design
          const sidebar = page.locator('.design-system-sidebar');
          if (width > 760 && (await sidebar.count()))
            expect
              .soft(
                await sidebar.evaluate((el) => el.scrollWidth - el.clientWidth),
                'sideways scroll in the sidebar',
              )
              .toBe(0);

          // A demo's state menu: check the states it doesn't open with
          const menu = page.locator(
            '.demo-stack > .input-group:first-child select',
          );
          if (await menu.count()) {
            const initial = await menu.inputValue();
            const states = await menu
              .locator('option')
              .evaluateAll((options) => options.map((option) => option.value));
            for (const state of states.filter((value) => value !== initial)) {
              await menu.selectOption(state);
              await checkLayoutAndAxe(page, ` (${state})`);
            }
            await menu.selectOption(initial);
            await menu.blur();
          }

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

          await test.step('Icon-only buttons have a tooltip', async () => {
            expect
              .soft(await page.evaluate(findUnnamedIconButtons))
              .toEqual([]);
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

test('historical glucose summary shows its average day-part breakdown', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: VIEWPORT_HEIGHT });
  await mockSignedIn(page);
  await page.goto('/');

  const summary = page.locator('.card-today');
  await summary
    .getByRole('group', { name: 'Summary Period' })
    .getByRole('button', { name: '7d' })
    .click();

  const dayParts = summary.locator('.day-strip-parts');
  await expect(dayParts).toHaveAttribute(
    'aria-label',
    'Time in Range by Part of Day',
  );
  await expect(dayParts.getByRole('listitem')).toHaveCount(4);
});

test('Steady Days celebrates a goal-hit day on load and hover', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: VIEWPORT_HEIGHT });
  await mockSteadyHistory(page, 108);
  await page.goto('/');

  const card = page.locator('.card-steady');
  await expect(card.locator('.steady-count')).toHaveText(/[1-7] of 7 days/);
  const burst = card.locator('.steady-confetti');
  await expect(burst).toHaveCount(1);
  await expect(burst.locator('.steady-confetti-piece')).toHaveCount(20);
  const firstParticle = burst.locator('.steady-confetti-piece').first();
  await expect(firstParticle).toHaveCSS('animation-name', 'animate-confetti');
  expect(await burst.getAttribute('data-replay')).toBeNull();

  await card.locator('.card-header').hover();
  expect(await burst.getAttribute('data-replay')).toBeNull();

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(firstParticle).toHaveCSS(
    'animation-name',
    'animate-confetti-fade',
  );

  const steadyMarkers = card.locator(
    '.steady-day[data-status="steady"] .steady-marker',
  );
  const steadyCount = await steadyMarkers.count();
  for (let index = 0; index < steadyCount; index += 1) {
    const marker = steadyMarkers.nth(index);
    await marker.hover();
    await expect(marker.locator('.steady-confetti')).toHaveAttribute(
      'data-replay',
      String(index + 1),
    );
    await expect(card.locator('.steady-confetti')).toHaveCount(1);
  }
});

test('Steady Days stays quiet when no day hits the goal', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: VIEWPORT_HEIGHT });
  await mockSteadyHistory(page, 360);
  await page.goto('/');

  const card = page.locator('.card-steady');
  await expect(card.locator('.steady-count')).toHaveText('0 of 7 days');
  await expect(card.locator('.steady-confetti')).toHaveCount(0);
  await card.locator('.steady-count').hover();
  await expect(card.locator('.steady-confetti')).toHaveCount(0);
});

test('active extended bolus shows start markers and estimated tooltip details', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: VIEWPORT_HEIGHT });
  await mockSignedIn(page);
  await page.goto('/');

  const chart = page.locator('.chart-panel-glucose');
  await chart.waitFor();
  await expect(chart).toHaveAttribute(
    'aria-label',
    /Extended Bolus in progress: started .+; 2 u delivered now; estimated/,
  );
  await expect(chart.locator('svg rect.chart-bar-extended')).not.toHaveCount(0);
  const basalChart = page.locator('.chart-panel-basal');
  await expect(
    basalChart.locator('svg rect.chart-bar-extended'),
  ).not.toHaveCount(0);
  const extendedBar = basalChart.locator('svg rect.chart-bar-extended').first();
  const iconCenters = (scope, icon) =>
    scope.locator(`svg.lucide-${icon}`).evaluateAll((icons) =>
      icons.map((element) => {
        const { left, width } = element.getBoundingClientRect();
        return left + width / 2;
      }),
    );
  // Polled: the chart re-renders as history and treatments arrive, so one
  // read can catch icons from different layouts.
  await expect
    .poll(async () => {
      const extendedStartX = (await extendedBar.boundingBox()).x;
      const dropletCenters = await iconCenters(basalChart, 'droplet');
      const mealIconCenters = await iconCenters(chart, 'utensils');
      return dropletCenters.some((center) =>
        mealIconCenters.some(
          (mealCenter) =>
            Math.abs(center - mealCenter) < 1 && center < extendedStartX,
        ),
      );
    })
    .toBe(true);
  const bounds = await chart.boundingBox();
  await page.mouse.move(
    bounds.x + bounds.width * 0.88,
    bounds.y + bounds.height * 0.5,
  );

  const tooltip = chart.locator('.chart-tooltip');
  await expect(tooltip).toContainText(
    /Extended Bolus: 5 u over 3\shr\(.+ – .+\)/,
  );
  await expect(tooltip).toContainText('Upfront: 2 u delivered');
  await expect(tooltip).toContainText(/Extended: ~.+ of 3 u delivered/);
  await expect(tooltip).not.toContainText('(estimated)');
  await expect(tooltip).not.toContainText('Extended Bolus (Now)');
  await expect(tooltip).not.toContainText('Extended Bolus (Later)');
  const extendedSummary = tooltip
    .locator(':scope > div')
    .filter({ hasText: 'Extended Bolus: 5 u over 3 hr' });
  await expect(extendedSummary.locator('small').nth(0)).toHaveText(
    'Extended Bolus: 5 u over 3 hr',
  );
  await expect(extendedSummary.locator('small').nth(1)).toHaveText(
    /\(.+ – .+\)/,
  );

  const tooltipLayering = await tooltip.evaluate((element) => {
    const tooltipWrapper = element.closest('.recharts-tooltip-wrapper');
    const basalSurface = document.querySelector(
      '.chart-panel-basal .recharts-surface',
    );
    const tooltipBounds = tooltipWrapper.getBoundingClientRect();
    const basalBounds = basalSurface.getBoundingClientRect();
    const left = Math.max(tooltipBounds.left, basalBounds.left);
    const right = Math.min(tooltipBounds.right, basalBounds.right);
    const top = Math.max(tooltipBounds.top, basalBounds.top);
    const bottom = Math.min(tooltipBounds.bottom, basalBounds.bottom);
    const overlaps = left < right && top < bottom;
    if (!overlaps) {
      return {
        overlaps,
        zIndex: getComputedStyle(tooltipWrapper).zIndex,
      };
    }

    const x = (left + right) / 2;
    const y = (top + bottom) / 2;
    const previousPointerEvents = tooltipWrapper.style.pointerEvents;
    tooltipWrapper.style.pointerEvents = 'auto';
    const topElement = document.elementFromPoint(x, y);
    tooltipWrapper.style.pointerEvents = previousPointerEvents;

    return {
      overlaps,
      zIndex: getComputedStyle(tooltipWrapper).zIndex,
      tooltipIsTop:
        topElement?.closest('.recharts-tooltip-wrapper') === tooltipWrapper,
    };
  });
  expect(tooltipLayering.zIndex).toBe('1');
  if (tooltipLayering.overlaps) expect(tooltipLayering.tooltipIsTop).toBe(true);

  // Hovers by position: a re-render replaces the marker, which can happen in
  // the middle of a hover on the element itself.
  const upfrontTooltip = basalChart.locator('.chart-tooltip');
  await expect(async () => {
    const markerX = (await iconCenters(basalChart, 'droplet')).at(-1);
    const { y, height } = await basalChart.boundingBox();
    await page.mouse.move(markerX, y + height / 2);
    await expect(upfrontTooltip).toContainText(
      /Extended Bolus: 5 u over 3\shr\(.+ – .+\)/,
      { timeout: 1000 },
    );
  }).toPass();
  await expect(upfrontTooltip).toContainText('Upfront: 2 u delivered');
  await expect(upfrontTooltip).toContainText(/Extended: ~0 of 3 u delivered/);
});

test('the chart tooltip shows the pump’s own insulin on board', async ({
  page,
}) => {
  await mockSignedIn(page);
  await page.goto('/');
  await page.locator('.chart-panel-glucose').hover();
  await expect(page.locator('.chart-tooltip').first()).toContainText(
    /Insulin on Board: \d/,
  );
});

test('the basal chart shows when Sleep and Exercise were on', async ({
  page,
}) => {
  await mockSignedIn(page);
  await page.goto('/');
  await page.getByRole('button', { name: /24/ }).first().click();
  const basal = page.locator('.chart-panel-basal');
  await expect(basal.locator('svg.lucide-moon')).toHaveCount(1);
  await expect(basal.locator('svg.lucide-running')).toHaveCount(1);
});

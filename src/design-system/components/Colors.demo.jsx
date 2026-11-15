import { useEffect, useRef, useState } from 'react';
import { describeColor, sortSwatches } from '../colorUtils.js';

const COLOR_GROUPS = Object.freeze([
  {
    id: 'neutral-palette',
    name: 'Neutral Palette',
    colors: [
      ['--ink', 'Ink'],
      ['--muted', 'Muted'],
      ['--line', 'Divider'],
      ['--surface', 'Surface'],
      ['--surface-soft', 'Soft Surface'],
      ['--surface-raised', 'Raised Surface'],
      ['--shadow-color', 'Shadow'],
      ['--skeleton-base', 'Skeleton Base'],
      ['--skeleton-highlight', 'Skeleton Highlight'],
    ],
  },
  {
    id: 'brand-palette',
    name: 'Brand Palette',
    colors: [
      ['--violet', 'Violet'],
      ['--violet-light', 'Light Violet'],
      ['--gold', 'Gold'],
      ['--coral', 'Coral'],
      ['--red', 'Red'],
      ['--green', 'Green'],
      ['--sky', 'Sky'],
    ],
  },
  {
    id: 'theme-colors',
    name: 'Theme Colors',
    // Roles keep Bootstrap's familiar order instead of sorting by lightness
    ordered: true,
    colors: [
      ['--primary', 'Primary'],
      ['--primary-soft', 'Soft Primary'],
      ['--success', 'Success'],
      ['--success-soft', 'Soft Success'],
      ['--danger', 'Danger'],
      ['--danger-soft', 'Soft Danger'],
      ['--warning', 'Warning'],
      ['--warning-soft', 'Soft Warning'],
      ['--info', 'Info'],
      ['--info-soft', 'Soft Info'],
    ],
  },
]);

const SOFT_SUFFIX = '-soft';

// A `*-soft` token shares a tile with its main color instead of sorting
// on its own, so each pair reads together.
function pairSoftVariants(colors) {
  const byToken = new Map(colors.map((color) => [color.token, color]));
  const baseOf = (token) => token.slice(0, -SOFT_SUFFIX.length);
  const isPairedSoft = (token) =>
    token.endsWith(SOFT_SUFFIX) && byToken.has(baseOf(token));
  return colors
    .filter((color) => !isPairedSoft(color.token))
    .map((color) => ({
      ...color,
      soft: byToken.get(`${color.token}${SOFT_SUFFIX}`),
    }));
}

function Swatch({ token, label }) {
  return (
    <span
      aria-label={`${label} Color`}
      className="color-demo-swatch"
      data-color-token={token}
      role="img"
      style={{ '--color-demo-swatch': `var(${token})` }}
    />
  );
}

function ColorCode({ hex }) {
  return (
    hex && (
      <code title="sRGB approximation; eight-digit hex includes alpha">
        {hex}
      </code>
    )
  );
}

export const name = 'Colors';
export const section = 'foundations';

export default function ColorsDemo() {
  const containerRef = useRef(null);
  const [resolvedColors, setResolvedColors] = useState({});

  // Resolve again whenever the theme changes, so hexes match what's shown
  useEffect(() => {
    let frame;
    const resolve = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const swatches =
          containerRef.current.querySelectorAll('[data-color-token]');
        const colors = Object.fromEntries(
          [...swatches].map((swatch) => [
            swatch.dataset.colorToken,
            describeColor(getComputedStyle(swatch).backgroundColor),
          ]),
        );
        setResolvedColors(colors);
      });
    };
    resolve();
    const themeObserver = new MutationObserver(resolve);
    themeObserver.observe(document.documentElement, {
      attributeFilter: ['data-theme'],
    });
    const systemTheme = matchMedia('(prefers-color-scheme: dark)');
    systemTheme.addEventListener('change', resolve);
    return () => {
      cancelAnimationFrame(frame);
      themeObserver.disconnect();
      systemTheme.removeEventListener('change', resolve);
    };
  }, []);

  const backgroundLightness = resolvedColors['--surface']?.lightness ?? 100;
  const groups = COLOR_GROUPS.map((group) => {
    const colors = pairSoftVariants(
      group.colors.map(([token, label]) => ({
        token,
        label,
        lightness: 0,
        alpha: 1,
        ...resolvedColors[token],
      })),
    );
    return {
      ...group,
      colors: group.ordered
        ? colors
        : sortSwatches(colors, backgroundLightness),
    };
  });

  return (
    <div className="color-demo-groups" ref={containerRef}>
      {groups.map((group) => (
        <section
          className="color-demo-group"
          aria-labelledby={group.id}
          key={group.id}>
          <h4 id={group.id}>{group.name}</h4>
          <ul className="reference-grid reference-grid-colors">
            {group.colors.map(({ token, label, hex, soft }) => (
              <li className="reference-grid-item" key={token}>
                <span className="color-demo-swatches">
                  <Swatch token={token} label={label} />
                  {soft && <Swatch token={soft.token} label={soft.label} />}
                </span>
                <span className="color-demo-details">
                  <strong>{label}</strong>
                  <code>{token}</code>
                  <ColorCode hex={hex} />
                  {soft && (
                    <span className="color-demo-soft">
                      <strong>{soft.label}</strong>
                      <code>{soft.token}</code>
                      <ColorCode hex={soft.hex} />
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

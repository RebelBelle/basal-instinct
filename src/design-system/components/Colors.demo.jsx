import { useEffect, useRef, useState } from 'react';
import { describeColor, sortSwatches } from '../colorUtils.js';

const COLOR_GROUPS = Object.freeze([
  {
    id: 'neutral-palette',
    name: 'Neutral Palette',
    colors: [
      ['--ink', 'Ink'],
      ['--ink-soft', 'Soft Ink'],
      ['--muted', 'Muted'],
      ['--line', 'Divider'],
      ['--surface', 'Surface'],
      ['--surface-soft', 'Soft Surface'],
      ['--white', 'Raised Surface'],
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
      ['--violet-soft', 'Soft Violet'],
      ['--violet-light', 'Light Violet'],
      ['--coral', 'Coral'],
      ['--coral-soft', 'Soft Coral'],
      ['--red', 'Red'],
      ['--red-soft', 'Soft Red'],
      ['--green', 'Green'],
      ['--green-soft', 'Soft Green'],
      ['--sky', 'Sky'],
      ['--sky-soft', 'Soft Sky'],
    ],
  },
  {
    id: 'theme-colors',
    name: 'Theme Colors',
    colors: [
      ['--primary', 'Primary'],
      ['--secondary', 'Secondary'],
      ['--success', 'Success'],
      ['--success-soft', 'Soft Success'],
      ['--warning', 'Warning'],
      ['--warning-soft', 'Soft Warning'],
      ['--danger', 'Danger'],
      ['--danger-soft', 'Soft Danger'],
      ['--target-fill', 'Target Fill'],
    ],
  },
]);

export const name = 'Colors';
export const section = 'foundations';

export default function ColorsDemo() {
  const containerRef = useRef(null);
  const [resolvedColors, setResolvedColors] = useState({});

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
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
    return () => cancelAnimationFrame(frame);
  }, []);

  const backgroundLightness = resolvedColors['--surface']?.lightness ?? 100;
  const groups = COLOR_GROUPS.map((group) => ({
    ...group,
    colors: sortSwatches(
      group.colors.map(([token, label]) => ({
        token,
        label,
        lightness: 0,
        alpha: 1,
        ...resolvedColors[token],
      })),
      backgroundLightness,
    ),
  }));

  return (
    <div className="color-demo-groups" ref={containerRef}>
      {groups.map((group) => (
        <section
          className="color-demo-group"
          aria-labelledby={group.id}
          key={group.id}>
          <h4 id={group.id}>{group.name}</h4>
          <ul className="reference-grid reference-grid-colors">
            {group.colors.map(({ token, label, hex }) => (
              <li className="reference-grid-item" key={token}>
                <span
                  aria-label={`${label} Color`}
                  className="color-demo-swatch"
                  data-color-token={token}
                  role="img"
                  style={{ '--color-demo-swatch': `var(${token})` }}
                />
                <span className="color-demo-details">
                  <strong>{label}</strong>
                  <code>{token}</code>
                  {hex && (
                    <code title="sRGB approximation; eight-digit hex includes alpha">
                      {hex}
                    </code>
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

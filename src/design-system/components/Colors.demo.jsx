import { useEffect, useRef, useState } from 'react';
import colorGroups from '../colorGroups.generated.json';
import { describeColor, sortSwatches } from '../colorUtils.js';

// Swatches come from the color maps in _tokens.scss, via the generator
const GROUP_DETAILS = Object.freeze({
  // Roles keep Bootstrap's familiar map order instead of sorting by lightness
  'theme-colors': { name: 'Theme Colors', ordered: true },
  'feature-colors': { name: 'Feature Colors' },
  neutrals: { name: 'Neutrals' },
  'primitive-colors': { name: 'Primitive Colors' },
});

const COLOR_GROUPS = colorGroups.map((group) => ({
  ...group,
  ...(GROUP_DETAILS[group.id] ?? { name: group.id }),
}));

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

// OKLCH as the browser resolves it, to compare with _tokens.scss, then hex
function ColorCodes({ oklch, hex }) {
  return (
    <>
      {oklch && <code title="Resolved OKLCH value">{oklch}</code>}
      {hex && (
        <code title="sRGB approximation; eight-digit hex includes alpha">
          {hex}
        </code>
      )}
    </>
  );
}

export const name = 'Colors';
export const section = 'foundations';
export const description =
  'Color gives the system its voice, guiding attention, signaling status, and building visual hierarchy.';

export default function ColorsDemo() {
  const containerRef = useRef(null);
  const [resolvedColors, setResolvedColors] = useState({});

  // Resolve again whenever the theme or the stylesheet changes (a token
  // edit reloads styles in <head> without reloading the page), so the codes
  // match what's shown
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
    const styleObserver = new MutationObserver(resolve);
    styleObserver.observe(document.head, {
      characterData: true,
      childList: true,
      subtree: true,
    });
    const systemTheme = matchMedia('(prefers-color-scheme: dark)');
    systemTheme.addEventListener('change', resolve);
    return () => {
      cancelAnimationFrame(frame);
      themeObserver.disconnect();
      styleObserver.disconnect();
      systemTheme.removeEventListener('change', resolve);
    };
  }, []);

  const backgroundLightness = resolvedColors['--surface']?.lightness ?? 100;
  const groups = COLOR_GROUPS.map((group) => {
    const colors = pairSoftVariants(
      group.colors.map(({ token, label }) => ({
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
    <div className="demo-groups" ref={containerRef}>
      {groups.map((group) => (
        <section
          className="demo-group"
          aria-labelledby={group.id}
          key={group.id}>
          <h3 id={group.id}>{group.name}</h3>
          <ul className="reference-grid reference-grid-colors">
            {group.colors.map(({ token, label, oklch, hex, soft }) => (
              <li className="reference-grid-item" key={token}>
                <span className="color-demo-swatches">
                  <Swatch token={token} label={label} />
                  {soft && <Swatch token={soft.token} label={soft.label} />}
                </span>
                <span className="color-demo-details">
                  <strong>{label}</strong>
                  <code>{token}</code>
                  <ColorCodes oklch={oklch} hex={hex} />
                  {soft && (
                    <span className="color-demo-soft">
                      <strong>{soft.label}</strong>
                      <code>{soft.token}</code>
                      <ColorCodes oklch={soft.oklch} hex={soft.hex} />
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

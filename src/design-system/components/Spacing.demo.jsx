import tokens from '../../styles/_tokens.scss?raw';

// Names and values come from _tokens.scss, so this page follows it
const readTokens = (pattern) =>
  [...tokens.matchAll(pattern)].map(([, token, value]) => ({
    token,
    value: value.trim(),
  }));

const GROUPS = [
  {
    id: 'spacing-scale',
    name: 'Spacing',
    kind: 'space',
    tokens: readTokens(/^\s*(--space-[\w-]+):\s*([^;]+);/gm),
  },
  {
    id: 'corner-radius',
    name: 'Corner Radius',
    kind: 'radius',
    tokens: readTokens(/^\s*(--border-radius-[\w-]+):\s*([^;]+);/gm),
  },
  {
    id: 'shadows',
    name: 'Shadows',
    kind: 'shadow',
    tokens: readTokens(/^\s*(--shadow-(?:sm|md|lg)):\s*([^;]+);/gm),
  },
];

export const name = 'Spacing & Shape';
export const section = 'foundations';
export const description =
  'The spacing scale, corner radii, and shadows that every screen is built from.';

export default function SpacingDemo() {
  return (
    <div className="color-demo-groups">
      {GROUPS.map((group) => (
        <section
          className="color-demo-group"
          aria-labelledby={group.id}
          key={group.id}>
          <h3 id={group.id}>{group.name}</h3>
          <ul className="reference-grid reference-grid-tokens">
            {group.tokens.map(({ token, value }) => (
              <li className="reference-grid-item" key={token}>
                <span
                  aria-hidden="true"
                  className={`token-demo-${group.kind}`}
                  style={{ '--token-demo-value': `var(${token})` }}
                />
                <code>
                  {token}
                  {/* Shadow values are too long to read in a tile */}
                  {group.kind !== 'shadow' && ` · ${value}`}
                </code>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

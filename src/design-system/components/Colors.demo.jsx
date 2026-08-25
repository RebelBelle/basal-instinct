const COLOR_GROUPS = Object.freeze([
  {
    id: 'neutral-palette',
    name: 'Neutral palette',
    colors: [
      ['--ink', 'Ink'],
      ['--ink-soft', 'Soft ink'],
      ['--muted', 'Muted'],
      ['--line', 'Divider'],
      ['--surface', 'Surface'],
      ['--surface-soft', 'Soft surface'],
      ['--white', 'Raised surface'],
      ['--shadow-color', 'Shadow'],
      ['--skeleton-base', 'Skeleton base'],
      ['--skeleton-highlight', 'Skeleton highlight'],
    ],
  },
  {
    id: 'brand-semantic-palette',
    name: 'Brand & semantic palette',
    colors: [
      ['--violet', 'Violet'],
      ['--violet-soft', 'Soft violet'],
      ['--violet-light', 'Light violet'],
      ['--coral', 'Coral'],
      ['--coral-soft', 'Soft coral'],
      ['--green', 'Green'],
      ['--green-soft', 'Soft green'],
      ['--sky', 'Sky'],
      ['--sky-soft', 'Soft sky'],
      ['--primary', 'Primary'],
      ['--secondary', 'Secondary'],
      ['--success', 'Success'],
      ['--success-soft', 'Soft success'],
      ['--warning', 'Warning'],
      ['--warning-soft', 'Soft warning'],
      ['--danger', 'Danger'],
      ['--danger-soft', 'Soft danger'],
      ['--target-fill', 'Target fill'],
    ],
  },
])

export const name = 'Colors'
export const section = 'foundations'

export default function ColorsDemo() {
  return (
    <div className="color-demo-groups">
      {COLOR_GROUPS.map((group) => (
        <section className="color-demo-group" aria-labelledby={group.id} key={group.id}>
          <h4 id={group.id}>{group.name}</h4>
          <ul className="reference-grid reference-grid-colors">
            {group.colors.map(([token, label]) => (
              <li className="reference-grid-item" key={token}>
                <span
                  aria-label={`${label} color`}
                  className="color-demo-swatch"
                  role="img"
                  style={{ '--color-demo-swatch': `var(${token})` }}
                />
                <span className="color-demo-details">
                  <strong>{label}</strong>
                  <code>{token}</code>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

export const name = 'Badge';
export const description =
  'Compact pills used to display counts, statuses, and highlights.';
export const usage = `<span className="badge badge-reward">5 of 7 days</span>`;

export default function BadgeDemo() {
  return (
    <div className="demo-row">
      <span className="badge badge-reward">5 of 7 days</span>
      <span className="badge badge-reward">2 Spotted for You</span>
    </div>
  );
}

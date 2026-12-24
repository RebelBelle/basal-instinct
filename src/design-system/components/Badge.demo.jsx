export const name = 'Badge';
export const description =
  'Small pills: reward for wins and counts, sample for made-up data.';

export default function BadgeDemo() {
  return (
    <div className="demo-row">
      <span className="badge badge-reward">5 of 7 days</span>
      <span className="badge badge-reward">2 Spotted for You</span>
      <span className="sample-badge">Sample Data</span>
    </div>
  );
}

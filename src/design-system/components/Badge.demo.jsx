export const name = 'Badge';
export const description = 'Small pills that mark wins and counts.';
export const usage = `<span className="badge badge-reward">5 of 7 days</span>`;

export default function BadgeDemo() {
  return (
    <div className="demo-row">
      <span className="badge badge-reward">5 of 7 days</span>
      <span className="badge badge-reward">2 Spotted for You</span>
    </div>
  );
}

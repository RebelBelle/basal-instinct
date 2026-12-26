import Button from '../../components/Button.jsx';
import Scroller from '../../components/Scroller.jsx';

export const name = 'Scroller';
export const description =
  'A horizontal strip for browsing overflowing items with Previous and Next controls, keeping tight spaces scannable.';
export const usage = `import Scroller from './components/Scroller.jsx';

<Scroller className="patterns-list">
  {items.map((item) => (
    <li key={item.id}>{item.label}</li>
  ))}
</Scroller>`;

const DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];
const WEEKS = ['This', 'Last'];

export default function ScrollerDemo() {
  return (
    <Scroller className="demo-scroller">
      {WEEKS.flatMap((week) =>
        DAYS.map((day) => (
          <li key={`${week} ${day}`}>
            <Button variant="secondary" size="sm">
              {week} {day}
            </Button>
          </li>
        )),
      )}
    </Scroller>
  );
}

import Button from '../../components/Button.jsx';
import Scroller from '../../components/Scroller.jsx';

export const name = 'Scroller';
export const description =
  'A row that scrolls sideways when its items do not fit, with faded edges and Previous and Next buttons.';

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

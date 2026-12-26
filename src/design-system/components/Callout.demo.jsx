import Callout from '../../components/Callout.jsx';

export const name = 'Callout';
export const description =
  'A highlighted container for timely tips, warnings, or context, used to draw attention without breaking the flow of the page.';
export const usage = `import Callout from './components/Callout.jsx';

<Callout title="Tip">Pick a day to see its readings.</Callout>`;

export default function CalloutDemo() {
  return <Callout title="Tip">Pick a day to see its readings.</Callout>;
}

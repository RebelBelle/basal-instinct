import Callout from '../../components/Callout.jsx';

export const name = 'Callout';
export const description =
  'Sets a helpful note apart from the text around it, without interrupting.';
export const usage = `import Callout from './components/Callout.jsx';

<Callout title="Tip">Pick a day to see its readings.</Callout>`;

export default function CalloutDemo() {
  return <Callout title="Tip">Pick a day to see its readings.</Callout>;
}

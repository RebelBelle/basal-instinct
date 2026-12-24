import HowItWorks from '../../components/HowItWorks.jsx';

export const name = 'How It Works';
export const section = 'site';
export const description =
  'The home page’s three-part tour, with progress dashes and Back and Next controls.';

export default function HowItWorksDemo() {
  return <HowItWorks onGetStarted={() => {}} />;
}

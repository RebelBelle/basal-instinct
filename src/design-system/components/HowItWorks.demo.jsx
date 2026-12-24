import HowItWorks from '../../components/HowItWorks.jsx';

export const name = 'How It Works';
export const section = 'site';
export const description =
  'The home page’s three-part tour, with Back and Next controls.';
export const usage = `import HowItWorks from './components/HowItWorks.jsx';

<HowItWorks onGetStarted={openWizard} />`;

export default function HowItWorksDemo() {
  return <HowItWorks onGetStarted={() => {}} />;
}

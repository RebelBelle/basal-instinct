import HowItWorks from '../../components/HowItWorks.jsx';

export const name = 'How It Works';
export const section = 'site';
export const description =
  'Walks through the app in three steps, with Back and Next.';
export const usage = `import HowItWorks from './components/HowItWorks.jsx';

<HowItWorks onGetStarted={openWizard} />`;

export default function HowItWorksDemo() {
  return <HowItWorks onGetStarted={() => {}} />;
}

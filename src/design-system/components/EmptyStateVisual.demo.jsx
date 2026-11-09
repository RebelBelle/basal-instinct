import EmptyStateVisual from '../../components/EmptyStateVisual.jsx';

export const name = 'Empty State Visual';
export const section = 'site';
export const description =
  'Rotates illustrated scenes with sample reading badges on the welcome screen. The rotation stops when reduced motion is preferred.';

export default function EmptyStateVisualDemo() {
  return <EmptyStateVisual />;
}

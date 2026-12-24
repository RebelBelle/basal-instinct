import ChartLegend from '../../components/ChartLegend.jsx';

export const name = 'Chart Legend';
export const section = 'site';
export const description =
  'Names the chart colors, with basal entries when a pump supplies them.';
export const usage = `import ChartLegend from './components/ChartLegend.jsx';

<ChartLegend basal={hasPump} />`;

export default function ChartLegendDemo() {
  return (
    <div className="demo-stack">
      <ChartLegend />
      <ChartLegend basal />
    </div>
  );
}

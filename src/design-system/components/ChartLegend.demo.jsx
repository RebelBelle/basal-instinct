import ChartLegend from '../../components/ChartLegend.jsx';

export const name = 'Chart Legend';
export const section = 'site';
export const description =
  'Names the glucose chart colors. Basal entries appear when the pump supplies them.';

export default function ChartLegendDemo() {
  return (
    <div className="demo-stack">
      <ChartLegend />
      <ChartLegend basal />
    </div>
  );
}

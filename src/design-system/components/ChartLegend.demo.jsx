import { useState } from 'react';
import ChartLegend from '../../components/ChartLegend.jsx';
import Input from '../../components/Input.jsx';

export const name = 'Chart Legend';
export const section = 'site';
// JSX for the link; this demo just reloads fully in development
// eslint-disable-next-line react-refresh/only-export-components
export const description = (
  <>
    A key using colors and shapes to explain glucose ranges and, optionally,
    pump basal delivery on the <a href="#glucosechart">Glucose Chart</a>.
  </>
);
export const usage = `import ChartLegend from './components/ChartLegend.jsx';

<ChartLegend basal={hasPump} />`;

export default function ChartLegendDemo() {
  const [state, setState] = useState('sensor');

  return (
    <div className="demo-stack">
      <Input
        label="Legend State"
        variant="select"
        value={state}
        onChange={(event) => setState(event.target.value)}>
        <option value="sensor">Sensor Only</option>
        <option value="pump">With Pump</option>
      </Input>
      <ChartLegend basal={state === 'pump'} />
    </div>
  );
}

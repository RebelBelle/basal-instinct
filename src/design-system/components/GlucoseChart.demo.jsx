import { lazy, Suspense, useState } from 'react';
import Card from '../../components/Card.jsx';
import Input from '../../components/Input.jsx';
import {
  INSULIN_BASAL_EVENT_TYPE,
  INSULIN_BOLUS_EVENT_TYPE,
} from '../../config/insulin.js';

const GlucoseChart = lazy(() => import('../../components/GlucoseChart.jsx'));

export const name = 'Glucose Chart';
export const section = 'site';
export const description =
  'Time-series chart plotting glucose readings against target ranges, and optionally, insulin basal and bolus data.';
export const usage = `import GlucoseChart from './components/GlucoseChart.jsx';

<GlucoseChart
  data={readings}
  treatmentData={treatments}
  rangeHours={6}
  showInsulin={hasPump}
/>`;

const RANGE_HOURS = 6;
const READING_INTERVAL_MINUTES = 5;

const endTime = new Date();
endTime.setSeconds(0, 0);

const readingCount = (RANGE_HOURS * 60) / READING_INTERVAL_MINUTES;
const sampleReadings = Array.from({ length: readingCount + 1 }, (_, index) => {
  const hour = (index * READING_INTERVAL_MINUTES) / 60;
  const mealRise = 4.2 * Math.exp(-Math.pow(hour - 2.5, 2) / 0.8);
  const value = 6.2 + mealRise + 0.4 * Math.sin(hour * 1.6);

  return {
    timestamp: new Date(
      endTime.getTime() -
        (readingCount - index) * READING_INTERVAL_MINUTES * 60 * 1000,
    ),
    value: Number(value.toFixed(1)),
  };
});

const hoursAgo = (hours) =>
  new Date(endTime.getTime() - hours * 60 * 60 * 1000).toISOString();

const sampleTreatments = [
  ...[1, 0.8, 1.2, 0.9, 1.1, 1].map((rate, index) => ({
    eventType: INSULIN_BASAL_EVENT_TYPE,
    created_at: hoursAgo(RANGE_HOURS - index),
    duration: 60,
    rate,
  })),
  {
    eventType: INSULIN_BOLUS_EVENT_TYPE,
    created_at: hoursAgo(3.75),
    insulin: 4.5,
    carbs: 45,
  },
];

export default function GlucoseChartDemo() {
  const [source, setSource] = useState('sensor');
  const hasPump = source === 'pump';

  return (
    <div className="demo-stack">
      <Input
        label="Chart State"
        variant="select"
        value={source}
        onChange={(event) => setSource(event.target.value)}>
        <option value="sensor">Sensor Only</option>
        <option value="pump">With Pump</option>
      </Input>
      <Card className="card-chart">
        <Suspense
          fallback={
            <div className="skeleton skeleton-chart" aria-hidden="true" />
          }>
          <GlucoseChart
            key={source}
            data={sampleReadings}
            endTime={endTime}
            rangeHours={RANGE_HOURS}
            showInsulin={hasPump}
            treatmentData={hasPump ? sampleTreatments : []}
          />
        </Suspense>
      </Card>
    </div>
  );
}

import { lazy, Suspense } from 'react';
import Card from '../../components/Card.jsx';

const GlucoseChart = lazy(() => import('../../components/GlucoseChart.jsx'));

export const name = 'Glucose Chart';
export const section = 'site';
export const description =
  'Plots glucose readings against the target range. With a pump connected, basal insulin and bolus markers appear below. This example uses six hours of sample readings and no pump.';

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

export default function GlucoseChartDemo() {
  return (
    <Card className="card-chart">
      <Suspense
        fallback={
          <div className="skeleton skeleton-chart" aria-hidden="true" />
        }>
        <GlucoseChart
          data={sampleReadings}
          endTime={endTime}
          rangeHours={RANGE_HOURS}
        />
      </Suspense>
    </Card>
  );
}

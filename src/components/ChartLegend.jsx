import { GLUCOSE_TARGET } from '../config/glucose.js';

// Names the chart's colors; basal entries only when the pump supplies them
export default function ChartLegend({ basal = false }) {
  return (
    <div className="glucose-legend" aria-label="Chart Colors">
      <span>
        <i className="icon-legend success" /> In Range
      </span>
      <span>
        <i className="icon-legend warning" /> Above{' '}
        {GLUCOSE_TARGET.high.toFixed(1)}
      </span>
      <span>
        <i className="icon-legend danger" /> Below{' '}
        {GLUCOSE_TARGET.low.toFixed(1)}
      </span>
      {basal && (
        <>
          <span>
            <i className="icon-legend basal" /> Basal
          </span>
          <span>
            <i className="icon-legend basal-temp" /> Temp Basal
          </span>
        </>
      )}
    </div>
  );
}

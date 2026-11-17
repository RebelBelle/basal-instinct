import Icon from './Icon.jsx';
import Tooltip from './Tooltip.jsx';

// A small info icon that shows short help text in a tooltip.
export default function InfoTip({ id, label, children }) {
  return (
    <Tooltip id={id} label={label} content={children} className="info-tip">
      <Icon name="Info" size={16} strokeWidth={2.2} />
    </Tooltip>
  );
}

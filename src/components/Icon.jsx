import { ICONS } from './iconRegistry.js';

export default function Icon({
  color = 'currentColor',
  name,
  size = 16,
  ...props
}) {
  const LucideIcon = ICONS[name];

  if (!LucideIcon) throw new Error(`Unknown icon: ${name}`);

  return <LucideIcon color={color} size={size} {...props} />;
}

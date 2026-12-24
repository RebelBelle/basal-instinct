import { createLucideIcon } from 'lucide-react';

// Lucide has no running figure; drawn on its 24px grid.
export const Running = createLucideIcon('running', [
  ['circle', { cx: '15', cy: '4', r: '2', key: 'head' }],
  ['path', { d: 'M5 11l3-3.5 4.5-.5L10 13l4 3-1 5', key: 'body' }],
  ['path', { d: 'M12.5 7l2.5 4h4', key: 'arm' }],
  ['path', { d: 'M10 13l-2.5 4H3', key: 'leg' }],
]);

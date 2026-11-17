import { createLucideIcon } from 'lucide-react';

// Lucide has no double arrow with a stem; these extend ArrowUp/ArrowDown on its 24px grid.
export const ArrowUpDouble = createLucideIcon('arrow-up-double', [
  ['path', { d: 'm5 11 7-7 7 7', key: 'head-1' }],
  ['path', { d: 'm5 17 7-7 7 7', key: 'head-2' }],
  ['path', { d: 'M12 20V10', key: 'stem' }],
]);

export const ArrowDownDouble = createLucideIcon('arrow-down-double', [
  ['path', { d: 'm19 13-7 7-7-7', key: 'head-1' }],
  ['path', { d: 'm19 7-7 7-7-7', key: 'head-2' }],
  ['path', { d: 'M12 4v10', key: 'stem' }],
]);

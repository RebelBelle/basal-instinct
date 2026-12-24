// Limits for the automated UI checks. These are product policy, so change
// them here rather than in the spec.

// Widths every page is checked at: small phone, tablet, small laptop, desktop.
export const VIEWPORT_WIDTHS = Object.freeze([320, 768, 1024, 1440]);
export const VIEWPORT_HEIGHT = 900;

// The single-demo design system pages only need the two extremes.
export const DEMO_VIEWPORT_WIDTHS = Object.freeze([320, 1440]);

// Checked at 2x so images are judged against a retina screen.
export const DEVICE_SCALE_FACTOR = 2;

export const THEMES = Object.freeze(['light', 'dark']);

// axe rule tags: WCAG 2.2 A/AA covers contrast, names, and 24px target size.
export const AXE_TAGS = Object.freeze([
  'wcag2a',
  'wcag2aa',
  'wcag21a',
  'wcag21aa',
  'wcag22aa',
]);

export const IMAGES = Object.freeze({
  // Total image bytes a page may load.
  maxPageBytes: 2.5 * 1024 * 1024,
  // A shown image may be at most this many times wider than the pixels it
  // fills (rendered width x device scale factor).
  maxOversize: 1.5,
});

// Pixels an element may stick out past the viewport edge before it counts
// as sideways overflow (absorbs subpixel rounding).
export const OVERFLOW_TOLERANCE_PX = 1;

// Stops a runaway focus loop when walking the tab order.
export const MAX_TAB_STOPS = 80;

// Pixels two text runs may share, or a clipped label may hide, before they
// count as colliding or cut off (absorbs line-height and subpixel rounding).
export const TEXT_TOLERANCE_PX = 2;

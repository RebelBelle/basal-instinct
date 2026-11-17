function normalizeOklchColor(color) {
  const number = '([+-]?(?:\\d+\\.?\\d*|\\.\\d+))';
  const match = color.match(
    new RegExp(
      `^oklch\\(\\s*${number}(%?)\\s+${number}\\s+${number}(?:deg)?(?:\\s*\\/\\s*${number}(%?))?\\s*\\)$`,
      'i',
    ),
  );
  if (!match) return color.toLowerCase();

  const format = (value) => Number(Number(value).toFixed(4)).toString();
  const lightness = match[2] ? Number(match[1]) : Number(match[1]) * 100;
  const hue = ((Number(match[4]) % 360) + 360) % 360;
  const alpha =
    match[5] === undefined ? 1 : Number(match[5]) / (match[6] ? 100 : 1);

  return `oklch(${format(lightness)}% ${format(match[3])} ${format(hue)}${alpha < 1 ? ` / ${format(alpha)}` : ''})`;
}

function oklchDetails(color) {
  const match = color.match(
    /^oklch\(([\d.]+)% ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)$/,
  );
  if (!match) return null;
  return {
    lightness: Number(match[1]),
    chroma: Number(match[2]),
    hue: Number(match[3]),
    alpha: Number(match[4] ?? 1),
  };
}

function oklchToHex(color) {
  if (color.startsWith('#')) return color.toUpperCase();
  const { lightness, chroma, hue, alpha } = oklchDetails(color);
  const radians = (hue * Math.PI) / 180;
  const a = chroma * Math.cos(radians);
  const b = chroma * Math.sin(radians);
  const l = Math.pow(lightness / 100 + 0.3963377774 * a + 0.2158037573 * b, 3);
  const m = Math.pow(lightness / 100 - 0.1055613458 * a - 0.0638541728 * b, 3);
  const s = Math.pow(lightness / 100 - 0.0894841775 * a - 1.291485548 * b, 3);
  const linearRgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const channels = linearRgb.map((channel) => {
    const encoded =
      channel <= 0.0031308
        ? 12.92 * channel
        : 1.055 * Math.pow(channel, 1 / 2.4) - 0.055;
    return Math.round(Math.max(0, Math.min(1, encoded)) * 255);
  });
  if (alpha < 1) channels.push(Math.round(alpha * 255));
  return `#${channels
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

// The browser reports a token written as hex or rgb() as rgb(), so convert it
// to OKLCH like every other swatch.
function rgbToOklch(color) {
  const match = color.match(
    /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/i,
  );
  if (!match) return color;

  const [r, g, b] = match.slice(1, 4).map((value) => {
    const channel = Number(value) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : Math.pow((channel + 0.055) / 1.055, 2.4);
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const lightness = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bAxis = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const chroma = Math.hypot(a, bAxis);
  const hue = (Math.atan2(bAxis, a) * 180) / Math.PI;
  const alpha =
    match[4] === undefined
      ? ''
      : ` / ${Number(match[4]) / (match[5] ? 100 : 1)}`;

  // Fixed decimals, since greys have near-zero chroma in exponent notation
  const fixed = (number) => number.toFixed(6);
  return `oklch(${fixed(lightness * 100)}% ${fixed(chroma)} ${fixed(hue)}${alpha})`;
}

// Computed swatch backgrounds resolve token aliases and color-mix() in the browser.
// A grey mixed in OKLCH (like black in the dark shadow) has no hue, which the
// browser writes as `none`; read it as 0.
export function describeColor(value) {
  const color = normalizeOklchColor(
    rgbToOklch(value.trim().replace(/\bnone\b/g, '0')),
  );
  const details = oklchDetails(color);
  if (!details) return null;
  return { ...details, oklch: color, hex: oklchToHex(color) };
}

export function sortSwatches(colors, backgroundLightness) {
  const lightness = (color) =>
    color.lightness * color.alpha + backgroundLightness * (1 - color.alpha);
  return [...colors].sort(
    (first, second) => lightness(second) - lightness(first),
  );
}

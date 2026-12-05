import { DEPTH_META } from './depth.js';

const INK = '#0b2433';
const TIDE = '#0f6b8c';

function shape(kind, attrs) {
  switch (kind) {
    case 'square':
      return `<rect x="6" y="6" width="24" height="24" rx="4" ${attrs}/>`;
    case 'diamond':
      return `<polygon points="18,3 33,18 18,33 3,18" ${attrs}/>`;
    case 'triangle':
      return `<polygon points="18,4 33,31 3,31" ${attrs}/>`;
    default:
      return `<circle cx="18" cy="18" r="13" ${attrs}/>`;
  }
}

/**
 * SVG for one marker (also used in the legend so the two always match).
 * - shape + letter identify the depth (ankle circle A, knee square K, waist diamond W, unknown triangle ?)
 * - dashed outline + lighter fill = DEMO data
 * - blue ring = selected, faded = expired or cleared
 * Only constants and enum values are interpolated, so the string is safe to inject.
 */
export function buildMarkerSvg({ depth = 'unknown', demo = false, selected = false, dim = false, size = 36 } = {}) {
  const meta = DEPTH_META[depth] ?? DEPTH_META.unknown;
  const outline = demo
    ? `stroke="${INK}" stroke-width="2.5" stroke-dasharray="4 3"`
    : `stroke="${INK}" stroke-width="2"`;
  const fill = `fill="${meta.color}" fill-opacity="${demo ? 0.72 : 1}"`;
  const textY = meta.shape === 'triangle' ? 27 : 23;
  const ring = selected ? `<circle cx="18" cy="18" r="16.5" fill="none" stroke="${TIDE}" stroke-width="3"/>` : '';
  const opacity = dim ? 0.45 : 1;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 36 36" ` +
    `aria-hidden="true" focusable="false" style="opacity:${opacity}" data-shape="${meta.shape}" data-demo="${demo}">` +
    ring +
    shape(meta.shape, `${fill} ${outline}`) +
    `<text x="18" y="${textY}" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#ffffff">${meta.short}</text>` +
    `</svg>`
  );
}

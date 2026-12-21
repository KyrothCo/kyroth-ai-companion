// Tailoring details stay in panel space. Keep the weave below the contrast
// of the original fabric folds and feather piping over its texel footprint.
export function nap(x, y) {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296 - 0.5;
}

const sat = n => Math.max(0, Math.min(1, n));
const line = (d, radius) => sat(radius + 0.5 - Math.abs(d));

export function pleatedSilk(base, px, py, hemPx, luminosity, detail) {
  const grain = nap(px, py);
  const seam = line(hemPx - 5, 0.8);
  const roll = 1 - sat(hemPx / 4);
  const folds = 0.85 + 0.22 * sat(luminosity * 11);
  const light = folds * (1 + 0.045*grain + 0.52*(detail-1) - 0.13*seam - 0.25*roll);
  return { col: base.map(c => c * light), h: 0.5 + 0.015*grain - 0.03*seam + 0.04*roll };
}

export function suiting(base, px, py, lum, edge, waistDistance, pants, lounge, sw) {
  const grain = nap(px, py);
  const opening = pants ? sat(1 - (lum - 0.07) / 0.1) : 0;
  const depth = pants ? 0.75 + 0.28*sat(lum*4.7) : 0.98;
  const cuff = 1 - sat(edge / 0.012);
  const band = 1 - sat((waistDistance - 0.054) / 0.004);
  const stitch = line((waistDistance - 0.051) * 750, 0.65);
  const gathers = lounge ? Math.sin(px * 0.66) * 0.04 * band : 0;
  const shade = depth * (1 + (pants ? 0.19 : 0.52)*(sw.d-1) + 0.055*grain + gathers - 0.085*opening - 0.105*band - 0.14*stitch - 0.14*cuff);
  return { col: base.map(c => c*shade), h: 0.5 + (pants ? 0.04 : 0.09)*(sw.h-0.5) + 0.02*grain + 0.055*band - 0.045*stitch - 0.04*opening };
}

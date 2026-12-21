import { patterns, cutEdge, collectionCut, retainNeckline } from "./garment-cuts.mjs";

// UV0 in a glTF image starts at the top. Test at subpixel positions using
// the linear sampler used by the clothing materials, not a flattened histogram.
function alpha(data, w, h, u, v) {
  const x = u * w - 0.5, y = v * h - 0.5;
  const i = Math.floor(x), j = Math.floor(y);
  const fx = x - i, fy = y - j;
  const at = (a, b) => data[4 * (((b + h) % h) * w + (a + w) % w) + 3];
  return (1 - fy) * ((1 - fx) * at(i, j) + fx * at(i + 1, j))
    + fy * ((1 - fx) * at(i, j + 1) + fx * at(i + 1, j + 1));
}

export function sampleCut({ model, material, atelier, collection, uv, pos, indices, width, height, source, map }) {
  const cut = collectionCut(collection, model, material);
  const preserve = (cut || atelier) && retainNeckline(model, material);
  const design = atelier && patterns[model]?.find(([prefix]) => material.startsWith("N00_" + prefix));
  if (atelier && !design) throw Error("no cut pattern for " + material);
  let tested = 0, missing = 0, extra = 0, visible = 0, emptyFaces = 0;
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t], b = indices[t + 1], c = indices[t + 2];
    let expectedFace = 0, actualFace = 0;
    for (const [i, j] of [[1/3, 1/3], [0.8, 0.1], [0.1, 0.8], [0.1, 0.1],
        [0.49, 0.49], [0.02, 0.49], [0.49, 0.02]]) {
      const interp = (data, stride, k) => i * data[a * stride + k] + j * data[b * stride + k]
        + (1 - i - j) * data[c * stride + k];
      const u = interp(uv, 2, 0), v = interp(uv, 2, 1);
      const dist = cut ? cut(interp(pos, 3, 0), interp(pos, 3, 1), interp(pos, 3, 2), u, v)
        : design ? cutEdge(model, design[0], design[2], interp(pos, 3, 0), interp(pos, 3, 1),
        interp(pos, 3, 2), u * width - 0.5, v * height - 0.5, width, height) : 0;
      // The generated hem is quantized to texel centers.
      if ((design || cut) && Math.abs(dist) < 0.002) continue;
      const want = (!(design || cut) || dist >= 0) &&
        ((!preserve && (design || cut)) || alpha(source, width, height, u, v) >= 127.5);
      const got = alpha(map, width, height, u, v) >= 127.5;
      tested++;
      if (want) expectedFace++;
      if (got) { actualFace++; visible++; }
      if (want && !got) missing++;
      if (!want && got) extra++;
    }
    if (expectedFace >= 4 && !actualFace) emptyFaces++;
  }
  return { triangles: indices.length / 3, tested, visible, missing, extra, emptyFaces };
}

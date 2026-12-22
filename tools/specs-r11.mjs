// specs-r11.mjs — ROUND 11. The cube specs of the round: a vertex is a leaf { view, D } or a sub-cube { leaves: [...] } (FMT8, src/sedenion.mjs). H = 16 for every sedenion spec, so a leaf costs twice a round-10 leaf
// per bucket: the specs below carry about HALF the buckets of round 10's R8 (2,080 -> about 1,040) so the whole commit femto stays within 95-105 % of round 10's 16,867 bytes (C4 binds it).
export const V = (view, D) => ({ view, D });
export const sub = (...pairs) => ({ leaves: pairs.map(([view, D]) => ({ view, D })) });
// round 9's files sub-cube (views 11-18: paths, extensions, top directories, counts, tests, maintenance, docs, names) and round 11's diff-shape sub-cube (views 21-28: moved, renamed / retuned, balance, performance, noise, definitions, size, whole-change readings)
const FILES = (k) => sub(...[[11, 160], [12, 48], [13, 96], [14, 24], [15, 16], [16, 24], [17, 16], [18, 144]].map(([v, d]) => [v, Math.max(4, Math.round(d * k))]));
const SHAPE = (k) => sub(...[[21, 64], [22, 64], [23, 64], [24, 64], [25, 64], [26, 48], [27, 32], [28, 64]].map(([v, d]) => [v, Math.max(4, Math.round(d * k))]));
export const SPECS = {
  // round 10's shipped design R8, as a round-10 file (H = 8): not trained here, kept for reference
  R8: [V(0, 480), V(4, 480), V(5, 192), V(7, 16), V(6, 288), V(2, 288), V(1, 240), V(3, 96)],
  // the same eight readings at H = 16 and half the buckets: the +SED and +ABS arms (the FLAT cube of the sedenion femto)
  SED: [V(0, 240), V(4, 240), V(5, 96), V(7, 8), V(6, 144), V(2, 144), V(1, 120), V(3, 48)],
  // +FOLD: the files vertex is itself a cube of eight readings (round 9's sub-cube), packed by golden roles
  F1: [V(0, 220), FILES(0.55), V(5, 88), V(7, 8), V(6, 132), V(2, 132), V(1, 110), V(3, 44)],
  // FULL = +FOLD + the diff-shape views: the shape vertex (what the change did) is a cube of eight shape readings
  F2: [V(0, 185), FILES(0.5), SHAPE(0.45), V(7, 8), V(6, 112), V(2, 112), V(1, 93), V(3, 36)],
  // FULL, second candidate: the shape-of-the-file-list vertex (view 5) stays and the diff-shape cube replaces the SURFACE vertex instead
  F3: [V(0, 175), FILES(0.5), V(5, 80), V(7, 8), V(6, 108), V(2, 100), V(1, 90), SHAPE(0.45)],
};

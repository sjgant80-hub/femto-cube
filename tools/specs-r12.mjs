// specs-r12.mjs — ROUND 12. The cube specs of the round: round 11's (tools/specs-r11.mjs: R8 = round 10's allocation of 2,080 buckets over eight readings, SED = the same eight readings at half the buckets, F1 / F3 = the fold and the fold with the diff-shape cube), and
// the factor that scales a spec's buckets. A vertex is a leaf { view, D } or a sub-cube { leaves: [...] }.
export { SPECS } from './specs-r11.mjs';
export const scaleSpec = (sp, k) => sp.map((v) => (v.leaves ? { leaves: v.leaves.map((l) => ({ ...l, D: Math.max(4, Math.round(l.D * k)) })) } : { ...v, D: Math.max(4, Math.round(v.D * k)) }));

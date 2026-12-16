// featurize.mjs — vertex 0. Turns a text into a SET of hashed feature buckets (binary features, no model, no float).
// One featurizer for training (tools/) and for inference (the page), so the two can never drift: same file, same hash.
// Pure and total: never throws, no I/O. Hashing trick: FNV-1a (32 bit) mod D.
const isObj = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);

/** fnv1a(s) → uint32 */
export function fnv1a(s) {
  let h = 0x811c9dc5;
  const str = String(s);
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** buckets(features, D) → sorted unique bucket indices in [0, D); [] when D is not a positive integer */
export function buckets(features, D) {
  if (!Number.isInteger(D) || D < 1) return [];
  return [...new Set(features.map((f) => fnv1a(f) % D))].sort((a, b) => a - b);
}

/** words(text) → up to 64 lower-case alphanumeric tokens */
export function words(text) {
  return (String(text).toLowerCase().match(/[a-z0-9]+/g) || []).slice(0, 64);
}

/** charGrams(word) → the character 3-grams and 4-grams of '^word$' (ROUND 4: lets a misspelt, inflected or compound word share features with its relatives); [] for words of 3 letters or fewer */
export function charGrams(word) {
  const out = [];
  if (word.length <= 3) return out;
  const x = '^' + word + '$';
  for (let n = 3; n <= 4; n++) for (let k = 0; k + n <= x.length; k++) out.push('c:' + x.slice(k, k + n));
  return out;
}

/** textFeatures(text, D) → buckets of: first word, every word, 4-letter prefixes of long words, adjacent word pairs, and (round 4) character 3/4-grams of words longer than 3 letters */
export function textFeatures(text, D) {
  const w = words(text);
  const f = [];
  if (w.length) f.push('f:' + w[0]);
  for (let i = 0; i < w.length; i++) {
    f.push('w:' + w[i]);
    if (w[i].length > 4) f.push('p:' + w[i].slice(0, 4));
    f.push(...charGrams(w[i]));
    if (i > 0) f.push('b:' + w[i - 1] + '_' + w[i]);
  }
  return buckets(f, D);
}

// ---------------- ROUND 6: other VIEWS of the same text, so that members of a fold do not all read the same bag of words ----------------
/** orderFeatures(text, D) → buckets of WORD ORDER: the first three words with their position, the last two counted from the end, positional bigrams for the
 *  first words, every word trigram and skip-trigram (first and third word), and the length of the text in words (capped at 12) */
export function orderFeatures(text, D) {
  const w = words(text), f = [];
  for (let i = 0; i < w.length; i++) {
    if (i < 3) f.push('p' + i + ':' + w[i]);
    if (i >= w.length - 2) f.push('e' + (w.length - 1 - i) + ':' + w[i]);
    if (i > 0 && i < 4) f.push('b' + i + ':' + w[i - 1] + '_' + w[i]);
    if (i > 1) f.push('t:' + w[i - 2] + '_' + w[i - 1] + '_' + w[i], 's:' + w[i - 2] + '_*_' + w[i]);
  }
  f.push('n:' + Math.min(w.length, 12));
  return buckets(f, D);
}

/** charFeatures(text, D) → buckets of the character 3/4-grams of every word longer than three letters and nothing else (no whole words): robust to spelling and inflection */
export function charFeatures(text, D) {
  return buckets(words(text).flatMap((x) => charGrams(x)).concat(['x']), D);
}

/** surfaceFeatures(text, D) → buckets of how the text LOOKS: a capital first letter, a digit, a bracket, its length in 15-character steps (capped at 8),
 *  how many of . : ; , ! ? it holds, and the last two letters of every word and the first word */
export function surfaceFeatures(text, D) {
  const s = String(text), f = ['cap:' + /^[A-Z]/.test(s), 'dig:' + /[0-9]/.test(s), 'par:' + /[(]/.test(s), 'len:' + Math.min(Math.floor(s.length / 15), 8), 'pun:' + (s.match(/[.:;,!?]/g) || []).length];
  const w = words(s);
  for (const x of w) f.push('suf:' + x.slice(-2));
  if (w.length) f.push('f:' + w[0]);
  return buckets(f, D);
}

/** the views a fold member can read: 0 words (textFeatures), 1 order, 2 characters only, 3 surface */
export function viewFeatures(view, text, D) {
  return view === 0 ? textFeatures(text, D) : view === 1 ? orderFeatures(text, D) : view === 2 ? charFeatures(text, D) : view === 3 ? surfaceFeatures(text, D) : [];
}

/** shape(s) → a character-class skeleton: upper→A, lower→a, digit→9 (a zero that opens a number stays 0), runs of A/a/9 collapse, other chars stay */
export function shape(s) {
  const str = String(s).slice(0, 40);
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const c = /[A-Z]/.test(ch) ? 'A' : /[a-z]/.test(ch) ? 'a' : ch === '0' && !/[0-9]/.test(str[i - 1] || '') ? '0' : /[0-9]/.test(ch) ? '9' : ch;
    out += (c === 'A' || c === 'a' || c === '9') && out.endsWith(c) ? '' : c;
  }
  return out;
}

const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
const SHAPED = new Set(['name', 'version']);
const EACH = new Set(['scripts', 'dependencies', 'devDependencies']);

/** configFeatures(text, D) → buckets of structural tokens of a JSON config: parse failure, missing keys, key/type pairs,
 *  character-class shapes of name and version, the value of "type", and the value types inside scripts and dependencies */
export function configFeatures(text, D) {
  let m;
  try { m = JSON.parse(text); } catch { return buckets(['PARSEFAIL'], D); }
  if (!isObj(m)) return buckets(['NOTOBJ'], D);
  const f = ['OK'];
  for (const k of ['name', 'version']) if (!(k in m)) f.push('miss:' + k);
  for (const [k, v] of Object.entries(m).slice(0, 40)) {
    f.push('k:' + k, 't:' + k + ':' + typeOf(v));
    if (typeof v === 'string' && SHAPED.has(k)) f.push('s:' + k + ':' + shape(v), 'l:' + k + ':' + (v.length === 0 ? '0' : v.length > 214 ? 'long' : 'ok'));
    if (k === 'type' && typeof v === 'string') f.push('v:type:' + v);
    if (EACH.has(k) && isObj(v)) for (const x of Object.values(v).slice(0, 30)) f.push('e:' + k + ':' + typeOf(x));
  }
  return buckets(f, D);
}

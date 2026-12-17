// bpe.mjs — ROUND 9. The byte-level BPE tokenizer of vertex 7 (RoBERTa's: GPT-2 byte-to-unicode table, GPT-2 pre-tokenizer pattern, merges by rank), in plain JS, so that the
// browser and the scoring run feed vertex 7 EXACTLY the token ids it was trained on (checked id for id against the Hugging Face tokenizer, test/bpe.test.mjs). No I/O, no model:
// it is given the vocabulary (token -> id) and the merges text. Pure and total: never throws.
const PAT = /'s|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+/gu;
export const BOS = 0, PAD = 1, EOS = 2, UNK = 3;

/** byteTable() → the 256-entry byte -> printable unicode character table of GPT-2 */
export function byteTable() {
  const bs = [];
  for (let b = 33; b <= 126; b++) bs.push(b);
  for (let b = 161; b <= 172; b++) bs.push(b);
  for (let b = 174; b <= 255; b++) bs.push(b);
  const t = new Array(256);
  for (const b of bs) t[b] = String.fromCharCode(b);
  let n = 0;
  for (let b = 0; b < 256; b++) if (t[b] === undefined) t[b] = String.fromCharCode(256 + n++);
  return t;
}

/** makeTokenizer(vocab, mergesText) → { encode(text, maxlen) → ids } | null. vocab: { token: id }; mergesText: the merges.txt lines "a b" (a "#version" line is skipped) */
export function makeTokenizer(vocab, mergesText) {
  if (!vocab || typeof vocab !== 'object' || typeof mergesText !== 'string') return null;
  const rank = new Map();
  mergesText.split('\n').filter((l) => l && !l.startsWith('#version')).forEach((l, i) => rank.set(l.trimEnd(), i));
  const table = byteTable(), enc = new TextEncoder(), cache = new Map();
  const bpe = (word) => {
    if (cache.has(word)) return cache.get(word);
    let parts = [...word];
    for (;;) {
      let best = -1, bestRank = Infinity;
      for (let i = 0; i + 1 < parts.length; i++) { const r = rank.get(parts[i] + ' ' + parts[i + 1]); if (r !== undefined && r < bestRank) { bestRank = r; best = i; } }
      if (best < 0) break;
      const a = parts[best], b = parts[best + 1], next = [];
      for (let i = 0; i < parts.length; i++) {
        if (i + 1 < parts.length && parts[i] === a && parts[i + 1] === b) { next.push(a + b); i++; } else next.push(parts[i]);
      }
      parts = next;
    }
    const ids = parts.map((p) => (Object.hasOwn(vocab, p) ? vocab[p] : UNK));
    cache.set(word, ids);
    return ids;
  };
  return {
    /** encode(text, maxlen) → [BOS, ...tokens (at most maxlen - 2), EOS] */
    encode(text, maxlen) {
      const ids = [];
      for (const m of String(text).matchAll(PAT)) ids.push(...bpe(Array.from(enc.encode(m[0]), (b) => table[b]).join('')));
      const cap = Number.isInteger(maxlen) && maxlen >= 2 ? maxlen - 2 : ids.length;
      return [BOS, ...ids.slice(0, cap), EOS];
    },
  };
}

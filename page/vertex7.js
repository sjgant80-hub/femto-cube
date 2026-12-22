// vertex7.js — ROUND 9. VERTEX 7 in the browser: the bigger sovereign node the open cube hands its uncertain decisions to, across a face. This file is the page's ONLY network
// code, and it runs only when the user asks for vertex 7. It downloads, from this site and only from this site, the int8 ONNX model (in parts: GitHub Pages serves files up to
// 100 MB), its tokenizer tables and the onnxruntime-web runtime; checks the model's sha-256; keeps everything in the browser's cache so the next visit works offline; and runs the model
// on the user's own machine. The user's records are never sent anywhere. The tokenizer is src/bpe.mjs (bundled into the page as FC_M.bpe), the same file the scoring run used.
(function () {
  'use strict';
  const BASE = new URL('../femto-cube-vertex7/', location.href).href, CACHE = 'femto-cube-vertex7-r9';
  const st = { status: 'unloaded', progress: 0, error: null, session: null, tok: null, ort: null, man: null };
  async function get(path) { // from the browser cache when it is there, else from this site (then cached)
    const url = BASE + path;
    try { const c = await caches.open(CACHE); const hit = await c.match(url); if (hit) return hit; const r = await fetch(url); if (!r.ok) throw new Error(path + ': HTTP ' + r.status); await c.put(url, r.clone()); return r; }
    catch (e) { if (String(e.message).includes('HTTP')) throw e; const r = await fetch(url); if (!r.ok) throw new Error(path + ': HTTP ' + r.status); return r; }
  }
  async function fetchPart(path) { // a model part: read it as it arrives, so the page can show the progress, while a copy goes into the browser cache beside it
    const url = BASE + path; let c = null;
    try { c = await caches.open(CACHE); const hit = await c.match(url); if (hit) return { response: hit, stored: Promise.resolve() }; } catch { c = null; }
    const r = await fetch(url); if (!r.ok) throw new Error(path + ': HTTP ' + r.status);
    return { response: r, stored: c ? c.put(url, r.clone()).catch(() => {}) : Promise.resolve() };
  }
  const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  async function load(onProgress) {
    if (st.status === 'ready') return st;
    if (st.loading) return st.loading;
    st.loading = (async () => {
      try {
        st.status = 'loading';
        const man = st.man = await (await get('manifest.json')).json();
        const ort = st.ort = await import(BASE + man.ort);
        ort.env.wasm.wasmPaths = BASE + 'ort/'; ort.env.wasm.numThreads = 1; // GitHub Pages sends no cross-origin isolation headers: one thread
        st.tok = window.FC_M.bpe.makeTokenizer(await (await get(man.vocab)).json(), await (await get(man.merges)).text());
        const buf = new Uint8Array(man.bytes); let off = 0;
        for (const p of man.parts) {
          const { response, stored } = await fetchPart(p), reader = response.body.getReader();
          for (;;) { const { done, value } = await reader.read(); if (done) break; buf.set(value, off); off += value.length; st.progress = off / man.bytes; if (onProgress) onProgress(st.progress); }
          await stored;
        }
        if (off !== man.bytes || hex(await crypto.subtle.digest('SHA-256', buf)) !== man.sha256) throw new Error('the model did not arrive whole (size or sha-256 differs): reload to fetch it again');
        st.session = await ort.InferenceSession.create(buf, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
        st.status = 'ready';
      } catch (e) { st.status = 'error'; st.error = String(e && e.message ? e.message : e); try { await caches.delete(CACHE); } catch {} }
      st.loading = null;
      return st;
    })();
    return st.loading;
  }
  // one decision: the lane's logits → { label, p, margin, probs }
  async function answer(lane, text) {
    if (st.status !== 'ready') return null;
    const L = window.FC_M.gate.LANE_LABELS[lane], ids = st.tok.encode(String(text), st.man.maxlen[lane]);
    const t = (a) => new st.ort.Tensor('int64', BigInt64Array.from(a, (v) => BigInt(v)), [1, a.length]);
    const out = await st.session.run({ input_ids: t(ids), attention_mask: t(ids.map(() => 1)) }); // both heads; the lane's by name
    // vertex 7 trained on class-skewed rows: in the balanced class-mix setting its commit logits take its eight class offsets (src/calib.mjs, tools/sealed-r13.json offsets.v7); its weights are untouched
    const z = Array.from(out[lane].data), balanced = !window.FC_MIX || window.FC_MIX.get() === 'balanced', sh = window.FC_M.calib.shiftLogits(z, lane === 'commit' && balanced ? window.FC_DATA.offsets.v7 : null);
    return { label: L[sh.top], p: sh.p, margin: sh.margin, probs: sh.probs };
  }
  window.FC_V7 = { load, answer, state: () => ({ status: st.status, progress: st.progress, error: st.error, bytes: st.man ? st.man.bytes : null }), base: BASE };
})();

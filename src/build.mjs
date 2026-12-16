// build.mjs — the DEFINED BUILD, end to end, as one cube: 3 femtos make, the centre gate checks, 4 deterministic vertices emit.
// A task = { brief, config, changes:[text,...] }. The build decides: the project's scaffold, whether its config is valid (and which
// defect), and the type of every change — then emits the file list, the release bump + changelog and the manifest verdict.
// A femto output the gate rejects is DEFERRED (it would go to the open-ended generator slot, vertex 7; v0 does not load one):
// nothing downstream ever consumes a rejected label. Pure and total (models, taus are passed in); never throws.
import { textFeatures, configFeatures } from './featurize.mjs';
import { predict } from './femto.mjs';
import { judge, LANE_LABELS } from './gate.mjs';
import { carry } from './router.mjs';
import { template, bump, manifest, assemble, changelog } from './emit.mjs';

/** classify(lane, model, text) → { label, p, margin } | null */
export function classify(lane, model, text) {
  const labels = LANE_LABELS[lane];
  if (!labels || !model || model.K !== labels.length) return null;
  const idxs = lane === 'config' ? configFeatures(text, model.D) : textFeatures(text, model.D);
  const r = predict(model, idxs, text); // ROUND 6: the text too, for a router whose members read other views of it
  if (!r) return null; // a broken model answers nothing rather than throwing
  return { label: labels[r.top], p: r.p, margin: r.margin };
}

function decide(lane, model, tau, text, steps, tag) {
  const out = classify(lane, model, text);
  const j = judge(lane, text, out, tau);
  steps.push({ step: tag, lane, input: text, out, verdict: j.verdict, findings: j.findings });
  return { raw: out ? out.label : null, accepted: j.verdict === 'ACCEPT' ? out.label : null };
}

/** runBuild(task, models, taus) → { steps, answers, raw, artifacts, complete, wires } */
export function runBuild(task, models, tausIn) {
  const taus = tausIn && typeof tausIn === 'object' ? tausIn : {};
  const t = task && typeof task === 'object' ? task : {};
  const changes = Array.isArray(t.changes) ? t.changes : [];
  const steps = [], wires = [];
  const wire = (e, payload) => { const c = carry(e, payload); wires.push({ edge: e, ok: c.ok, name: c.ok ? c.edge : c.why }); return c.ok; };
  const commits = changes.map((c, i) => decide('commit', models && models.commit, taus.commit, c, steps, 'commit#' + i));
  const sc = decide('scaffold', models && models.scaffold, taus.scaffold, t.brief, steps, 'scaffold');
  const cf = decide('config', models && models.config, taus.config, t.config, steps, 'config');
  if (changes.length) wire(0, changes);
  if (typeof t.brief === 'string') wire(1, t.brief);
  if (typeof t.config === 'string') wire(2, t.config);
  const answers = { types: commits.map((c) => c.accepted), scaffold: sc.accepted, defect: cf.accepted };
  const raw = { types: commits.map((c) => c.raw), scaffold: sc.raw, defect: cf.raw };
  const acceptedTypes = answers.types.filter((x) => x !== null);
  const allTypes = changes.length > 0 && acceptedTypes.length === changes.length;
  let files = null, release = { bump: 'deferred', changelog: changelog(acceptedTypes) }, man = { status: 'deferred', file: '-' };
  if (sc.accepted) {
    files = template(sc.accepted, acceptedTypes);
    if (acceptedTypes.length) wire(3, acceptedTypes);
    wire(5, sc.accepted);
  }
  if (acceptedTypes.length) wire(4, acceptedTypes);
  if (cf.accepted) wire(7, cf.accepted);
  if (allTypes && cf.accepted) { release = { bump: bump(acceptedTypes, cf.accepted), changelog: changelog(acceptedTypes) }; }
  if (sc.accepted && cf.accepted) { man = manifest(sc.accepted, cf.accepted); wire(6, sc.accepted); wire(8, cf.accepted); }
  if (files) wire(9, files);
  wire(10, release);
  if (man.status !== 'deferred') wire(11, man);
  const complete = !!files && release.bump !== 'deferred' && man.status !== 'deferred';
  return { steps, answers, raw, artifacts: complete ? assemble(files, release, man) : null, complete, wires };
}

/** expectedArtifacts(truth) → what a perfect build emits; truth = { scaffold, defect, types } */
export function expectedArtifacts(truth) {
  const files = template(truth.scaffold, truth.types);
  if (!files) return null;
  return assemble(files, { bump: bump(truth.types, truth.defect), changelog: changelog(truth.types) }, manifest(truth.scaffold, truth.defect));
}

/** score(answers, truth) → { commit:[bool], scaffold, config, correct, total, strict }; a null (deferred) answer is not correct */
export function score(answers, truth) {
  const a = answers && typeof answers === 'object' ? answers : {};
  const types = Array.isArray(a.types) ? a.types : [];
  const commit = truth.types.map((t, i) => types[i] === t);
  const scaffold = a.scaffold === truth.scaffold;
  const config = a.defect === truth.defect;
  const correct = commit.filter(Boolean).length + (scaffold ? 1 : 0) + (config ? 1 : 0);
  const total = truth.types.length + 2;
  return { commit, scaffold, config, correct, total, strict: correct === total };
}


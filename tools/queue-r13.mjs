// queue-r13.mjs — ROUND 13 housekeeping: runs a list of `node` jobs with at most N at a time (the laptop is shared), each at BELOW-normal priority (env QPRIO to change) so a local model never waits, its output in out/<dir>/<name>.log.
// usage: node tools/queue-r13.mjs <N> <outdir> <jobs.json>      jobs.json = [{ "name": "q15", "args": ["tools/dev-r13.mjs", "q15", "spec=R8", ...] }, ...]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
const [N, dir, jobsFile] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const queue = JSON.parse(fs.readFileSync(jobsFile, 'utf8'));
let running = 0, done = 0;
const next = () => {
  while (running < +N && queue.length) {
    const j = queue.shift(); running++;
    const out = fs.openSync(`${dir}/${j.name}.log`, 'w'), err = fs.openSync(`${dir}/${j.name}.err`, 'w');
    const p = spawn(process.execPath, j.args, { stdio: ['ignore', out, err], windowsHide: true });
    try { os.setPriority(p.pid, os.constants.priority[process.env.QPRIO || 'PRIORITY_BELOW_NORMAL']); } catch (e) { /* not allowed: normal priority */ }
    p.on('close', (code) => { running--; done++; fs.appendFileSync(`${dir}/queue.log`, `${new Date().toISOString()} ${j.name} exit ${code}\n`); next(); });
  }
};
next();

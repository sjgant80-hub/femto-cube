// gen-scaffold.mjs — SYNTHETIC training pool for the scaffold lane. Templates x vocab x noise, seeded.
// The held-out TEST for this lane (data/scaffold-test.json) was written by hand, independently of this file.
import fs from 'node:fs';

function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const pick = (r, xs) => xs[Math.floor(r() * xs.length)];
const maybe = (r, p, x) => (r() < p ? x : '');

const DOMAINS = ['expense tracking', 'photo management', 'invoice handling', 'log analysis', 'recipe collections', 'inventory control', 'weather data', 'music playlists',
  'customer tickets', 'calendar events', 'book lending', 'workout logging', 'currency rates', 'document conversion', 'email campaigns', 'student grades', 'real estate listings',
  'sensor readings', 'bookmarks', 'podcast feeds', 'hotel bookings', 'time tracking', 'blog posts', 'support chats', 'unit conversion', 'payroll', 'fleet tracking', 'quiz scores'];
const DOM2 = ['for a small business', 'for my team', 'for students', 'for a charity', 'for developers', 'for internal use', 'for my side project', 'for a client', 'for a startup', ''];

const CLASSES = {
  'python-cli': {
    kinds: ['a command line tool', 'a terminal utility', 'a CLI app', 'a console program', 'a shell tool', 'a command-line script', 'a terminal program'],
    tech: ['python', 'python with argparse', 'python and click', 'python using typer', 'python 3'],
    cue: ['run from the terminal with flags', 'takes arguments and options', 'invoked as a command with subcommands', 'prints results to stdout', 'reads input paths from the command line', 'installable with pipx', 'has --help output'],
  },
  'python-lib': {
    kinds: ['a reusable package', 'an importable module', 'a library', 'a python package', 'an SDK', 'a helper library', 'a client library'],
    tech: ['python', 'python with type hints', 'pure python', 'python 3', 'python and pytest'],
    cue: ['published to PyPI', 'imported by other projects', 'pip installable as a dependency', 'with a public API and docs', 'used by other python code', 'distributed as a package', 'consumed by applications'],
  },
  'python-api': {
    kinds: ['a REST API', 'a backend service', 'an HTTP API', 'a web service', 'a microservice', 'an API server', 'a JSON API'],
    tech: ['python with FastAPI', 'flask', 'python and django rest framework', 'python using uvicorn', 'python with pydantic models', 'python aiohttp'],
    cue: ['with endpoints returning JSON', 'exposing GET and POST routes', 'with a health check route', 'backed by a database', 'with auth routes and openapi docs', 'serving requests over http', 'with CRUD endpoints'],
  },
  'node-cli': {
    kinds: ['a command line tool', 'a terminal utility', 'a CLI', 'a console program', 'an npx command', 'a command-line app', 'a shell utility'],
    tech: ['node.js', 'node with commander', 'javascript for node', 'typescript on node', 'node and yargs'],
    cue: ['with a bin entry', 'run with npx', 'takes flags and arguments', 'prints a summary to the terminal', 'reads paths given on the command line', 'with subcommands', 'installed globally with npm'],
  },
  'node-lib': {
    kinds: ['a reusable library', 'an npm package', 'a module', 'a javascript library', 'a utility library', 'an SDK', 'a typed helper package'],
    tech: ['javascript', 'typescript', 'node', 'ES modules', 'typescript with dual ESM and CJS builds', 'zero dependency javascript'],
    cue: ['published to npm', 'imported by other projects', 'installed with npm install as a dependency', 'with type definitions', 'used by web and node apps', 'tree-shakeable', 'exports functions for consumers'],
  },
  'node-api': {
    kinds: ['a REST API', 'a backend service', 'an HTTP API', 'a web server', 'a microservice', 'an API server', 'a JSON API'],
    tech: ['node and Express', 'fastify', 'node.js with koa', 'typescript with nest', 'node and express with MongoDB', 'node with postgres'],
    cue: ['with endpoints returning JSON', 'exposing GET and POST routes', 'with JWT auth middleware', 'backed by a database', 'with a health route', 'listening on a port', 'with CRUD routes'],
  },
  'react-spa': {
    kinds: ['a single page web app', 'a front end', 'a web application', 'a dashboard', 'a browser app', 'an interactive UI', 'a client-side app'],
    tech: ['React', 'React with TypeScript', 'React and Vite', 'react-router and redux', 'React with hooks', 'React and a state store'],
    cue: ['with several screens and client-side routing', 'with forms, charts and a sidebar', 'with reusable components', 'that runs entirely in the browser', 'with a login screen and pages', 'with drag and drop', 'with an interactive dashboard'],
  },
  'static-site': {
    kinds: ['a static website', 'a landing page', 'a brochure site', 'a one page site', 'a documentation site', 'a personal homepage', 'a marketing site'],
    tech: ['plain HTML and CSS', 'HTML, CSS and a little markup', 'Hugo', 'Eleventy', 'Jekyll', 'pure html with no framework', 'markdown built to static pages'],
    cue: ['hosted on GitHub Pages', 'with no backend', 'a few pages and a stylesheet', 'just static files', 'with a contact section', 'with a pricing section', 'deployed to a CDN'],
  },
};

const FRAMES = [
  (k, t, c, d, s) => `${cap(k)} in ${t} ${c} ${d} ${s}`,
  (k, t, c, d, s) => `Build ${k} ${d}, written in ${t}, ${c} ${s}`,
  (k, t, c, d, s) => `I want ${k} for ${d} (${t}), ${c} ${s}`,
  (k, t, c, d, s) => `${cap(t)} ${k.replace(/^an? /, '')} ${d}: ${c} ${s}`,
  (k, t, c, d, s) => `Create ${k} using ${t}. ${cap(c)} ${d} ${s}`,
  (k, t, c, d, s) => `${cap(c)}: ${k} in ${t} handling ${d} ${s}`,
  (k, t, c, d, s) => `Make me ${k} (${t}) about ${d}, ${c} ${s}`,
  (k, t, c, d, s) => `${cap(k)} to manage ${d}; ${t}; ${c} ${s}`,
];
function cap(x) { return x.charAt(0).toUpperCase() + x.slice(1); }

export function generate(n, seed) {
  const r = rng(seed);
  const names = Object.keys(CLASSES);
  const out = [];
  for (let i = 0; i < n; i++) {
    const label = names[i % names.length];
    const C = CLASSES[label];
    const kind = pick(r, C.kinds);
    // sometimes drop the tech or the cue so the brief leans on one signal (keeps the lane honest, not trivially cue-matched)
    const tech = r() < 0.12 ? '' : pick(r, C.tech);
    const cue = r() < 0.1 ? '' : pick(r, C.cue);
    const dom = pick(r, DOMAINS);
    const aud = pick(r, DOM2);
    const text = pick(r, FRAMES)(kind, tech || 'a modern stack', cue, dom, aud).replace(/\s+/g, ' ').replace(/ ,/g, ',').trim();
    out.push({ text, label });
  }
  return out;
}

if (process.argv[1] && process.argv[1].endsWith('gen-scaffold.mjs')) {
  const train = generate(6400, 11), val = generate(640, 97);
  fs.writeFileSync('data/scaffold-train.json', JSON.stringify(train));
  fs.writeFileSync('data/scaffold-val.json', JSON.stringify(val));
  console.log('scaffold', train.length, val.length, train.slice(0, 4));
}

# gen_briefs.py — runs ONCE on the rented GPU. An open-weight instruct model writes DIVERSE synthetic project briefs for the scaffold lane
# (training / pool / val), with the label known by construction. Nothing private touches the box: the prompts are in this file.
# VAL uses styles and domains the TRAIN/POOL prompts never use, so val still measures generalisation. The sealed TEST was written by the frontier model separately.
import json, random, re, sys, time, torch
from transformers import AutoTokenizer, AutoModelForCausalLM
MODEL = 'Qwen/Qwen2.5-7B-Instruct'
random.seed(2026)
CLASSES = {
 'python-cli': 'a command-line tool written in Python (run from a terminal with arguments/flags; e.g. argparse, click, typer)',
 'python-lib': 'an importable Python library / package that other Python code depends on (published to PyPI; no CLI, no server)',
 'python-api': 'a backend HTTP / REST / GraphQL service written in Python (e.g. FastAPI, Flask, Django REST, aiohttp)',
 'node-cli': 'a command-line tool written in Node.js / JavaScript / TypeScript (run with npx or installed globally; commander, yargs, oclif)',
 'node-lib': 'an importable npm library written in JavaScript / TypeScript that other projects depend on (no CLI, no server, no UI)',
 'node-api': 'a backend HTTP / REST / GraphQL service written in Node.js / JavaScript / TypeScript (e.g. Express, Fastify, Koa, NestJS, Hono)',
 'react-spa': 'a React single-page web front end (browser app; e.g. Vite + React, client-side routing, components, state)',
 'static-site': 'a static website: docs site, blog, landing page or portfolio built to plain HTML files (e.g. Astro, Eleventy, Hugo, Jekyll, MkDocs) with no backend',
}
DOM = ['beekeeping hives','tide tables','vinyl record collections','library overdue fines','chess openings','tax receipts','drone flight logs','seed catalogues','guitar tabs','airline delays','allotment planning','ham radio contacts','bird sightings','coffee roasting','board game scores','satellite passes','knitting patterns','wine cellars','parking permits','marathon training','school timetables','museum exhibits','pet vaccination records','solar panel output','crossword puzzles','geocaching','tool lending','church rotas','bus timetables','aquarium water tests','cocktail recipes','lecture transcripts','climbing routes','genealogy records','repair cafe bookings','typography specimens','cycling routes','stargazing events','loyalty cards','court listings','herbarium specimens','fishing licences','festival line-ups','warehouse pallets','dental appointments','translation memory','lab samples','speedrun leaderboards','farmers markets','bike sharing','open data portals','charity donations','recipe scaling','e-sports brackets','tenant complaints','vehicle MOT history','poetry anthologies','fantasy football','plant watering','cloud cost reports','CSV cleaning','PDF merging','image resizing','log shipping','feature flags','rate limiting','markdown rendering','date parsing','currency formatting','JSON schema checks','color palettes','unit testing helpers','git hooks','changelog generation','email templating','cron scheduling','OAuth tokens','webhook relays','audit trails','queue workers','search indexing','geo coordinates','password strength','URL shortening','invoice numbering','survey results','sprint boards']
VAL_DOM = DOM[-12:] + ['railway signalling','mushroom foraging','lighthouse records','orchestra seating','fire inspection reports','bakery orders','blood donor drives','harbour berths','quilt guilds','weather balloons','retro games','trail conditions']
TRAIN_DOM = DOM[:-12]
STY = ['a terse imperative one-liner','a first-person founder explaining what they need in one or two sentences','a short client brief with a little business context','a ticket / issue title','casual and chatty, with a typo or two','a detailed ask with two or three concrete requirements','a bare noun phrase','a question asking for a scaffold for it']
VAL_STY = ['a polite request addressed to a freelancer','a compressed one-line spec with commas and tech names','an enthusiastic message to a teammate']
def mk_prompt(cls, dom, sty):
    return [{'role':'system','content':'You write realistic short project briefs that people type when asking for a project scaffold. Output only the briefs.'},
            {'role':'user','content':f'Write 4 DIFFERENT briefs, each asking for {CLASSES[cls]}. Subject area: {dom}. Voice/style: {sty}. Mention the language or framework outright in about half of them; in the others make it clear only by implication (a well-known tool, how it is used). Each brief 6-40 words. The kind of project must be unmistakable. Output exactly 4 lines, one brief per line, no numbering, no quotes, no extra text.'}]
BAD = {'python': re.compile(r'\b(node|npm|npx|javascript|typescript|react|express|deno)\b', re.I),
       'node': re.compile(r'\b(python|pip|pypi|django|flask|fastapi|pytest)\b', re.I)}
def ok(cls, t):
    n = len(t.split())
    if n < 4 or n > 60: return False
    if cls.startswith('python') and BAD['python'].search(t): return False
    if cls.startswith('node') and BAD['node'].search(t): return False
    if cls in ('react-spa','static-site') and BAD['node'].search(t): return False
    if cls == 'react-spa' and re.search(r'\b(backend|server-side|rest api|cli)\b', t, re.I) and not re.search(r'react', t, re.I): return False
    return True
tok = AutoTokenizer.from_pretrained(MODEL); tok.padding_side = 'left'
model = AutoModelForCausalLM.from_pretrained(MODEL, torch_dtype=torch.float16).to('cuda').eval()
def run(prompts, bs=96):
    outs = []
    for i in range(0, len(prompts), bs):
        chunk = prompts[i:i+bs]
        texts = [tok.apply_chat_template(m, tokenize=False, add_generation_prompt=True) for m in chunk]
        enc = tok(texts, return_tensors='pt', padding=True).to('cuda')
        with torch.no_grad(): g = model.generate(**enc, max_new_tokens=190, do_sample=True, temperature=0.95, top_p=0.95, pad_token_id=tok.eos_token_id)
        outs += tok.batch_decode(g[:, enc.input_ids.shape[1]:], skip_special_tokens=True)
        print('batch', i // bs + 1, '/', (len(prompts) + bs - 1) // bs, flush=True)
    return outs
def build(name, n_per_class, domains, styles, seed):
    random.seed(seed); items = []; plan = []
    for cls in CLASSES:
        for _ in range((n_per_class + 3) // 4 + 2): plan.append((cls, random.choice(domains), random.choice(styles)))
    outs = run([mk_prompt(*p) for p in plan])
    seen = set(); rows = []
    for (cls, dom, sty), o in zip(plan, outs):
        for line in o.split('\n'):
            t = re.sub(r'^\s*(?:[-*\d.)]+\s*)?', '', line).strip().strip('"')
            if not ok(cls, t) or t.lower() in seen: continue
            seen.add(t.lower()); rows.append({'text': t, 'label': cls})
    by = {c: [r for r in rows if r['label'] == c][:n_per_class] for c in CLASSES}
    json.dump([r for c in CLASSES for r in by[c]], open(f'/workspace/out/{name}.json', 'w'))
    print(name, {c: len(v) for c, v in by.items()}, flush=True)
import os; os.makedirs('/workspace/out', exist_ok=True)
t0 = time.time()
build('scaffold-train-r2', 700, TRAIN_DOM, STY, 1)
build('scaffold-pool-r2', 700, TRAIN_DOM, STY, 2)
build('scaffold-val-r2', 100, VAL_DOM, VAL_STY, 3)
print('GEN DONE', round(time.time() - t0), flush=True)

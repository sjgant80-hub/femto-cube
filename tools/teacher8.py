# teacher8.py — ROUND 8 (teacher.py with a longer commit window: the commit text is now a record: subject + files + body + author).
# then writes the teacher's logits for: the training texts, the unlabeled pool, val and test. The femtos (a few KB each,
# trained on the laptop, CPU) distil from those logits. The GPU is never needed again at inference.
# Privacy: only data/*.json from this repo (public commit subjects, public npm manifests, synthetic + hand-written briefs) leaves the laptop.
import json, re, sys, time, os
import numpy as np
import torch
from transformers import AutoTokenizer, AutoModelForSequenceClassification, get_linear_schedule_with_warmup

# ROUND 2: commit + scaffold teachers are roberta-large (355M); config stays roberta-base (its femto already matches the exact validator)
BASES = {'commit': 'roberta-large', 'scaffold': 'roberta-large', 'config': 'roberta-base'}
LRS = {'roberta-large': 1.5e-5, 'roberta-base': 3e-5}
D = '/workspace/data'
OUT = '/workspace/out'
os.makedirs(OUT, exist_ok=True)
LABELS = {
    'commit': ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'ci-build', 'perf'],
    'scaffold': ['python-cli', 'python-lib', 'python-api', 'node-cli', 'node-lib', 'node-api', 'react-spa', 'static-site'],
    'config': ['ok', 'bad-json', 'no-name', 'bad-name', 'no-version', 'bad-version', 'bad-scripts', 'bad-deps', 'bad-type'],
}
CFG = {  # maxlen, epochs, batch, lr
    'commit': (192, 2, 64, 3e-5),  # ROUND 8: the commit text is a record of several observations
    'scaffold': (48, 4, 32, 3e-5),
    'config': (160, 3, 32, 3e-5),
}
only = sys.argv[1:] or list(LABELS)
dev = 'cuda'
torch.manual_seed(7); np.random.seed(7)


def norm(lane, t):
    if lane != 'config':
        return t
    try:
        return json.dumps(json.loads(t), separators=(',', ':'))
    except Exception:
        return re.sub(r'\s+', ' ', t)


def load(name):
    return json.load(open(f'{D}/{name}.json'))


def logits(model, tok, texts, maxlen, bs=256):
    model.eval()
    order = np.argsort([len(t) for t in texts])
    out = np.zeros((len(texts), model.config.num_labels), dtype=np.float32)
    with torch.no_grad(), torch.autocast('cuda', dtype=torch.float16):
        for i in range(0, len(texts), bs):
            idx = order[i:i + bs]
            enc = tok([texts[j] for j in idx], truncation=True, max_length=maxlen, padding=True, return_tensors='pt').to(dev)
            out[idx] = model(**enc).logits.float().cpu().numpy()
    return out


for lane in only:
    t0 = time.time()
    labels = LABELS[lane]
    maxlen, epochs, bs, lr = CFG[lane]
    BASE = os.environ.get('TEACHER_BASE') or BASES[lane]
    lr = LRS.get(BASE, lr)
    tr, va, te = load(f'{lane}-train'), load(f'{lane}-val'), load(f'{lane}-test' if lane != 'scaffold' else 'scaffold-test-flat')
    pool = load(f'{lane}-pool')
    X = [norm(lane, r['text']) for r in tr]
    y = np.array([labels.index(r['label']) for r in tr])
    tok = AutoTokenizer.from_pretrained(BASE)
    model = AutoModelForSequenceClassification.from_pretrained(BASE, num_labels=len(labels)).to(dev)
    opt = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=0.01)
    steps = epochs * ((len(X) + bs - 1) // bs)
    sch = get_linear_schedule_with_warmup(opt, int(0.06 * steps), steps)
    scaler = torch.cuda.amp.GradScaler()
    for ep in range(epochs):
        model.train()
        perm = np.random.permutation(len(X))
        for i in range(0, len(X), bs):
            idx = perm[i:i + bs]
            enc = tok([X[j] for j in idx], truncation=True, max_length=maxlen, padding=True, return_tensors='pt').to(dev)
            with torch.autocast('cuda', dtype=torch.float16):
                loss = torch.nn.functional.cross_entropy(model(**enc).logits.float(), torch.tensor(y[idx]).to(dev))
            opt.zero_grad(); scaler.scale(loss).backward(); scaler.unscale_(opt)
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            scaler.step(opt); scaler.update(); sch.step()
        print(lane, 'epoch', ep, 'loss', float(loss), 'elapsed', round(time.time() - t0), flush=True)
    res = {'lane': lane, 'base': BASE, 'labels': labels}
    for name, rows in (('val', va), ('test', te)):
        L = logits(model, tok, [norm(lane, r['text']) for r in rows], maxlen)
        res[name + '_logits'] = np.round(L, 3).tolist()
        res[name + '_acc'] = float((L.argmax(1) == np.array([labels.index(r['label']) for r in rows])).mean())
    res['train_logits'] = np.round(logits(model, tok, X, maxlen), 3).tolist()
    res['pool_logits'] = np.round(logits(model, tok, [norm(lane, t['text'] if isinstance(t, dict) else t) for t in pool], maxlen), 3).tolist()  # ROUND 3: pool items may be {text, allow, src}
    res['seconds'] = round(time.time() - t0)
    json.dump(res, open(f'{OUT}/teacher-{lane}.json', 'w'))
    print(lane, 'DONE', BASE, 'val', res['val_acc'], 'seconds', res['seconds'], flush=True)  # test accuracy is stored in the json but deliberately not printed before the seal is run
    del model, opt
    torch.cuda.empty_cache()
print('ALL DONE')

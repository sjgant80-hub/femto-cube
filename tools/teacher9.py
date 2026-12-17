# teacher9.py — ROUND 9, on the rented GPU. Trains VERTEX 7: ONE roberta-large with TWO heads (commit type, project scaffold) reading the round-9 records (subject, files, body,
# author, labels, issue, diff). It is the bigger sovereign node the open cube hands its uncertain decisions to, AND the teacher the commit femto distils from. Then:
#   - logits for the commit train / pool (the femtos' distillation targets), val, test, the round-8 frozen test; scaffold val / test
#   - an ABLATION teacher: the same commit recipe on records with the labels, issue and diff segments removed (what vertex 7 gains from the new observations)
#   - exports vertex 7 to ONNX and quantises it to int8 (dynamic, MatMul + Gather), checks the int8 model's answers against the fp16 one on validation
#   - writes token ids of 400 records under the Hugging Face tokenizer, so the browser / node tokenizer can be checked id for id
# Privacy: only data/*.json from this repo (public commit records, public npm manifests, synthetic + hand-written briefs) leaves the laptop.
import json, sys, time, os, re
import numpy as np
import torch, torch.nn as nn
from transformers import AutoTokenizer, AutoModel, get_linear_schedule_with_warmup

D, OUT = '/workspace/data', '/workspace/out'
os.makedirs(OUT, exist_ok=True)
LABELS = {
    'commit': ['feat', 'fix', 'docs', 'refactor', 'test', 'chore', 'ci-build', 'perf'],
    'scaffold': ['python-cli', 'python-lib', 'python-api', 'node-cli', 'node-lib', 'node-api', 'react-spa', 'static-site'],
}
BASE, LR, BS, MAXC, MAXS, EPC, EPS = 'roberta-large', 1.5e-5, 32, 288, 64, 2, 4
dev = 'cuda'
torch.manual_seed(9); np.random.seed(9)
SEP = ' ␟ '
# FIXED AFTER THE SEAL (disclosed in RESULT.md): the miner's 72-character cut can split an emoji's UTF-16 surrogate pair, and the Rust tokenizer throws on a lone surrogate
# (2 records of 78,000: one train, one pool; none in validation or test). Every lone surrogate becomes U+FFFD, exactly what the browser's TextEncoder (src/bpe.mjs) does.
fix = lambda t: t.encode('utf-16', 'surrogatepass').decode('utf-16', 'replace')
load = lambda n: [{**r, 'text': fix(r['text'])} if isinstance(r, dict) and 'text' in r else r for r in json.load(open(f'{D}/{n}.json'))]
def strip_new(t):  # the round-8 view of a round-9 record: subject, files, body, author only
    return SEP.join(p for p in t.split(SEP) if not re.match(r'^(labels|issue|diff): ', p))

class Head(nn.Module):  # the RobertaClassificationHead shape
    def __init__(self, h, k):
        super().__init__(); self.dense = nn.Linear(h, h); self.drop = nn.Dropout(0.1); self.out = nn.Linear(h, k)
    def forward(self, x): return self.out(self.drop(torch.tanh(self.dense(self.drop(x)))))
class Vertex7(nn.Module):
    def __init__(self, base, lanes, attn='sdpa'):
        super().__init__(); self.enc = AutoModel.from_pretrained(base, add_pooling_layer=False, attn_implementation=attn); h = self.enc.config.hidden_size
        self.lanes = lanes; self.heads = nn.ModuleList([Head(h, len(LABELS[l])) for l in lanes])
    def forward(self, input_ids, attention_mask):
        x = self.enc(input_ids=input_ids, attention_mask=attention_mask).last_hidden_state[:, 0]
        return tuple(hd(x) for hd in self.heads)

def train(lanes, data, maxlen, tag):
    t0 = time.time(); tok = AutoTokenizer.from_pretrained(BASE)
    model = Vertex7(BASE, lanes).to(dev)
    opt = torch.optim.AdamW(model.parameters(), lr=LR, weight_decay=0.01)
    plan = []
    for li, l in enumerate(lanes):
        X, y = data[l]; ep = EPC if l == 'commit' else EPS
        for e in range(ep):
            perm = np.random.permutation(len(X)); plan += [(li, perm[i:i + BS]) for i in range(0, len(X), BS)]
    order = np.random.permutation(len(plan)); steps = len(plan)
    sch = get_linear_schedule_with_warmup(opt, int(0.06 * steps), steps); scaler = torch.cuda.amp.GradScaler()
    model.train()
    for s, pi in enumerate(order):
        li, idx = plan[pi]; l = lanes[li]; X, y = data[l]
        enc = tok([X[j] for j in idx], truncation=True, max_length=maxlen[l], padding=True, return_tensors='pt').to(dev)
        with torch.autocast('cuda', dtype=torch.float16):
            loss = nn.functional.cross_entropy(model(**enc)[li].float(), torch.tensor(y[idx]).to(dev))
        opt.zero_grad(); scaler.scale(loss).backward(); scaler.unscale_(opt); torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0); scaler.step(opt); scaler.update(); sch.step()
        if s % 100 == 0: print(tag, 'step', s, '/', steps, 'loss', round(float(loss), 4), 'elapsed', round(time.time() - t0), 'lane', l, 'maxchars', max(len(X[j]) for j in idx), flush=True)
    model.eval(); return model, tok, round(time.time() - t0)

def logits(model, tok, li, texts, maxlen, bs=128):
    order = np.argsort([len(t) for t in texts]); K = model.heads[li].out.out_features
    out = np.zeros((len(texts), K), dtype=np.float32)
    with torch.no_grad(), torch.autocast('cuda', dtype=torch.float16):
        for i in range(0, len(texts), bs):
            idx = order[i:i + bs]; enc = tok([texts[j] for j in idx], truncation=True, max_length=maxlen, padding=True, return_tensors='pt').to(dev)
            out[idx] = model(**enc)[li].float().cpu().numpy()
    return out
def acc(L, rows, labs): return float((L.argmax(1) == np.array([labs.index(r['label']) for r in rows])).mean())

only = sys.argv[1:] or ['v7', 'nodiff', 'onnx']
ctr, cva, cte, cpool = load('commit-train'), load('commit-val'), load('commit-test'), load('commit-pool')
str_, sva, ste = load('scaffold-train'), load('scaffold-val'), load('scaffold-test-flat')
r8 = load('r8-commit-test')  # round 8's frozen test (its own records, no diff / forge segments)
lab = lambda rows, l: np.array([LABELS[l].index(r['label']) for r in rows])
maxlen = {'commit': MAXC, 'scaffold': MAXS}

if 'v7' in only:
    data = {'commit': ([r['text'] for r in ctr], lab(ctr, 'commit')), 'scaffold': ([r['text'] for r in str_], lab(str_, 'scaffold'))}
    model, tok, sec = train(['commit', 'scaffold'], data, maxlen, 'v7')
    res = {'base': BASE, 'lanes': ['commit', 'scaffold'], 'labels': LABELS, 'maxlen': maxlen, 'seconds': sec}
    for name, rows in (('val', cva), ('test', cte), ('r8test', r8)):
        L = logits(model, tok, 0, [r['text'] for r in rows], MAXC); res['commit_' + name + '_logits'] = np.round(L, 3).tolist(); res['commit_' + name + '_acc'] = acc(L, rows, LABELS['commit'])
    for name, rows in (('val', sva), ('test', ste)):
        L = logits(model, tok, 1, [r['text'] for r in rows], MAXS); res['scaffold_' + name + '_logits'] = np.round(L, 3).tolist(); res['scaffold_' + name + '_acc'] = acc(L, rows, LABELS['scaffold'])
    res['commit_train_logits'] = np.round(logits(model, tok, 0, [r['text'] for r in ctr], MAXC), 3).tolist()
    res['commit_pool_logits'] = np.round(logits(model, tok, 0, [r['text'] for r in cpool], MAXC), 3).tolist()
    json.dump(res, open(f'{OUT}/vertex7.json', 'w'))
    print('v7 DONE val commit', res['commit_val_acc'], 'scaffold', res['scaffold_val_acc'], 'seconds', sec, flush=True)  # test accuracy is stored, deliberately not printed
    torch.save(model.state_dict(), f'{OUT}/vertex7.pt'); tok.save_pretrained(f'{OUT}/tok')
    del model; torch.cuda.empty_cache()

if 'nodiff' in only:
    data = {'commit': ([strip_new(r['text']) for r in ctr], lab(ctr, 'commit'))}
    model, tok, sec = train(['commit'], data, {'commit': 192}, 'nodiff')
    res = {'base': BASE, 'what': 'commit teacher on records WITHOUT labels / issue / diff (round 8 observations only)', 'seconds': sec}
    for name, rows in (('val', cva), ('test', cte)):
        L = logits(model, tok, 0, [strip_new(r['text']) for r in rows], 192); res[name + '_logits'] = np.round(L, 3).tolist(); res[name + '_acc'] = acc(L, rows, LABELS['commit'])
    json.dump(res, open(f'{OUT}/teacher-nodiff.json', 'w')); print('nodiff DONE val', res['val_acc'], flush=True)
    del model; torch.cuda.empty_cache()

if 'onnx' in only:
    from onnxruntime.quantization import quantize_dynamic, QuantType
    import onnxruntime as ort
    tok = AutoTokenizer.from_pretrained(f'{OUT}/tok'); model = Vertex7(BASE, ['commit', 'scaffold'], 'eager'); model.load_state_dict(torch.load(f'{OUT}/vertex7.pt', map_location='cpu')); model.eval()
    ex = tok(['a b c'], return_tensors='pt')
    torch.onnx.export(model, (ex['input_ids'], ex['attention_mask']), f'{OUT}/v7-fp32.onnx', input_names=['input_ids', 'attention_mask'], output_names=['commit', 'scaffold'],
                      dynamic_axes={'input_ids': {0: 'b', 1: 's'}, 'attention_mask': {0: 'b', 1: 's'}, 'commit': {0: 'b'}, 'scaffold': {0: 'b'}}, opset_version=14, do_constant_folding=True)
    quantize_dynamic(f'{OUT}/v7-fp32.onnx', f'{OUT}/v7-int8.onnx', weight_type=QuantType.QUInt8, op_types_to_quantize=['MatMul', 'Gemm', 'Gather'])
    sess = ort.InferenceSession(f'{OUT}/v7-int8.onnx', providers=['CPUExecutionProvider'])
    v7 = json.load(open(f'{OUT}/vertex7.json')); agree = {'commit': 0, 'scaffold': 0}; n = 200
    for lane, li, rows, ml in (('commit', 0, cva[:n], MAXC), ('scaffold', 1, sva[:n], MAXS)):
        ref = np.array(v7[lane + '_val_logits'][:n])
        for i, r in enumerate(rows):
            e = tok([r['text']], truncation=True, max_length=ml, return_tensors='np')
            o = sess.run([lane], {'input_ids': e['input_ids'].astype(np.int64), 'attention_mask': e['attention_mask'].astype(np.int64)})[0][0]
            agree[lane] += int(o.argmax() == ref[i].argmax())
    sample = [r['text'] for r in cva[:300]] + [r['text'] for r in sva[:100]]
    ids = [tok(t, truncation=True, max_length=MAXC if i < 300 else MAXS)['input_ids'] for i, t in enumerate(sample)]
    json.dump({'texts': sample, 'ids': ids, 'maxlen': [MAXC] * 300 + [MAXS] * 100, 'int8_agrees_with_fp16_on_val': {k: v / n for k, v in agree.items()}, 'bytes': os.path.getsize(f'{OUT}/v7-int8.onnx')}, open(f'{OUT}/v7-check.json', 'w'))
    print('onnx DONE', {k: v / n for k, v in agree.items()}, os.path.getsize(f'{OUT}/v7-int8.onnx'), flush=True)
print('ALL DONE', flush=True)

# gpu9.py — ROUND 9: rent ONE community GPU for vertex 7 (roberta-large, two heads) + the ablation teacher + the ONNX int8 export (the official runpod-torch-v240 template, GraphQL), and always give it back.
# usage: python tools/gpu8.py balance | up | status <id> | down <id>.  The API key is read from ~/.runpod/config.toml and is never printed.
import sys, os, time, tomllib, json
import runpod
from runpod.api.graphql import run_graphql_query
cfg = tomllib.load(open(os.path.expanduser('~/.runpod/config.toml'), 'rb'))
runpod.api_key = cfg.get('apikey') or cfg.get('default', {}).get('apikey')

def balance():
    return run_graphql_query('query { myself { clientBalance currentSpendPerHr } }')['data']['myself']

def info(pid):
    q = 'query { pod(input:{podId:"%s"}) { id desiredStatus costPerHr runtime { uptimeInSeconds ports { ip isIpPublic privatePort publicPort type } } } }' % pid
    return run_graphql_query(q)['data']['pod']

cmd = sys.argv[1]
if cmd == 'balance':
    print(balance())
elif cmd == 'up':
    print('balance before', balance())
    for gpu in ['NVIDIA GeForce RTX 3090', 'NVIDIA RTX A5000', 'NVIDIA RTX A4500', 'NVIDIA RTX A4000']:
        m = ('mutation { podFindAndDeployOnDemand(input:{cloudType:COMMUNITY, gpuCount:1, volumeInGb:40, containerDiskInGb:40, gpuTypeId:"%s", '
             'name:"femto-cube-r9-vertex7", templateId:"runpod-torch-v240", ports:"22/tcp", startSsh:true, volumeMountPath:"/workspace"}) '
             '{ id desiredStatus costPerHr } }' % gpu)
        try:
            print('created', gpu, run_graphql_query(m)); break  # break on the first pod: never loop past a created one
        except Exception as e:
            print('no', gpu, str(e)[:100])
elif cmd == 'status':
    print(json.dumps(info(sys.argv[2])), balance())
elif cmd == 'down':
    print(run_graphql_query('mutation { podTerminate(input:{podId:"%s"}) }' % sys.argv[2])); time.sleep(3); print('balance after', balance())

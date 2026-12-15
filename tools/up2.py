# up2.py — rent ONE community RTX 3090 via the official template (the raw image hangs). usage: python tools/up2.py up | down <id> | bal
import sys, os, time, tomllib, json
import runpod
from runpod.api.graphql import run_graphql_query
cfg = tomllib.load(open(os.path.expanduser('~/.runpod/config.toml'), 'rb'))
runpod.api_key = cfg.get('apikey')
def balance(): return run_graphql_query('query { myself { clientBalance currentSpendPerHr } }')['data']['myself']
cmd = sys.argv[1]
if cmd == 'up':
    print('balance before', balance())
    for gpu in [os.environ.get('GPU', 'NVIDIA GeForce RTX 3090'), 'NVIDIA GeForce RTX 3090', 'NVIDIA RTX A5000']:
        m = ('mutation { podFindAndDeployOnDemand(input:{cloudType:COMMUNITY, gpuCount:1, volumeInGb:30, containerDiskInGb:30, gpuTypeId:"%s", '
             'name:"femto-cube-r2", templateId:"runpod-torch-v240", startSsh:true, volumeMountPath:"/workspace"}) { id costPerHr machineId } }' % gpu)
        try: print('created', gpu, json.dumps(run_graphql_query(m))); break
        except Exception as e: print('no', gpu, str(e)[:100])
elif cmd == 'down':
    print(run_graphql_query('mutation { podTerminate(input:{podId:"%s"}) }' % sys.argv[2])); time.sleep(3); print("balance after", balance())
elif cmd == 'bal': print(balance())

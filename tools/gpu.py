# gpu.py — rent ONE community RTX 3090 for the teacher run, and always give it back.  usage: python tools/gpu.py up | status <id> | down <id>
import sys, os, time, tomllib, json
import runpod
from runpod.api.graphql import run_graphql_query
cfg = tomllib.load(open(os.path.expanduser('~/.runpod/config.toml'), 'rb'))
runpod.api_key = cfg.get('apikey') or cfg.get('default', {}).get('apikey')
GPU = os.environ.get("GPU", "NVIDIA GeForce RTX 3090")
IMG = 'runpod/pytorch:2.4.0-py3.11-cuda12.4.1-devel-ubuntu22.04'

def balance():
    return run_graphql_query('query { myself { clientBalance currentSpendPerHr } }')['data']['myself']

def info(pid):
    q = 'query { pod(input:{podId:"%s"}) { id desiredStatus costPerHr runtime { uptimeInSeconds ports { ip isIpPublic privatePort publicPort type } } } }' % pid
    return run_graphql_query(q)['data']['pod']

cmd = sys.argv[1]
if cmd == 'up':
    print('balance before', balance())
    for gpu in ['NVIDIA GeForce RTX 3090', 'NVIDIA RTX A5000', 'NVIDIA RTX A4500', 'NVIDIA GeForce RTX 4090', 'NVIDIA RTX A4000', 'NVIDIA RTX A6000']:
        m = ('mutation { podFindAndDeployOnDemand(input:{cloudType:COMMUNITY, gpuCount:1, volumeInGb:30, containerDiskInGb:30, gpuTypeId:"%s", '
             'name:"femto-cube-teachers", imageName:"%s", ports:"22/tcp", supportPublicIp:true, startSsh:true, volumeMountPath:"/workspace"}) '
             '{ id desiredStatus costPerHr } }' % (gpu, IMG))
        try:
            print('created', gpu, run_graphql_query(m)); break
        except Exception as e:
            print('no', gpu, str(e)[:80])
elif cmd == 'status':
    print(json.dumps(info(sys.argv[2])), balance())
elif cmd == 'down':
    print(runpod.terminate_pod(sys.argv[2])); time.sleep(3); print('balance after', balance())

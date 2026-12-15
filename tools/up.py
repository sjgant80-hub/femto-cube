import runpod,tomllib,os,sys
from runpod.api.graphql import run_graphql_query
cfg=tomllib.load(open(os.path.expanduser('~/.runpod/config.toml'),'rb')); runpod.api_key=cfg.get('apikey')
IMG=sys.argv[1] if len(sys.argv)>1 else 'runpod/pytorch:2.4.0-py3.11-cuda12.4.1-devel-ubuntu22.04'
for cloud in ['COMMUNITY']:
  for gpu in ['NVIDIA RTX A5000','NVIDIA GeForce RTX 4090','NVIDIA GeForce RTX 3090']:
    v='cloudType:%s, gpuCount:1, volumeInGb:30, containerDiskInGb:30, gpuTypeId:"%s", name:"femto-cube-teachers", imageName:"%s", ports:"22/tcp", startSsh:true'%(cloud,gpu,IMG)
    try:
        r=run_graphql_query('mutation { podFindAndDeployOnDemand(input:{%s}) { id costPerHr machineId } }'%v); print('OK',cloud,gpu,r); raise SystemExit
    except SystemExit: raise
    except Exception as e: print('no',cloud,gpu,str(e)[:70])

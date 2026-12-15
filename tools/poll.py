import runpod,tomllib,os,sys,time,json
from runpod.api.graphql import run_graphql_query
cfg=tomllib.load(open(os.path.expanduser('~/.runpod/config.toml'),'rb')); runpod.api_key=cfg.get('apikey')
pid=sys.argv[1]; t0=time.time()
while time.time()-t0 < float(sys.argv[2]):
    r=run_graphql_query('query { pod(input:{podId:"%s"}) { desiredStatus runtime { uptimeInSeconds ports { ip publicPort privatePort isIpPublic } } } }'%pid)['data']['pod']
    if r and r['runtime'] and r['runtime']['ports']:
        print(json.dumps(r)); sys.exit(0)
    time.sleep(8)
print('timeout', r); sys.exit(1)

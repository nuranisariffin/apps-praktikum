import json, sys, re
sys.path.insert(0,'/tmp/dskp/scripts')
from parse import parse
m=json.load(open(sys.argv[1])); part=int(sys.argv[2]); n=int(sys.argv[3])
D='/mnt/user-data/uploads/Downloads/'
clean=lambda t: re.sub(r'\s+',' ',re.sub(r'\b(Murid boleh:|Pupils are able to:|Pupil is able to:|Pupils are able:|Murid dapat:)','',t)).strip()
out={}
for i,(f,(subj,lvl)) in enumerate(m.items()):
    if i%n!=part: continue
    secs=[s for s in parse(D+f) if s['sps']]
    out[subj+'|'+lvl]={'file':f,'sections':[{'topics':{str(k):v for k,v in s['topics'].items()},'sks':{k:clean(v) for k,v in s['sks'].items()},'sps':{k:clean(v) for k,v in s['sps'].items()}} for s in secs]}
    print(subj,lvl,[(len(s['topics']),len(s['sks']),len(s['sps'])) for s in secs],flush=True)
json.dump(out,open(f'/tmp/dskp/raw_en_{part}.json','w'),ensure_ascii=False)

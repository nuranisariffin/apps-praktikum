import json, sys, re
sys.path.insert(0,'/tmp/dskp/scripts')
from parse import parse
m=json.load(open('/tmp/dskp/scripts/map.json'))
out={}
D='/mnt/user-data/uploads/Downloads/'
def cleansk(t):
    t=clean(t); t=re.split(r'\s(?:CATATAN|Catatan|Nota|NOTA|Notes|NOTES)\s?:',t)[0]
    return re.sub(r'(\s\((?:i|ii|iii|iv|v|vi|vii|viii|ix|x)\))+$','',t).strip()
clean=lambda t: re.sub(r'\s+',' ',re.sub(r'\b(Murid boleh:|Pupils are able to:|Pupil is able to:|Pupils are able:|Murid dapat:)','',t)).strip()
for f,(subj,lvl) in m.items():
    secs=parse(D+f)
    secs=[s for s in secs if s['sps']]
    res=[]
    for s in secs:
        res.append({'topics':{str(k):v for k,v in s['topics'].items()},'sks':{k:cleansk(v) for k,v in s['sks'].items()},'sps':{k:clean(v) for k,v in s['sps'].items()}})
    out[subj+'|'+lvl]={'file':f,'sections':res}
    print(subj,lvl,'| sections',len(res),'|',[ (len(s['topics']),len(s['sks']),len(s['sps'])) for s in res], flush=True)
json.dump(out,open('/tmp/dskp/raw.json','w'),ensure_ascii=False,indent=1)

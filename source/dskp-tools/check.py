import json,re
raw=json.load(open('/tmp/dskp/raw.json'))
for k,v in raw.items():
    txt=open('/tmp/dskp/txt/'+v['file'][:-4]+'.txt').read()
    found=set(re.findall(r'(?<![\d.])(\d{1,2}\.\d{1,2}\.\d{1,2})(?![\d.])',txt))
    got=set()
    for s in v['sections']: got|=set(s['sps'])
    miss=sorted(found-got, key=lambda x:[int(i) for i in x.split('.')])
    print(k, 'got',len(got),'text',len(found),'missing',miss[:25])

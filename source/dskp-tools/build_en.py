import json,re
raw=json.load(open('/tmp/dskp/raw_en.json'))
key=lambda x:[int(i) for i in x.split('.')]

def fx(t):
    t=re.split(r'\s*(?:Standard Pembelajaran|Standard Kandungan|STANDARD PEMBELAJARAN|STANDARD KANDUNGAN|Content Standard|Learning Standard|CONTENT STANDARD|LEARNING STANDARD)\b',t)[0]
    import unicodedata
    for a,c in {'\uf070':'π','\uf0b9':'≠','\uf0b0':'°','\uf071':'θ','\uf0e0':'→','\uf0c8':'∪','\uf0c7':'∩'}.items(): t=t.replace(a,c)
    t=''.join(unicodedata.normalize('NFKC',ch) if 0x1D400<=ord(ch)<=0x1D7FF else ch for ch in t)
    t=re.sub(r'\s*Pupils? (?:is|are) able to\s?:\s*$','',t)
    t=t.replace('()','').replace('\uf0b7','•').replace('\uf06c','•')
    t=re.sub(r'\s+(Murid|boleh:|Murid boleh|Pupils|Pupil)\s*$','',t)
    t=re.sub(r'\s(Murid|boleh:)(?=\s|$)','',t)
    return re.sub(r'\s+',' ',t).strip()
for v in raw.values():
    for s in v['sections']:
        s['sps']={k:fx(x) for k,x in s['sps'].items()}; s['sks']={k:fx(x) for k,x in s['sks'].items()}
import re as _re
def fxe(t):
    t=_re.sub(r'\s*(?:A student|A pupil|Pupils|Pupil)?\s*(?:is|are|will be)?\s*able to\s?:\s*$','',t)
    t=_re.sub(r'\s*CONTENT STANDARDS?\s*$','',t)
    return t.strip()
for v in raw.values():
    for s in v['sections']:
        s['sps']={k:fxe(x) for k,x in s['sps'].items()}
        s['sks']={k:_re.sub(r'\s+',' ',fxe(x).replace(' Pupils ',' ')).strip() for k,x in s['sks'].items()}
def P(k): return max(raw[k]['sections'],key=lambda s:len(s['sps']))
s=P('Sains|Tingkatan 1')
s['topics'].update({'1':'INTRODUCTION TO SCIENTIFIC INVESTIGATION','2':'CELL AS THE BASIC UNIT OF LIFE','3':'COORDINATION AND RESPONSES','4':'REPRODUCTION','5':'MATTER','6':'PERIODIC TABLE','7':'AIR','8':'LIGHT AND OPTICS','9':'EARTH'})
s=P('Sains|Tahun 4'); s['topics']['10']='MACHINES'; s['sks'].setdefault('10.1','Lever')
out={}; issues=[]
for k,v in raw.items():
    subj,lvl=k.split('|')
    secs=v['sections']
    if '4 & 5' in lvl:
        secs=sorted(secs,key=lambda s:-len(s['sps']))[:2]; secs=[s for s in v['sections'] if s in secs]
        lvls=['Tingkatan 4','Tingkatan 5']
    else:
        secs=[max(secs,key=lambda s:len(s['sps']))]; lvls=[lvl]
    for s,L in zip(secs,lvls):
        topics={}
        for spn,t in s['sps'].items():
            a,b,c=spn.split('.')
            skn=a+'.'+b
            if skn not in s['sks']: issues.append((k,L,'no SK for',spn))
            if not t: issues.append((k,L,'empty SP',spn))
            if len(t)>350: issues.append((k,L,'long SP',spn,t[:400]))
        for skn,t in s['sks'].items():
            if not t: issues.append((k,L,'empty SK',skn))
            if len(t)>220: issues.append((k,L,'long SK',skn,t))
        tops=sorted({x.split('.')[0] for x in list(s['sps'])+list(s['sks'])},key=int)
        tl=[]
        for tn in tops:
            title=s['topics'].get(tn)
            if not title: issues.append((k,L,'no topic title',tn))
            sks=[]
            for skn in sorted([x for x in s['sks'] if x.split('.')[0]==tn],key=key):
                sps=[[n,s['sps'][n]] for n in sorted([x for x in s['sps'] if x.rsplit('.',1)[0]==skn],key=key)]
                if not sps: issues.append((k,L,'SK no SPs',skn)); continue
                sks.append([skn,s['sks'][skn],sps])
            if sks: tl.append([tn,title or '',sks])
        en='English' in v['file']
        src=('DSKP KSSR (Revised 2017) ' if L.startswith('Tahun') else 'DSKP KSSM ')+{'Sains':'Science','Matematik':'Mathematics'}[subj]+' '+L.replace('Tahun','Year').replace('Tingkatan','Form')+' (English version), Curriculum Development Division, MOE'
        d={'s':src,'t':tl}
        if en: d['en']=1
        out.setdefault(subj,{})[L]=d
json.dump(out,open('/tmp/dskp/dskp_en.json','w'),ensure_ascii=False,separators=(',',':'))
for i in issues: print(i)
# order subjects/levels
order=['Sains','Matematik']
lv=['Tahun %d'%i for i in range(1,7)]+['Tingkatan %d'%i for i in range(1,6)]
out={s:{l:out[s][l] for l in lv if l in out[s]} for s in order}
json.dump(out,open('/tmp/dskp/dskp_en.json','w'),ensure_ascii=False,separators=(',',':'))
import os; print(os.path.getsize('/tmp/dskp/dskp_en.json'))

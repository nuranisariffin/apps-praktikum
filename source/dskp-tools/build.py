import json,re
raw=json.load(open('/tmp/dskp/raw.json'))
key=lambda x:[int(i) for i in x.split('.')]

def P(k,i):
    return raw[k]['sections'][i] if i>=0 else max(raw[k]['sections'],key=lambda s:len(s['sps']))
# Pembetulan: nombor yang salah cetak / tidak terbaca dalam PDF asal
s=P('Bahasa Melayu|Tahun 1',-1); s['sks']['2.2']='Membaca, memahami, dan menaakul bahan grafik dan bukan grafik'
if '4.4.1' in s['sps'] and '4.1' in s['sks']: s['sps']['4.1.1']=s['sps'].pop('4.4.1')
s=P('Bahasa Melayu|Tahun 2',-1); s['sks']['2.2']='Membaca, memahami, dan menaakul bahan grafik dan bukan grafik'
s=sorted(raw['Matematik|Tingkatan 4 & 5']['sections'],key=lambda s:-len(s['sps']))[1]
for k in [k for k in list(s['sps']) if k.startswith('1.0.')]: s['sps']['1.1.'+k.split('.')[2]]=s['sps'].pop(k)
for s in raw['Sains|Tingkatan 4 & 5']['sections']:
    if '4.4.1' in s['sps'] and '4.4' not in s['sks']: s['sks']['4.4']='Agriculture and Forestry Sector'
s=P('Sains|Tingkatan 1',-1)
s['topics'].update({'1':'PENGENALAN KEPADA PENYIASATAN SAINTIFIK','2':'SEL SEBAGAI UNIT ASAS HIDUPAN','3':'KOORDINASI DAN GERAKBALAS','4':'PEMBIAKAN','5':'JIRIM','6':'JADUAL BERKALA','7':'UDARA','8':'CAHAYA DAN OPTIK','9':'BUMI'})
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
MANUAL={('Matematik|Tingkatan 2','13.1.1'):'Melaksanakan eksperimen kebarangkalian mudah, dan seterusnya menentukan nisbah (kekerapan berlakunya suatu peristiwa) / (bilangan cubaan) sebagai kebarangkalian eksperimen bagi suatu peristiwa.',
 ('Matematik|Tingkatan 3','1.2.4'):'Menentusahkan a⁰ = 1 dan a⁻ⁿ = 1/aⁿ ; a ≠ 0.',
 ('Matematik|Tingkatan 3','9.1.2'):'Menyiasat dan mentafsir persamaan garis lurus dalam bentuk lain seperti ax + by = c dan x/a + y/b = 1, serta menukarkan kepada bentuk y = mx + c dan sebaliknya.'}
for (k,n),txt in MANUAL.items():
    s=max(raw[k]['sections'],key=lambda s:len(s['sps'])); assert n in s['sps']; s['sps'][n]=txt
for s in raw['Matematik|Tingkatan 4 & 5']['sections']:
    if '1.1.3' in s['sps']: s['sps']['1.1.3']=s['sps']['1.1.3'].replace('ax2 + bx + c','ax² + bx + c')
s=max(raw['Bahasa Melayu|Tahun 6']['sections'],key=lambda s:len(s['sps']))
s['sks']['1.1']='Mendengar dan memberikan respons semasa berkomunikasi dalam situasi formal dan situasi tidak formal.'
s['sps']['1.1.1']='Mendengar, mengecam sebutan dan menyebut semula ujaran yang terdapat dalam pelbagai situasi.'
s['sps']['1.1.3']='Mendengar, mentafsir dan memberikan respons terhadap penyataan secara kritis dan kreatif.'
for k in ('1.1.4','1.1.5','1.1.6'): s['sps'].pop(k,None)
s['sps']['4.4.2']='Mempersembahkan keindahan seni tulisan jawi melalui kata-kata hikmat.'
s['sps']['5.3.4']='Memahami dan membina ayat susunan biasa dan susunan songsang mengikut konteks.'
s=max(raw['Sains|Tingkatan 3']['sections'],key=lambda s:len(s['sps']))
if '2.2.3' in s['sps'] and '2.2.2' not in s['sps']: s['sps']['2.2.2']=s['sps'].pop('2.2.3')
if '2.5' not in s['sks']:
    s['sks']['2.5']='Pertukaran gas dalam tumbuhan'
    s['sps']['2.5.1']='Menerangkan mekanisme pertukaran gas dalam tumbuhan.'
    s['sps']['2.5.2']=s['sps'].pop('2.4.2')
s=raw['Matematik|Tahun 1']['sections'][0]
if '2.6.2' in s['sps'] and '2.6.1' not in s['sps']: s['sps']['2.6.1']=s['sps'].pop('2.6.2')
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
        src=('DSKP KSSR (Semakan 2017) ' if L.startswith('Tahun') else 'DSKP KSSM ')+subj+' '+(lvl if '4 & 5' in lvl else L).replace('&','dan')+', Bahagian Pembangunan Kurikulum, KPM'
        d={'s':src,'t':tl}
        if en: d['en']=1
        out.setdefault(subj,{})[L]=d
json.dump(out,open('/tmp/dskp/dskp.json','w'),ensure_ascii=False,separators=(',',':'))
for i in issues: print(i)
# order subjects/levels
order=['Sains','Matematik','Bahasa Melayu']
lv=['Tahun %d'%i for i in range(1,7)]+['Tingkatan %d'%i for i in range(1,6)]
out={s:{l:out[s][l] for l in lv if l in out[s]} for s in order}
json.dump(out,open('/tmp/dskp/dskp.json','w'),ensure_ascii=False,separators=(',',':'))
import os; print(os.path.getsize('/tmp/dskp/dskp.json'))

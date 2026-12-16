# Tambah Pendidikan Islam (Jawi) ke src/dskp.json daripada dskp-tools/pi/*.txt
# Fail .txt ditaip daripada DSKP rasmi BPK (teks Jawi & Arab dalam PDF ialah imej/fon lama).
# Format baris: T|no|tajuk  K|no.sk|teks SK  P|no.sk.sp|teks SP
# Setiap tajuk/SK/SP juga diberi Rumi (transliterasi pi_rumi.py): tajuk & SK di indeks 3, SP di indeks 2.
import json,re,os,sys
H=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,H)
from pi_rumi import tr, miss
def conv(path):
    t=[];cur=sk=None
    for ln in open(path,encoding='utf8'):
        ln=ln.rstrip('\n')
        if not ln.strip(): continue
        k,n,txt=ln.split('|',2); txt=re.sub(r'\s+',' ',txt).strip()
        if k=='T': cur=[n,txt,[],tr(txt)]; t.append(cur)
        elif k=='K': sk=[n,txt,[],tr(txt)]; cur[2].append(sk)
        elif k=='P': sk[2].append([n,txt,tr(txt)])
    return t
BPK='Bahagian Pembangunan Kurikulum, KPM'
LV={**{f't{i}':(f'Tahun {i}',f'DSKP KSSR (Semakan 2017) Pendidikan Islam Tahun {i}, {BPK}') for i in range(1,7)},
    **{f'f{i}':(f'Tingkatan {i}',f'DSKP KSSM Pendidikan Islam Tingkatan {i}, {BPK}') for i in (1,2,3)},
    'f4':('Tingkatan 4',f'DSKP KSSM Pendidikan Islam Tingkatan 4 dan 5, {BPK}'),
    'f5':('Tingkatan 5',f'DSKP KSSM Pendidikan Islam Tingkatan 4 dan 5, {BPK}')}
p=os.path.join(H,'..','src','dskp.json'); d=json.load(open(p,encoding='utf8'))
d['Pendidikan Islam']={lv:{'s':s,'rtl':1,'rumi':1,'t':conv(os.path.join(H,'pi',k+'.txt'))} for k,(lv,s) in LV.items()}
json.dump(d,open(p,'w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
print({lv:sum(len(s[2]) for x in v['t'] for s in x[2]) for lv,v in d['Pendidikan Islam'].items()})
assert not miss, miss

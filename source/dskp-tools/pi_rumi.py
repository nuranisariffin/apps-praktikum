# Transliterasi Jawi -> Rumi untuk SK/SP Pendidikan Islam (dijana oleh apps, bukan teks rasmi DSKP).
# Kamus perkataan dalam pi_rumi_map.txt ("jawi rumi"; "=" kekal tulisan Arab, "@" buang).
# Petikan hadis/doa dalam bahasa Arab (bermula "عن", "قال" atau "اللهم") dikekalkan dalam tulisan Arab.
import re,os
H=os.path.dirname(os.path.abspath(__file__))
AR=re.compile(r'(?:^|(?<=[\s:(]))(عن|قال|اللهم)\s')
WD=re.compile('[\u0621-\u063A\u0640-\u0652\u0654\u0670-\u06D3\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF]+')
def split(t):
    m=AR.search(t)
    return (t[:m.start()],t[m.start():]) if m else (t,'')
M={}
for ln in open(os.path.join(H,'pi_rumi_map.txt'),encoding='utf8'):
    if ln.strip():
        a,b=ln.rstrip('\n').split(' ',1); M[a]=b
PH=[("ال شمسية","alif lam syamsiah"),("ال قمرية","alif lam qamariah"),("تيك سوكو","tiga suku"),("تيك س","teks"),("ساٴين س","sains"),("نبي محمد","Nabi Muhammad"),("عبد الرحمن","Abdul Rahman"),("مڠهوبوڠ كاٴيتكنڽ","menghubungkaitkannya"),("رضي الله عنهما","r.a."),("رضي الله عنها","r.ha."),("رضي الله عنه","r.a."),("سبحانه وتعالى","SWT"),("عليه السلام","a.s."),
("صلى الله عليه وسلم","SAW"),("ﷺ","SAW"),("صلاح الدين","Salahuddin"),("عيد الأضحى","Aidiladha"),("تحية المسجد","tahiyyatul masjid"),
("قيام الليل","qiamullail"),("وليمة العروس","walimatul urus"),("أولوا العزم","Ulul Azmi"),("أهل السنة والجماعة","Ahli Sunnah Wal Jamaah"),
("آل عمران","Ali 'Imran"),("رسول الله","Rasulullah"),("ذكر الله","zikrullah"),("الله","Allah")]
PUN={'،':',','؛':';','؟':'?','٢':'٢'}
miss=set()
def word(w):
    if w in M:
        r=M[w]; return '' if r=='@' else ('' if r=='=' else r)
    miss.add(w); return w
def tr(t):
    a,ar=split(t)
    L=WD.pattern[:-1]
    for x,y in PH: a=re.sub('(?<!'+L+')'+re.escape(x)+'(?!'+L+')','\x00'+y+'\x01',a)
    out=[];i=0
    # tokens: protected phrases, words, others
    for m in re.finditer(r'\x00([^\x01]*)\x01|('+WD.pattern+r')(٢)?|(.)',a,re.S):
        if m.group(1) is not None: out.append(m.group(1))
        elif m.group(2):
            r=word(m.group(2)); out.append(r+('-'+r if m.group(3) else ''))
        else:
            c=m.group(4); out.append(PUN.get(c,c))
    s=''.join(out)
    s=re.sub(r' +',' ',s).replace(' ,',',').replace(' .','.').strip()
    if ar: s=(s+' '+ar).strip()
    return s[:1].upper()+s[1:] if s else s

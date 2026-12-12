import pdfplumber, re, json, sys, collections
SP_RE = re.compile(r'^(\d{1,2})\.(\d{1,2})\.(\d{1,2})$')
SK_RE = re.compile(r'^(\d{1,2})\.(\d{1,2})$')
HDR = re.compile(r'^(TAHAP|PRESTASI|PERFORMANCE|CATATAN|NOTES|PENGUASAAN|MASTERY)$', re.I)
SKIP_LINE = re.compile(r'^(Murid boleh:?|Pupils are able to:?|Murid dapat:?)$', re.I)

def lines_of(words, tol=3):
    words = sorted(words, key=lambda w:(round(w['top']), w['x0']))
    lines=[]
    for w in words:
        if lines and abs(lines[-1]['top']-w['top'])<=tol:
            lines[-1]['w'].append(w)
        else:
            lines.append({'top':w['top'],'w':[w]})
    for l in lines: l['w'].sort(key=lambda w:w['x0'])
    out=[]
    for l in lines:
        if out and l['top']-out[-1]['top']<6 and any(SP_RE.match(w['text']) or SK_RE.match(w['text']) for w in l['w']) and not any(SP_RE.match(w['text']) or SK_RE.match(w['text']) for w in out[-1]['w']):
            prev=out[-1]
            nums=[w for w in l['w'] if SP_RE.match(w['text']) or SK_RE.match(w['text'])]
            rest=[w for w in l['w'] if w not in nums]
            out[-1]={'top':l['top'],'w':nums+prev['w']+rest}
        else: out.append(l)
    return out

def parse(path):
    pdf = pdfplumber.open(path)
    sections=[]  # list of dict(topics, sks, sps)
    cur=None; cur_sk=None; cur_sp=None
    prev_right=None
    pending={}
    def note(key):
        n=int(key.split('.')[0])
        if n not in cur['topics'] and n in pending: cur['topics'][n]=pending[n]
    last_topic_num=0
    def new_section():
        s={'topics':{}, 'sks':collections.OrderedDict(), 'sps':collections.OrderedDict(), 'order':[]}
        sections.append(s); return s
    cur=new_section()
    for pi,page in enumerate(pdf.pages):
        words = page.extract_words(keep_blank_chars=False, use_text_flow=False, x_tolerance=1.5)
        words=sorted(words,key=lambda w:(round(w['top']),w['x0']))
        merged=[]
        for w in words:
            if merged and abs(merged[-1]['top']-w['top'])<3 and w['x0']-merged[-1]['x1']<4 and ((re.match(r'^\d{1,2}$',merged[-1]['text']) and w['text'].startswith('.')) or (re.match(r'^\d{1,2}\.$',merged[-1]['text']) and re.match(r'^\d{1,2}\.\d{1,2}$',w['text']))):
                m0=dict(merged[-1]); m0['text']+=w['text']; m0['x1']=w['x1']; merged[-1]=m0
            else: merged.append(w)
        words=merged
        if not words: continue
        H=page.height
        spw=[w for w in words if SP_RE.match(w['text'])]
        if not spw: 
            continue
        xs=sorted(round(w['x0']) for w in spw)
        # leftmost cluster with at least 1
        sp_x = xs[0]
        # headers to the right
        hdr=[w['x0'] for w in words if HDR.match(w['text']) and w['x0']>sp_x+40]
        vx=set()
        for e in page.edges:
            if e['orientation']=='v' and abs(e['top']-e['bottom'])>30: vx.add(e['x0'])
        cand=[x for x in vx if x>sp_x+60]
        if cand: right=min(cand)
        else:
            right = min(hdr) if hdr else (prev_right or page.width)
        prev_right=right
        blocked=False
        # table header bottom: the lowest header word near top
        hdrw=[w for w in words if re.match(r'^(PEMBELAJARAN|STANDARD|LEARNING|KANDUNGAN|CONTENT)$',w['text']) and w['top']<H*0.35]
        pw=[w for w in hdrw if w['text'] in ('PEMBELAJARAN','LEARNING')]
        if pw:
            t0=min(w['top'] for w in pw)
            top_lim=max(w['bottom'] for w in hdrw if t0-15<=w['top']<=t0+20)
        else:
            top_lim=0
        for l in lines_of(words):
            if l['top']>H-45 : continue
            full=' '.join(w['text'] for w in l['w'])
            m=re.match(r'^(\d{1,2})\.(?:0)?\s+([A-Z][A-Z0-9 ,\-&()’\'/:.]+)$', full.strip())
            if m and full.upper()==full and len(m.group(2))>2:
                n=int(m.group(1)); pending[n]=m.group(2).strip(); continue
            if l['top']<=top_lim: continue
            if re.search(r'\b(PRESTASI|PERFORMANCE)\b',full) and not SP_RE.match(l['w'][0]['text']):
                blocked=True; cur_sp=None; cur_sk=None; continue
            if blocked:
                if any(SP_RE.match(w['text']) for w in l['w']): blocked=False
                else: continue
            skp=[w['text'] for w in l['w'] if w['x0']<sp_x-4]
            spp=[w['text'] for w in l['w'] if sp_x-4<=w['x0']<right-2]
            if skp:
                t=' '.join(skp)
                mm=SK_RE.match(skp[0])
                if mm:
                    key=skp[0]
                    a,b=int(mm.group(1)),int(mm.group(2))
                    if key in cur['sks'] and a==1 and b==1:
                        cur=new_section(); cur_sp=None
                    if key not in cur['sks'] or (cur['sks'][key]=='' and len(skp)>1):
                        rest=skp[1:]
                        while rest and rest[0]==key: rest=rest[1:]
                        cur['sks'][key]=' '.join(rest); cur_sk=key; note(key)
                    else:
                        cur_sk=None
                elif cur_sk is not None and not re.match(r'^\d+$',t):
                    cur['sks'][cur_sk]=(cur['sks'][cur_sk]+' '+t).strip()
            if spp:
                t=' '.join(spp)
                if SKIP_LINE.match(t): continue
                mm=SP_RE.match(spp[0])
                if mm:
                    key=spp[0]
                    if key in cur['sps']:
                        if key.startswith('1.1.') and key=='1.1.1':
                            cur=new_section(); cur_sk=None; cur_sp=None
                        else:
                            cur_sp=None; continue
                    cur['sps'][key]=' '.join(spp[1:]); cur_sp=key; note(key)
                elif cur_sp is not None:
                    if re.match(r'^\d+$',t): continue
                    cur['sps'][cur_sp]=(cur['sps'][cur_sp]+' '+t).strip()
    return sections

if __name__=='__main__':
    s=parse(sys.argv[1])
    for i,sec in enumerate(s):
        print('SECTION',i,'topics',sec['topics'])
        print(' sks',len(sec['sks']),'sps',len(sec['sps']))
    json.dump(s,open(sys.argv[2],'w'),ensure_ascii=False,indent=1)

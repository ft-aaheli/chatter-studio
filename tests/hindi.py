import os,json,urllib.request,base64,hashlib,array
url=os.getenv('STUDIO_URL','http://127.0.0.1:3000')
pack=json.load(urllib.request.urlopen(url+'/english-pack'))
names=['hf_alpha','hf_beta','hm_omega','hm_psi']
assert set(pack['hindiProfiles'])==set(names)
seen=set()
for name in names:
    data=json.dumps(dict(text='नमस्ते! आज मौसम कितना अच्छा है। चलो, थोड़ा घूम आते हैं।',language='hi',engine='kokoro-'+name,rate=155,mood='neutral')).encode()
    clip=json.load(urllib.request.urlopen(url+'/speech',data,timeout=180))
    pcm=base64.b64decode(clip['pcm'])
    samples=array.array('h',pcm)
    duration=len(samples)/24000
    events=clip['events']
    times=[x['t'] for x in events]
    assert clip['nativeProsody'] and clip['rate']==24000 and 2<duration<15
    assert times==sorted(times) and 0<=times[0]<times[-1]<=duration*1000+1
    assert len(events)>25 and any('ː' in e['p'] for e in events)
    assert max(samples)>2000
    seen.add(hashlib.sha256(pcm).digest())
    print(name,round(duration,2),len(times),flush=True)
    if os.getenv('SAMPLES'):open(os.path.join(os.environ['SAMPLES'],name+'.raw'),'wb').write(pcm)
assert len(seen)==4

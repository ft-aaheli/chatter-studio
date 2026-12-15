import base64, json, os, urllib.request, array, time, hashlib
url=os.getenv("STUDIO_URL","http://127.0.0.1:3000")
voices="am_michael am_fenrir bm_george am_echo am_puck af_heart af_bella bf_emma af_sky af_nicole leo kit mia pip".split()
seen=set()
for name in voices:
    start=time.time()
    data=json.dumps(dict(text='Hey, are you ready?',engine='kokoro-'+name,rate=155)).encode()
    out=json.load(urllib.request.urlopen(url+'/speech',data,timeout=120))
    pcm=base64.b64decode(out['pcm'])
    samples=array.array('h',pcm)
    marks=[e['t'] for e in out['events']]
    duration=len(samples)/out['rate']
    assert out['rate']==24000 and max(samples)>1000 and .35<duration<6
    assert marks==sorted(marks) and 0<=marks[0]<marks[-1]<=duration*1000+1
    seen.add(hashlib.sha256(pcm).digest())
    print(name,round(duration,2),len(marks),round(time.time()-start,2),flush=True)
assert len(seen)==len(voices)

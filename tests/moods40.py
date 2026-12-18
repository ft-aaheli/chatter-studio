import os,json,urllib.request,base64,hashlib
url=os.getenv('STUDIO_URL','http://127.0.0.1:3000')
seen=set()
for mood in 'confused unknown_test nervous scared embarrassed disappointed proud playful sarcastic'.split():
 data=dict(text='You knew.',rate=155,engine='kokoro-af_heart',mood=mood,strength=.85)
 clip=json.load(urllib.request.urlopen(url+'/speech',json.dumps(data).encode(),timeout=180))
 raw=base64.b64decode(clip['pcm'])
 times=[v['t'] for v in clip['events']]
 assert clip['nativeProsody'] and times and times==sorted(times) and times[-1]<=len(raw)/48+1
 seen.add(hashlib.sha256(raw).digest())
 print(mood,len(raw),len(times),flush=True)
assert len(seen)==9

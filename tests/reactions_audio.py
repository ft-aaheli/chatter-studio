import json,urllib.request,os,base64
url=os.getenv('STUDIO_URL','http://127.0.0.1:3000')
for i,(mood,word) in enumerate(zip('celebration amazement thinking pain mistake realization relief disgust annoyance sympathy sad surprised'.split(),'Hurray! Wow! Hmm, Ouch! Oops, Aha! Phew, Yuck! Ugh, Aw, Alas, Oh!'.split())):
 data=dict(text=word+' You knew.',rate=155,engine=['kokoro-af_heart','kokoro-am_michael'][i%2],mood=mood,strength=.85)
 clip=json.load(urllib.request.urlopen(url+'/speech',json.dumps(data).encode(),timeout=180))
 raw=base64.b64decode(clip['pcm'])
 times=[v['t'] for v in clip['events']]
 assert clip['nativeProsody'] and times and times==sorted(times) and times[-1]<=len(raw)/48+1
 print(mood,len(raw),len(times),flush=True)

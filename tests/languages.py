import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page()
 url=os.getenv('STUDIO_URL','http://127.0.0.1:3000')
 t.goto(url)
 pack=t.request.get(url+'/english-pack').json()
 assert 'hindiProfiles' not in pack
 for selector in ['#engine','#Bengine']:
  if pack['ready']:t.wait_for_selector(selector+' option[value="kokoro-am_michael"]',state='attached')
  names=t.locator(selector+' option').evaluate_all('opts=>opts.map(o=>o.value)')
  assert 'neural' in names and not set(names).intersection({'classic','rms','slt','awb','kal'}) and not any(n.startswith(('hi','bn','kokoro-h')) for n in names)
  print(selector,len(names))
 for lang,engine in [('hi','classic'),('bn','neural'),('en','bnClassic'),('en','hi'),('en','kokoro-hm_omega'),('en','kokoro-hf_alpha'),*[('en',v) for v in ('classic','kal','rms','awb','slt')],('en','kokoro-af_heart' if pack['ready'] else 'neural')]:
  r=t.request.post(url+'/speech',data=dict(language=lang,engine=engine,text='Hello!',rate=155),timeout=180000)
  print(lang,engine,r.status)
  if lang=='en' and engine in ('neural','kokoro-af_heart'):
   assert r.ok and r.json()['pcm'] and r.json()['events']
  else:assert r.status==400

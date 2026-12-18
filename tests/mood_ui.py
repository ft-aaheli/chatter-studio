from playwright.sync_api import sync_playwright
import os,base64
moods='confident serious skeptical worried curious surprised'.split()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page()
 errors=[];seen=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 def speech(r):
  data=r.request.post_data_json
  seen.append((data['text'],data['mood']))
  r.fulfill(json=dict(rate=22050,events=[dict(t=0,p='a')],nativeProsody=True,pcm=base64.b64encode(bytes(88200)).decode()))
 t.route('**/speech',speech)
 t.goto(os.getenv('STUDIO_URL','http://127.0.0.1:3000'))
 for k in ['emotion','Bemotion']:
  assert set(moods)<=set(t.locator('#'+k+' option').evaluate_all('os=>os.map(o=>o.value)'))
 t.fill('#scriptText','\n'.join('AB'[i%2]+': [stand] ['+m+'] You knew.' for i,m in enumerate(moods)))
 t.click('#play');t.wait_for_function("!document.querySelector('#seek').disabled");t.click('#play')
 assert seen==[('You knew.',m) for m in moods],seen
 for i,m in enumerate(moods):
  t.eval_on_selector('#seek',"(el,x)=>{el.value=x;el.dispatchEvent(new Event('input'))}",.72+2.3*i)
  t.wait_for_timeout(180)
  t.locator('article').screenshot(path='/tmp/'+m+'.png')
 assert not errors,errors
 print(seen)

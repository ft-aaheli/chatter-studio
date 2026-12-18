from playwright.sync_api import sync_playwright
import os,tempfile,base64,subprocess
with sync_playwright() as pw,tempfile.TemporaryDirectory() as tmp:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page()
 errors=[]; seen=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 def speak(r):
  data=r.request.post_data_json
  seen.append((data['text'],data['mood']))
  r.fulfill(json=dict(rate=22050,events=[dict(t=0,p='a')],nativeProsody=True,pcm=base64.b64encode(bytes(44100)).decode()))
 t.route('**/speech',speak)
 t.goto(os.environ.get('STUDIO_URL','http://127.0.0.1:3000'))
 t.check('#showHook')
 for i in range(1,6):
  assert t.is_checked('#hookOn'+str(i))==(i==1)
  assert t.is_visible('#hookBody'+str(i))==(i==1)
 t.check('#hookOn3');t.fill('#hookText3','Later');t.uncheck('#hookOn3')
 assert t.is_hidden('#hookBody3') and t.input_value('#hookText3')=='Later'
 t.locator('#hookRows').screenshot(path='/tmp/hook44.png')
 t.uncheck('#showHook');t.check('#subtitles')
 t.select_option('#look','pair')
 t.fill('#scriptText','A: [stand] Ready?\nB: [cta] [happy] What do you think?\nA: [serious] Back to you.\nB: [walk] [call to action] Your turn!')
 t.click('#play')
 t.wait_for_function("!document.querySelector('#seek').disabled")
 t.click('#play')
 assert seen[1]==('What do you think?','happy') and seen[3]==('Your turn!','confident'),seen
 assert t.is_hidden('#scriptWarnings')
 for i in range(4):
  t.locator('#motionStrip button').nth(i).evaluate('el=>el.click()')
  t.eval_on_selector('#seek',"(el)=>{el.value=+el.value+.5;el.dispatchEvent(new Event('input'))}")
  t.wait_for_timeout(320)
  trans=t.locator('article .features:visible').evaluate_all("es=>es.map(e=>e.getAttribute('transform'))")
  print(i,trans,flush=True)
  assert len(trans)==2 and all(('translate(170 0)' in v)==bool(i%2) for v in trans)
  t.locator('article').screenshot(path='/tmp/cta'+str(i)+'.png')
 t.click('#record')
 t.wait_for_selector('#saveMovie',timeout=180000)
 with t.expect_download() as dl:t.click('#saveMovie')
 out=os.getenv('MOVIE',tmp+'/cta.webm')
 dl.value.save_as(out)
 assert not errors,errors
 print('Passed')

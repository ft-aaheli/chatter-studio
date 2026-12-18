import os,base64,re
from pathlib import Path
from playwright.sync_api import sync_playwright
moods='excited shocked mysterious curious excited stunned explaining amazed excited dreaming laughing confident curious proud confused dreaming'.split()
script=Path(os.environ['SCRIPT']).read_text().strip() if 'SCRIPT' in os.environ else '# Example\n'+'\n'.join('AB'[i%2]+': ['+m+'] Test line.' for i,m in enumerate(moods))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page()
 errors=[];seen=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 def speech(r):
  data=r.request.post_data_json
  seen.append((data['text'],data['mood']))
  r.fulfill(json=dict(rate=22050,events=[dict(t=0,p='a')],nativeProsody=True,pcm=base64.b64encode(bytes(66150)).decode()))
 t.route('**/speech',speech)
 t.goto(os.getenv('STUDIO_URL','http://127.0.0.1:3000'))
 t.wait_for_function("document.querySelector('#engine').value.startsWith('kokoro-')")
 t.fill('#scriptText',script)
 t.check('#subtitles')
 if 'PROJECT' in os.environ:
  t.fill('#projectName','430 Flights')
  t.select_option('#scenery','8')
  t.check('#showHook')
  t.fill('#hookText','430 flights on reward points?')
  print(t.locator("article").bounding_box(),flush=True)
  assert t.locator("article").bounding_box()["width"]>300
  with t.expect_download() as download:t.click('#downloadProject')
  download.value.save_as(os.environ['PROJECT'])
  t.close()
  t=b.new_page()
  t.on("pageerror",lambda e:errors.append(str(e)))
  t.route("**/speech",speech)
  t.goto(os.getenv("STUDIO_URL","http://127.0.0.1:3000"))
  t.wait_for_function("document.querySelector('#engine').value.startsWith('kokoro-')")
  t.set_input_files('#projectFile',os.environ['PROJECT'])
  t.wait_for_timeout(1300);print(t.inner_text("#projectStatus"),errors,flush=True)
  t.wait_for_function("document.querySelector('#projectStatus').textContent.startsWith('Opened')")
  assert t.input_value('#scriptText')==script
 t.click('#play')
 t.wait_for_function("!document.querySelector('#seek').disabled")
 t.click('#play')
 assert [m for _,m in seen]==[{'shocked':'surprised','amazed':'amazement'}.get(m,m) for m in moods],seen
 assert t.locator('#scriptWarnings').is_hidden()
 assert t.locator('#motionStrip button').count()==16
 expected=[re.sub(r'^[AB]: \[\w+\] ','',l).replace('₹15 lakh','15 lakh rupees') for l in script.splitlines() if re.match('^[AB]:',l)]
 assert expected==[s for s,_ in seen]
 print(len(seen),len(set(moods)),sum(len(s.split()) for s in expected),flush=True)
 for i in [2,5,6,9,10,15]:
  t.locator('#motionStrip button').nth(i).evaluate('el=>el.click()')
  t.eval_on_selector('#seek',"(el)=>{el.value=+el.value+.64;el.dispatchEvent(new Event('input'))}")
  t.wait_for_timeout(120)
  t.locator('article').screenshot(path='/tmp/story'+str(i)+'.png')
 assert not errors,errors
 print('passed')

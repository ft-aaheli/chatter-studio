from playwright.sync_api import sync_playwright
import base64,os
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-crash-reporter'])
 t=b.new_page()
 t.on('pageerror',lambda e:print('ERROR',e))
 t.goto('http://localhost:'+os.getenv('PORT','3000'))
 t.set_default_timeout(45000)
 for key,n in [('size',63),('Bsize',121)]:
  t.locator('#'+key).evaluate('(el,n)=>{el.value=n;el.dispatchEvent(new Event("input"))}',n)
 print([t.locator('#'+id).bounding_box()['width'] for id in ['left','right']])
 t.select_option('#engine','mia')
 t.click('#listen')
 t.wait_for_function("document.querySelector('#listen').textContent.includes('Stop')")
 print('Preview passed')
 t.fill('#scriptText','A: This is my voice.\nB: Welcome to the show!')
 t.click('#record')
 t.wait_for_selector('#saveMovie')
 with t.expect_download() as d:t.click('#saveMovie')
 d.value.save_as('resized.webm')
 print('Recorded')
 for voice in ['deep','leo','kit','pip']:
  r=t.request.post(t.url+'speech',data=dict(engine=voice,text='This is my voice.',rate=155))
  assert r.ok,voice
  data=r.json()
  length=len(base64.b64decode(data['pcm']))/44.1
  print(voice,length,data['events'][-1])
  assert length>500 and data['events'][-1]['t']<=length

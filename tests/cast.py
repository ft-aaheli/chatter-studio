from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-crash-reporter'])
 t=b.new_page()
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.goto('http://localhost:3000')
 for voice in ('rms','awb','slt'):
  d=t.request.post('http://localhost:3000/speech',data=dict(text='An amazing sandwich.',engine=voice,rate=155)).json()
  print(voice,d['rate'],len(d['events']))
  assert d['rate']==16000 and len(d['events'])>5
 t.fill('#scriptText','A: Hello, Bloop!\nB: Hello, Professor!')
 t.click('#record')
 t.wait_for_selector('#saveMovie',timeout=60000)
 print(t.inner_text('#notice'))
 t.select_option('#avatar','toast')
 assert t.is_visible('#toast #animated')
 print(errors)
 assert not errors

from playwright.sync_api import sync_playwright
import base64
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page()
 t.goto('http://localhost:3000')
 for lang in ['bn','hi','neural','classic','kal','bnClassic','hiClassic']:
  t.select_option('#engine',lang)
  with t.expect_response('**/speech',timeout=90000) as resp:t.click('#play')
  data=resp.value.json()
  duration=len(base64.b64decode(data['pcm']))/2/data['rate']
  assert duration>1 and len(data['events'])>10
  t.wait_for_function("document.querySelector('#play').textContent.includes('Pause')")
  t.wait_for_timeout(400)
  print(lang,duration,t.inner_text('#status'),data['events'][:3])
  t.click('#play')

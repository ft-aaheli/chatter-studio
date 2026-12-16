from playwright.sync_api import sync_playwright
import json,os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page()
 t.set_default_timeout(6000)
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 requests=[]
 t.on('request',lambda r:requests.append(json.loads(r.post_data)) if r.url.endswith('/speech') else None)
 t.goto('http://127.0.0.1:'+os.getenv('PORT','3000'))
 for key in ['engine','Bengine']:t.select_option('#'+key,'classic')
 t.select_option('#Bemotion','sad')
 t.fill('#scriptText','A: [excited] We made it!\nB: We made it.')
 t.click('#play')
 t.wait_for_function("!document.querySelector('#seek').disabled")
 print(requests)
 assert [r['rate'] for r in requests]==[165,142]
 assert requests[0]['text']=='We made it!'
 t.select_option('#emotion','neutral')
 assert t.locator('#seek').is_disabled()
 t.click('#listen')
 t.wait_for_timeout(500)
 assert requests[-1]['rate']==155
 t.fill('#scriptText','A: [oops] Test')
 t.click('#play')
 t.wait_for_function("document.querySelector('#status').textContent.includes('Unknown emotion')")
 assert not errors,errors
 print('Passed')

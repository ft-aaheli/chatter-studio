from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-crash-reporter'])
 t=b.new_page()
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.goto('http://localhost:3000')
 for id in ['engine','Bengine']:t.select_option('#'+id,'classic')
 t.fill('#scriptText','A: How far did we walk today?\nB: Three miles, and we are still walking!')
 t.click('#record')
 t.wait_for_function("document.querySelector('#status').textContent.startsWith('A')")
 def feet():return t.evaluate("['#pogo','#Briff'].map(s=>document.querySelector(s+' .boot').getAttribute('transform'))")
 first=feet()
 t.wait_for_timeout(310)
 assert all(a!=b for a,b in zip(first,feet()))
 t.wait_for_function("document.querySelector('#status').textContent.startsWith('B')")
 t.wait_for_selector('#saveMovie')
 t.uncheck('#walk')
 t.wait_for_selector('article canvas',state='hidden')
 assert not errors,errors

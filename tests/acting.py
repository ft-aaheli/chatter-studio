from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page()
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.goto('http://127.0.0.1:3000')
 for key in ['engine','Bengine']:t.select_option('#'+key,'classic')
 t.fill('#scriptText','A: [excited] We finally made it to the park!\nB: [sad] Oh no, I forgot our picnic basket.')
 t.click('#play')
 t.wait_for_function("!document.querySelector('#seek').disabled")
 t.click('#play')
 def seek(x):
  t.eval_on_selector('#seek',"(el,x)=>{el.value=x;el.dispatchEvent(new Event('input'))}",x)
  t.wait_for_timeout(160)
 for i in range(6):
  t.select_option('#duo',str(i))
  seek(.65)
  assert t.locator('article .actingHead:visible').count()==2
  for head in t.locator('article .actingHead:visible').all():
   assert head.get_attribute('transform')
   assert head.locator('.brows').get_attribute('d')
  t.locator('article').screenshot(path='/tmp/duo%d.png'%i)
 seek(float(t.locator('#seek').get_attribute('max'))-.65)
 t.locator('article').screenshot(path='/tmp/sad.png')
 t.uncheck('#acting')
 seek(.65)
 assert not t.locator('article .actingHead:visible .brows').first.get_attribute('d')
 assert not errors,errors
 print('All pairs passed')

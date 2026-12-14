from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-crash-reporter'])
 t=b.new_page()
 t.on('pageerror',lambda e:print(e))
 t.goto('http://localhost:3000')
 t.locator('article').screenshot(path='preview.png')
 for name in ['engine','Bengine']:t.select_option('#'+name,'classic')
 t.fill('#scriptText','A: Hello there, how are you?\nB: This is a recording.')
 for i in range(2):
  if i:
   t.set_input_files('#bg','preview.png')
   t.set_input_files('#Bfile','preview.png')
   t.wait_for_selector('#Bcustom')
  t.click('#record')
  t.wait_for_timeout(1200)
  print(t.inner_text('#notice'))
  if i:t.click('#record')
  t.wait_for_selector('#saveMovie',timeout=8000)
  with t.expect_download() as d:t.click('#saveMovie')
  d.value.save_as('test%d.webm'%i)

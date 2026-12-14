from playwright.sync_api import sync_playwright
import os
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-crash-reporter'])
 t=b.new_page()
 t.on('pageerror',lambda e:print(e))
 t.goto('http://localhost:'+os.getenv('PORT','3000'))
 t.set_default_timeout(7000)
 t.select_option('#engine','classic')
 t.fill('#scriptText','A: Hello, how are you today?\nB: I am doing very well today.')
 t.click('#play')
 for who in ['A','B']:
  t.wait_for_function("document.querySelector('#status').textContent.startsWith('"+who+"')")
  print(who,t.inner_text('#status'),t.locator('#mouth').bounding_box(),t.locator('#Bmouth').bounding_box())
 t.click('#play')
 t.locator('article').screenshot(path='sample.png')
 for id in ['bg','file','Bfile']:t.set_input_files('#'+id,'sample.png')
 t.wait_for_selector('#Bcustom')
 t.wait_for_selector('#custom')
 t.click('#clear')
 t.select_option('#mode','solo')
 assert not t.is_visible('#right')
 print('done')

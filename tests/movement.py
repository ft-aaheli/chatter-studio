from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-crash-reporter'])
 t=b.new_page()
 t.on('pageerror',lambda e:print(e))
 t.goto('http://localhost:3000')
 t.select_option('#avatar','pickle')
 t.set_default_timeout(5000)
 def yaw():return t.evaluate("document.querySelector('#pickle .blink').parentNode.transform.baseVal.getItem(0).matrix.e")
 def move(id,dx,dy):
  r=t.locator(id).bounding_box()
  x=r['x']+r['width']/2;y=r['y']+r['height']/2
  t.mouse.move(x,y);t.mouse.down();t.mouse.move(x+dx,y+dy,steps=6);t.mouse.up()
  print(id,r['x'],t.locator(id).bounding_box()['x'])
 t.select_option('#look','pair')
 t.wait_for_timeout(600)
 print(yaw())
 assert yaw()>185
 move('#left',330,60)
 t.wait_for_timeout(650)
 print(yaw())
 assert yaw()<155
 t.select_option('#look','front')
 t.wait_for_timeout(650)
 assert abs(yaw()-170)<1
 t.click('#home')
 t.locator('article').screenshot(path='preview.png')
 t.set_input_files('#file','preview.png')
 t.wait_for_selector('#custom')
 original=t.locator('#placed').get_attribute('transform')
 move('#left',60,30)
 assert original==t.locator('#placed').get_attribute('transform')
 print('passed')

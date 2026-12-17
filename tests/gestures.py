from playwright.sync_api import sync_playwright
from PIL import Image
import io
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page()
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.goto('http://127.0.0.1:3000')
 for key in ['engine','Bengine']:t.select_option('#'+key,'classic')
 sheet=Image.new('RGB',(720,1000))
 hands=[]
 for i,mood in enumerate(['happy','excited','surprised','curious','sad','angry','calm','neutral']):
  t.fill('#scriptText',f'A: [{mood}] I have something to tell you today.')
  t.click('#play')
  t.wait_for_function("!document.querySelector('#seek').disabled")
  t.click('#play')
  t.eval_on_selector('#seek',"(el)=>{el.value=.55;el.dispatchEvent(new Event('input'))}")
  t.wait_for_timeout(120)
  hands.append(t.locator('#pogo .arm circle').evaluate_all("els=>els.map(e=>Math.round(e.cy.baseVal.value))"))
  img=Image.open(io.BytesIO(t.locator('article').screenshot())).resize((360,248))
  sheet.paste(img,(i%2*360,i//2*250))
 sheet.save('/tmp/gestures.png')
 print(hands,errors)
 assert not errors and len(set(map(tuple,hands)))>=7

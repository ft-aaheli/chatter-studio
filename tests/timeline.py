from playwright.sync_api import sync_playwright
import os
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page()
 page.set_default_timeout(12000)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('pageerror',lambda e:print(e.stack,flush=True))
 spoken=[]
 page.on('request',lambda r:spoken.append(r.post_data_json['text']) if r.url.endswith('/speech') else None)
 page.goto(os.getenv('STUDIO_URL','http://localhost:3000'))
 for id in ['engine','Bengine']:page.select_option('#'+id,'classic')
 page.fill('#scriptText','A: [walk] Hello my friend, let us walk.\nB: [stand] [curious] Can we discuss something?\nA: Of course we can.\nB: Let us go together again.')
 page.select_option('[aria-label="Movement line 4"]','walk')
 page.click('#play')
 page.wait_for_function("!document.querySelector('#seek').disabled")
 page.click('#play')
 assert len(spoken)==4 and all('[' not in x for x in spoken)
 assert page.locator('#motionStrip button').all_text_contents()==['Walk','Stand','Stand','Walk']
 def frame(n,offset):
  page.locator('#motionStrip button').nth(n).click()
  page.eval_on_selector('#seek',"(el,x)=>{el.value=Number(el.value)+x;el.dispatchEvent(new Event('input'))}",offset)
  page.wait_for_timeout(220)
  return page.evaluate("""()=>[document.querySelector('article canvas').toDataURL().slice(-1800),...['#pogo','#Briff'].map(s=>document.querySelector(s+' .boot').getAttribute('transform'))]""")
 assert frame(0,.32)!=frame(0,.79)
 def tail_side():
  return page.locator('#Briff .tail').evaluate('el=>Math.sign(el.getScreenCTM().a)')
 assert tail_side()==1
 rest=frame(1,.3)
 assert tail_side()==-1
 assert rest==frame(2,.55)
 assert '-0.88' in rest[2]
 assert frame(3,.28)!=frame(3,.75)
 assert tail_side()==1
 page.select_option('[aria-label="Movement line 4"]','stand')
 assert frame(3,.4)==rest and len(spoken)==4
 page.uncheck('#walk')
 page.wait_for_timeout(200)
 assert '-0.88' in frame(0,.35)[2]
 assert tail_side()==-1
 page.select_option('#avatar','riff')
 page.wait_for_timeout(200)
 assert page.locator('#riff .tail').evaluate('el=>el.getScreenCTM().a>0')
 page.select_option('#look','front')
 page.wait_for_timeout(200)
 assert tail_side()==1
 assert not errors,errors
 print('Walk, hold, resume, seek, face and edit passed')

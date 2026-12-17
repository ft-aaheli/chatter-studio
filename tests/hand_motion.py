from playwright.sync_api import sync_playwright
from pathlib import Path
from math import hypot
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page()
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 src=Path('src/app.js').read_text()
 t.route('**/app.js',lambda r:r.fulfill(content_type='text/javascript',body=src+'\nwindow.poseTest=gestureArm'))
 t.goto('http://127.0.0.1:3000')
 for duo in range(6):
  t.select_option('#duo',str(duo))
  t.wait_for_timeout(100)
  result=t.evaluate("""()=>{
   let worst=0,angle=0
   for(const rig of document.querySelectorAll('article svg')){
    if(!rig.getBoundingClientRect().width||!rig.querySelector('.stride'))continue
    for(const action of ['chin','mouth','head','clasp','wave','cheer','fold','talk']){
     for(const [i,arm] of rig.querySelectorAll('.arm').entries()){
      let prev
      for(let ms=0;ms<=1800;ms+=16){
       poseTest(arm,i,50*Math.sin(ms*.009),{action,elapsed:ms,duration:1700,side:i?1:-1,speaking:true,power:.7,accent:.5})
       const m=arm.querySelector('.palm').transform.baseVal
       let a=m.getItem(1).angle
       const {e:x,f:y}=m.getItem(0).matrix
       if(prev){
        worst=Math.max(worst,Math.hypot(x-prev.x,y-prev.y))
        angle=Math.max(angle,Math.abs((a-prev.a+540)%360-180))
       }
       prev={x,y,a}
      }
     }
    }
   }
   return [worst,angle]
  }""")
  print(duo,result)
  assert 0<result[0]<14 and 0<result[1]<22
 assert not errors,errors

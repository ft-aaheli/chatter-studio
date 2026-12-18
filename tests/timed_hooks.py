from playwright.sync_api import sync_playwright
import os,tempfile,base64,subprocess,json
from pathlib import Path
with sync_playwright() as pw,tempfile.TemporaryDirectory() as tmp:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page();t.set_default_timeout(45000)
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.on('dialog',lambda d:d.accept())
 t.route('**/speech',lambda r:r.fulfill(json=dict(rate=22050,events=[dict(t=0,p='a')],nativeProsody=True,pcm=base64.b64encode(bytes(220500)).decode())))
 t.goto(os.environ.get('STUDIO_URL','http://127.0.0.1:3000'))
 if 'OLD' in os.environ:
  t.set_input_files('#projectFile',os.environ['OLD'])
  t.wait_for_function("document.querySelector('#projectStatus').textContent.startsWith('Opened')")
  assert t.input_value('#hookText') and t.input_value('#hookStart1')=='0'
  assert not t.input_value('#hookText2')
  for n,(txt,start) in enumerate([('430 flights on reward points?',0),('How did it work?',11),('What else did they get?',27),('What about interest?',41),('How many points does Riff have?',53)],1):
   t.check("#hookOn"+str(n))
   t.fill('#hookText'+(str(n) if n>1 else ''),txt)
   t.fill('#hookStart'+str(n),str(start))
  with t.expect_download() as dl:t.click('#downloadProject')
  dl.value.save_as(os.environ['NEW'])
  print('Legacy import and export passed',flush=True)
 t.fill('#projectName','Five hooks')
 t.fill('#scriptText','A: Check all five hooks.')
 t.uncheck('#subtitles')
 t.check('#showHook')
 for n in range(1,6):
  k=str(n) if n>1 else ''
  t.check("#hookOn"+str(n))
  t.fill('#hookText'+k,'Hook '+str(n))
  t.fill('#hookStart'+str(n),str(n-1))
  t.fill('#hookSeconds'+k,'0.7')
 t.click('#saveProject')
 t.wait_for_function("document.querySelector('#projectStatus').textContent.startsWith('Saved')")
 t.reload()
 t.wait_for_function("document.querySelector('#projectList').options.length>1")
 t.select_option('#projectList','Five hooks')
 t.click('#openProject')
 t.wait_for_function("document.querySelector('#projectStatus').textContent.startsWith('Opened')")
 t.click('#play')
 t.wait_for_function("!document.querySelector('#seek').disabled")
 t.click('#play')
 layer=t.locator('article canvas').last
 renders=set()
 for n in range(5):
  t.locator('.hookRow button').nth(n).click()
  t.wait_for_timeout(120)
  assert float(t.input_value('#seek'))==n and layer.is_visible()
  renders.add(layer.evaluate("c=>c.toDataURL()"))
  t.eval_on_selector('#seek',"(el,x)=>{el.value=x;el.dispatchEvent(new Event('input'))}",n+.8)
  layer.wait_for(state='hidden')
 assert len(renders)==5
 t.fill('#hookSeconds','2')
 assert 'ends when' in t.inner_text('#hookNote')
 t.fill('#hookSeconds','0.7')
 t.uncheck('#hookOn3')
 assert t.locator('.hookRow button').nth(2).is_disabled()
 t.check('#hookOn3')
 t.locator('#hookRows').screenshot(path=tmp+'/hooks.png')
 print('Timing, seeking, toggle, overlap and save passed',flush=True)
 t.click('#record');t.wait_for_selector('#saveMovie',timeout=180000)
 with t.expect_download() as dl:t.click('#saveMovie')
 out=os.getenv('MOVIE',tmp+'/record.webm')
 dl.value.save_as(out)
 raw=subprocess.check_output(['ffmpeg','-loglevel','error','-i',out,'-vf','fps=10,crop=iw:ih/4:0:0,scale=200:40','-pix_fmt','rgb24','-f','rawvideo','-'])
 for i in range(5):
  def count(frame):
   rgb=raw[frame*24000:(frame+1)*24000]
   return sum(r>215 and g>170 and b<150 for r,g,b in zip(rgb[::3],rgb[1::3],rgb[2::3]))
  assert count(10*i+3)>count(10*i+8)+30,(i,count(10*i+3),count(10*i+8))
 assert not errors,errors
 print('Video timing passed')

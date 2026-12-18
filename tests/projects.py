from playwright.sync_api import sync_playwright
import json,os,tempfile,base64
from pathlib import Path
with sync_playwright() as pw,tempfile.TemporaryDirectory() as tmp:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 errors=[]
 def page():
  t=b.new_page(accept_downloads=True)
  t.set_default_timeout(15000)
  t.on('pageerror',lambda e:errors.append(str(e)))
  t.on('dialog',lambda d:d.accept())
  t.goto(os.getenv('STUDIO_URL','http://127.0.0.1:3000'))
  t.wait_for_function("document.querySelector('#engine').value.startsWith('kokoro-')")
  return t
 def wait(t,msg):
  try:t.wait_for_function("msg=>document.querySelector('#projectStatus').textContent.startsWith(msg)",arg=msg)
  except:print(t.inner_text('#projectStatus'),errors);raise
 def export(t):
  with t.expect_download() as ev:t.click('#downloadProject')
  target=Path(tmp)/ev.value.suggested_filename
  ev.value.save_as(target)
  return target,json.loads(target.read_text())
 def upload(t,id,color):
  png=t.evaluate("""color=>{let c=document.createElement('canvas');c.width=150;c.height=120;let g=c.getContext('2d');g.fillStyle=color;g.fillRect(0,0,150,120);return c.toDataURL().split(',')[1]}""",color)
  t.set_input_files('#'+id,dict(name=id+'.png',mimeType='image/png',buffer=base64.b64decode(png)))
 t=page()
 t.fill('#projectName','The picnic')
 t.select_option('#mode','solo')
 t.fill('#scriptText','My solo script')
 t.select_option('#mode','duet')
 t.select_option('#format','1080x1920')
 t.select_option('#framing','pair')
 t.select_option('#scenery','4')
 t.select_option('#duo','2')
 t.select_option('#engine','kokoro-am_puck')
 t.select_option('#Bemotion','confused')
 t.fill('#scriptText','A: [walk] Hi!\nB: [stand] Where?')
 t.check('#subtitles');t.check('#showHook')
 t.fill('#hookText','Lost again?')
 t.eval_on_selector('#subY',"e=>{e.value=78;e.dispatchEvent(new Event('input',{bubbles:true}))}")
 t.click('#saveProject');wait(t,'Saved')
 t.reload();t.wait_for_function("document.querySelector('#projectList').options.length>1")
 t.select_option('#projectList','The picnic');t.click('#openProject');wait(t,'Opened')
 assert t.input_value('#avatar')=='bao' and t.input_value('#duo')=='2'
 assert t.input_value('#subY')=='78' and t.input_value('#hookText')=='Lost again?'
 t.fill('#projectName','Picnic two')
 for key,c in [('bg','lightblue'),('file','pink'),('Bfile','orange')]:upload(t,key,c)
 t.wait_for_function("document.querySelector('#Bavatar').value==='custom'&&document.querySelector('#avatar').value==='custom'&&document.querySelector('#scenery').value==='upload'")
 t.check('#editMouth')
 t.locator('#picture').click(position={'x':45,'y':55},force=True)
 t.locator('#right').press('ArrowLeft')
 t.click('#saveProject');wait(t,'Saved “Picnic two')
 assert t.locator('#projectList option').count()==3
 path,first=export(t)
 assert all(first['images']) and first['positions'][1]['manual']
 assert first['scripts']['solo']=='My solo script'
 print('Saved local projects and portable file',first['mouths'],flush=True)
 t.close()
 t=page()
 t.set_input_files('#projectFile',path);wait(t,'Opened')
 _,second=export(t)
 assert first==second,[key for key in first if first[key]!=second[key]]
 t.fill('#scriptText','A: [confused] Really?\nB: Yes!')
 t.set_input_files('#projectFile',dict(name='bad.chatter',mimeType='application/json',buffer=b'{}'));wait(t,'Project operation failed')
 assert t.input_value('#scriptText').endswith('Yes!')
 t.select_option('#mode','solo')
 assert t.input_value('#scriptText')=='My solo script'
 t.select_option('#mode','duet')
 assert t.input_value('#scriptText').endswith('Yes!')
 t.click('#saveProject');wait(t,'Saved')
 t.reload();t.wait_for_function("document.querySelector('#projectList').options.length>1")
 t.select_option('#projectList','Picnic two');t.click('#openProject');wait(t,'Opened')
 assert t.input_value('#scriptText').endswith('Yes!')
 assert not errors,errors
 print('Fresh browser import, edits, damaged file, re-save and reload passed')

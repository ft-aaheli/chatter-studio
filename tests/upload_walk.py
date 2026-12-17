from playwright.sync_api import sync_playwright
import base64,tempfile,os,subprocess
with sync_playwright() as pw,tempfile.TemporaryDirectory() as temp:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page()
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.goto('http://127.0.0.1:'+os.getenv('PORT','3000'))
 t.set_default_timeout(60000)
 for key in ['engine','Bengine']:t.select_option('#'+key,'classic')
 for key in ['emotion','Bemotion']:t.select_option('#'+key,'neutral')
 t.fill('#scriptText','A: Can you see the trees moving behind us?\nB: Yes, the park is beautiful today!')
 def upload(color):
  data=t.evaluate("""color=>{let a=document.createElement('canvas');a.width=1160;a.height=800;let c=a.getContext('2d');c.fillStyle=color;c.fillRect(0,0,1160,800);c.fillStyle='blue';c.fillRect(500,0,100,800);return a.toDataURL().split(',')[1]}""",color)
  t.set_input_files('#bg',dict(name='scene.png',mimeType='image/png',buffer=base64.b64decode(data)))
 def pixel(x):return t.evaluate("x=>Array.from(document.querySelector('article canvas').getContext('2d').getImageData(x,12,1,1).data)",x)
 upload('green')
 t.wait_for_function("document.querySelector('#scenery').value==='upload'")
 t.wait_for_timeout(100)
 assert pixel(4)[1]==128
 upload('red')
 t.wait_for_timeout(200)
 assert pixel(4)[0]==255
 t.click('#record')
 t.wait_for_selector('#saveMovie')
 with t.expect_download() as d:t.click('#saveMovie')
 path=temp+'/movie.webm'
 d.value.save_as(path)
 for sec,x in [(0,550),(1,213)]:
  rgb=subprocess.check_output(['ffmpeg','-loglevel','error','-i',path,'-ss',str(sec),'-vf',f'crop=2:2:{x}:792','-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','-'])
  assert rgb[2]>190 and rgb[0]<50,rgb
 t.uncheck('#walk')
 t.wait_for_selector('article canvas',state='hidden')
 t.check('#walk')
 t.select_option('#scenery','1')
 assert t.locator('#clear').is_hidden()
 assert not errors,errors
 print('Upload, replace, recorded motion, disable and switch passed')

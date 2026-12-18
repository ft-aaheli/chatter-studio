from playwright.sync_api import sync_playwright
import os,base64,tempfile,subprocess
with sync_playwright() as pw,tempfile.TemporaryDirectory() as tmp:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page()
 errors=[];seen=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 def speech(r):
  data=r.request.post_data_json
  seen.append((data['text'],data['mood']))
  r.fulfill(json=dict(rate=22050,events=[dict(t=0,p='a')],nativeProsody=True,pcm=base64.b64encode(bytes(22050)).decode()))
 t.route('**/speech',speech)
 t.goto(os.getenv('STUDIO_URL','http://127.0.0.1:3000'))
 for k in ['emotion','Bemotion']:
  assert set('confused nervous scared embarrassed disappointed proud playful sarcastic'.split())<=set(t.locator('#'+k+' option').evaluate_all('os=>os.map(o=>o.value)'))
 t.select_option('#Bemotion','serious')
 t.fill('#scriptText','A: [walk] [confused] Where?\n\nB: [oopsie] Right here.\nA: [stand] [invalid]\nB: [strange] [chin] [proud] You [nope] did it.\nA: [walk] [puzzled] Really?\nB: [playful] Yes!')
 t.check('#subtitles')
 t.click('#record')
 t.wait_for_selector('#saveMovie',timeout=180000)
 assert seen==[('Where?','confused'),('Right here.','serious'),('You did it.','proud'),('Really?','confused'),('Yes!','playful')],seen
 warnings=t.inner_text('#scriptWarnings')
 print(warnings,seen,flush=True)
 for w in ['Line 3','Line 4','Line 5','[oopsie]','[invalid]','[strange]','[nope]']:assert w in warnings
 assert t.locator('#motionStrip button').all_text_contents()==['Walk','Walk','Stand','Walk','Walk']
 with t.expect_download() as download:t.click('#saveMovie')
 movie=tmp+'/clip.webm'
 download.value.save_as(movie)
 streams=subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=codec_type',movie])
 assert b'audio' in streams and b'video' in streams and not errors,errors
 t.fill('#scriptText','A: Hello!')
 assert t.locator('#scriptWarnings').is_hidden()
 print('Export and warning reset passed')

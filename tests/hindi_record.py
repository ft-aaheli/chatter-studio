from playwright.sync_api import sync_playwright
import os,tempfile,subprocess
with sync_playwright() as pw,tempfile.TemporaryDirectory() as d:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page()
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.goto(os.getenv('STUDIO_URL','http://127.0.0.1:3000'))
 t.set_default_timeout(300000)
 for key,voice in [('engine','hm_omega'),('Bengine','hf_alpha')]:
  t.select_option('#'+key,'kokoro-'+voice)
 t.check('#subtitles')
 t.fill('#scriptText','A: [walk] [curious] अरे, इतनी जल्दी कहाँ जा रही हो?\nB: [stand] [happy] चाय पीने। तुम भी चलोगे?\nA: [excited] हाँ, बिल्कुल!\nB: [walk] [happy] तो चलो!')
 t.click('#record')
 t.wait_for_selector('#saveMovie')
 with t.expect_download() as download:t.click('#saveMovie')
 out=os.getenv('MOVIE',d+'/test.webm')
 download.value.save_as(out)
 streams=subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=codec_type',out])
 assert b'audio' in streams and b'video' in streams and not errors,errors
 print('recording passed')

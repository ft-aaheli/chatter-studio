import os, subprocess, json, tempfile
from playwright.sync_api import sync_playwright

with sync_playwright() as p, tempfile.TemporaryDirectory() as tmp:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    page=browser.new_page()
    errors=[]
    page.on('pageerror',lambda error: errors.append(str(error)))
    page.goto(os.getenv('STUDIO_URL','http://127.0.0.1:3000'))
    for key in ['engine','Bengine']:
        page.select_option('#'+key,'classic')
    page.fill('#scriptText','A: How are you?\nB: Great, let us walk!')
    layer=page.locator('article canvas').last
    assert layer.is_hidden()
    page.check('#showHook')
    page.fill('#hookText','Can you spot the trick?')
    page.select_option('#hookSeconds','2')
    layer.wait_for(state='visible')
    page.uncheck('#showHook')
    layer.wait_for(state='hidden')
    page.check('#subtitles')
    page.click('#play')
    layer.wait_for(state='visible')
    page.uncheck('#subtitles')
    layer.wait_for(state='hidden')
    page.check('#subtitles')
    page.check('#showHook')
    for size in ['1080x1920','1160x800']:
        page.select_option('#format',size)
        page.select_option('#scenery','3' if size=='1080x1920' else '1')
        page.click('#record')
        page.wait_for_selector('#record.live')
        page.wait_for_selector('#saveMovie',timeout=60000)
        with page.expect_download() as d:
            page.click('#saveMovie')
        file=os.path.join(os.getenv('VIDEO_DIR',tmp),size+'.webm')
        d.value.save_as(file)
        streams=json.loads(subprocess.check_output(['ffprobe','-v','error','-count_frames','-show_streams','-of','json',file]))['streams']
        video=next(s for s in streams if s['codec_type']=='video')
        assert str(video['width'])+'x'+str(video['height'])==size
        assert any(s['codec_type']=='audio' and int(s['nb_read_frames'])>0 for s in streams)
        print(size,video['nb_read_frames'],flush=True)
        assert video['avg_frame_rate']=='30/1'
        assert int(video['nb_read_frames'])>=60
        assert not errors,errors

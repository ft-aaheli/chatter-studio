from playwright.sync_api import sync_playwright
import os,base64
groups=dict(celebration='Hurray|yay|woohoo|yippee|bravo',amazement='Wow|whoa|gosh|goodness',surprised='oh',thinking='Hmm|um|uh|er|well',pain='Ouch|ow|agh',mistake='Oops|whoops',realization='aha|bingo',relief='Phew|whew',disgust='Yuck|ew',annoyance='ugh|humph',sad='Alas',sympathy='Aw|oh no|oh dear')
cases=[(word+', you knew.',m) for m,words in groups.items() for word in words.split('|')]
cases.extend([('Well done.','neutral'),('Owl.','neutral'),('Oh no!','sympathy')])
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page()
 errors=[];seen=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 def speech(r):
  data=r.request.post_data_json
  seen.append((data['text'],data['mood']))
  r.fulfill(json=dict(rate=22050,events=[dict(t=0,p='a')],nativeProsody=True,pcm=base64.b64encode(bytes(44100)).decode()))
 t.route('**/speech',speech)
 t.goto(os.getenv('STUDIO_URL','http://127.0.0.1:3000'))
 for k in ['emotion','Bemotion']:
  assert set(groups)<=set(t.locator('#'+k+' option').evaluate_all('os=>os.map(o=>o.value)'))
 script=['AB'[i%2]+': '+text for i,(text,_) in enumerate(cases)]
 for mood in groups:
  script.append('B: [stand] ['+mood+'] Wow, really?')
  cases.append(('Wow, really?',mood))
 t.fill('#scriptText','\n'.join(script))
 t.check('#subtitles')
 t.click('#play');t.wait_for_function("!document.querySelector('#seek').disabled",timeout=60000);t.click('#play')
 assert seen==cases,[(a,b) for a,b in zip(seen,cases) if a!=b]
 for f in [.6,9,14,21,27,32,39,44,50,55]:
  t.eval_on_selector('#seek',"(el,x)=>{el.value=x;el.dispatchEvent(new Event('input'))}",f)
  t.wait_for_timeout(100)
  t.locator('article').screenshot(path='/tmp/rx'+str(f)+'.png')
 assert not errors,errors
 print(len(seen),'cases passed')

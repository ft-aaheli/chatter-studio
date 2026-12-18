const $=id=>document.getElementById(id)
const hindiFont=new FontFace('StudioHindi','url(/hindi.woff2)',{weight:'700',unicodeRange:'U+0900-097F,U+A8E0-A8FF'})
document.fonts.add(hindiFont)
const fontReady=hindiFont.load().then(()=>{lastOverlay='';return true}).catch(()=>false)
const ctx=new AudioContext(), canvas=document.querySelector('canvas'),g=canvas.getContext('2d')
let buffer,events=[],source,start,pos=0,loading=false
const poses={Rest:[31,0],Closed:[28,0],Teeth:[32,7],Tongue:[29,14],Round:[15,24],Wide:[40,17],Open:[35,38],Hush:[21,13],Neutral:[28,19]}
function shape(p){
 if(!p)return 'Rest'
 if(/^[pbm]/.test(p))return 'Closed'
 if(/[fvszʋ]/.test(p))return 'Teeth'
 if(/[ʃʒʂʧʤɟc]/.test(p))return 'Hush'
 if(/[lθðntdʈɖɳɾɽ]/.test(p))return 'Tongue'
 if(/^[wuʊoɔɹ]/.test(p))return 'Round'
 if(/^[iɪeɛj]/.test(p))return 'Wide'
 return /[aɑæʌ]/.test(p)?'Open':'Neutral'
}
function stop(){
 if(source){source.onended=null;source.stop();source=null}
 $('play').textContent=buffer?'▶　Play':'▶　Generate & play'
}
function play(){
 if(pos>=buffer.duration-.001)pos=0
 source=ctx.createBufferSource()
 source.buffer=buffer;source.connect(ctx.destination);if(take)source.connect(take.sound)
 start=ctx.currentTime-pos
 source.onended=()=>{source=null;pos=buffer.duration;stop();finishTake()}
 source.start(0,pos)
 $('play').textContent='Ⅱ　Pause'
}
$('play').onclick=()=>runScene(false)
async function runScene(record){
 cancelPreview()
 $('record').disabled=true
 if(record){stop();pos=0}
 if(source){stop();$('record').disabled=false;return}
 for(const id of ['engine','Bengine','emotion','Bemotion','strength','Bstrength','mode','scriptText','rate'])$(id).disabled=true;if(!buffer)$('play').textContent='Generating speech…';loading=true;renderTrack();$('play').disabled=true
 try{
 await ctx.resume()
 await fontReady
 if(!buffer){
  const text=$('scriptText').value
  if(!text.trim())throw Error('Enter some text first.')
  const pcm=await renderDialogue(text)
  buffer=ctx.createBuffer(1,pcm.length,22050)
  renderTrack()
  buffer.copyToChannel(Float32Array.from(pcm,x=>x/32768),0)
  $('seek').max=buffer.duration;$('seek').disabled=false
  g.fillStyle='#876dea'
  for(let x=0;x<1800;x+=6){
   let peak=1
   for(let i=Math.floor(x*pcm.length/1800);i<(x+6)*pcm.length/1800;i++)peak=Math.max(peak,Math.abs(pcm[i])/600)
   g.fillRect(x,45-peak,4,peak*2)
  }
 }
 if(record){
  lock(true)
  if(await beginTake())return
 }
 play()
 }catch(e){finishTake();stop();$('notice').textContent=e.message;$('status').textContent=e.message}
 finally{if(record&&!take)lock(false);for(const id of ['engine','Bengine','emotion','Bemotion','strength','Bstrength','mode','scriptText','rate'])$(id).disabled=false;loading=false;renderTrack();$('play').disabled=!!take;$('record').disabled=false;if(take)lock(true)}
}
$('seek').oninput=e=>{pos=+e.target.value;if(source){stop();play()}}
function reset(){
 turns=[];buffer=null;stop();pos=0;events=[];g.clearRect(0,0,1800,90)
 if(document.getElementById('moves'))renderTrack()
 $('seek').disabled=true;$('seek').value=0
 $('speed').value=$('rate').value+' wpm'
 $('status').textContent='Generate speech to inspect the mouth poses.'
}
$('rate').oninput=$('scriptText').oninput=reset
let turns=[]
reset()
function frame(now){
 if(!take?.offline)renderFrame(now)
 requestAnimationFrame(frame)
}
let viewerFocus=0
function focusAt(ms){
 let weight=0
 for(const line of turns){
  if(!line.cta)continue
  const d=Math.max(0,line.start-ms,ms-line.end)
  if(d>=160)continue
  const u=1-d/160
  weight=Math.max(weight,u*u*(3-2*u))
 }
 return weight
}
function renderFrame(now){
 const t=now/1000, m=+$('motion').checked
 if(source)pos=Math.min(buffer.duration,ctx.currentTime-start)
 $('leadValue').value=$('lead').value+' ms'
 const ms=pos*1000+Number($('lead').value)
 const active=turns.find(v=>v.start<=ms&&ms<v.end)?.who
 viewerFocus=focusAt(pos*1000)
 gait=measureGait()
 drawTrail()
 actors.forEach((draw,i)=>draw(t+i*1.2,m,active===i?ms:-1))
 drawTextLayer()
 if(take&&!take.offline&&!take.done){
  try{
   paint(take)
   note.textContent='Recording · '+pos.toFixed(1)+' / '+buffer.duration.toFixed(1)+' s'
  }catch(error){console.error(error);take.failed=true;stop();finishTake()}
 }
 if(buffer&&active===undefined)$('status').textContent='Rest'
 $('seek').value=pos
 $('clock').value=pos.toFixed(2)+' / '+(buffer?.duration||0).toFixed(2)+' s'
}
requestAnimationFrame(frame)


function duplicate(from,to){
 const copy=$(from).innerHTML.replaceAll('id="','id="B').replaceAll('url(#cut)','url(#Bcut)')
 $(to).innerHTML=copy
}
// Share the walking skeleton, with separate heads, expressions and costumes.
const duos=[['pogo','riff'],['miso','biscuit'],['bao','tango'],['kip','pip'],['mochi','hoot'],['byte','nova']]
function buildWalkers(){
 const ink='#28233c',cream='#fff4df'
 const circle=(x,y,r,color)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+color+'"/>'
 const oval=(x,y,w,h,color)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+w+'" ry="'+h+'" fill="'+color+'"/>'
 const path=(d,color)=>'<path d="'+d+'" fill="'+color+'"/>'
 const pair=shape=>shape+'<g transform="translate(340 0) scale(-1 1)">'+shape+'</g>'
 const paint=shape=>'<g stroke="none">'+shape+'</g>'
 const nose=oval(170,155,10,6,ink)
 const muzzle=paint(oval(170,174,50,29,cream))
 const ears=(skin,inside)=>pair(circle(103,83,36,skin)+circle(103,83,19,inside))
 const beak=path('M151 152Q170 140 189 152L170 164Z','#ff9e37')
 const star=path('M170 213L177 225L192 227L181 237L184 251L170 245L156 251L159 237L148 227L163 225Z',cream)
 const bow=path('M170 224L144 210Q134 227 144 244L170 232L196 244Q206 226 196 210Z','#ff7867')+circle(170,227,8,'#ffe258')
 const list=[
  ['Miso','kitten','#ffb573','#775ad9',pair(path('M79 132L77 41Q78 30 91 38L151 83Z','#ffb573')+paint(path('M88 93L89 54L126 84Z','#ff8188'))),
   paint(path('M144 74L154 101L164 74L174 107L185 74L196 99L201 77Z','#ce6847')),
   muzzle+pair(path('M119 166L85 160M118 176L89 183','none')),path('M161 154H179L170 162Z','#f68087'),star],
  ['Biscuit','spaniel','#ffdc9d','#ef6559',pair(oval(80,120,30,65,'#945647')),
   paint(oval(206,133,38,44,'#ba734b')),muzzle,oval(170,154,16,10,ink),bow],
  ['Bao','panda','#fff9ed','#24a28c',ears(ink,'#514761'),'',
   pair(paint(oval(134,134,29,34,'#39334b'))),nose, bow],
  ['Tango','tiger','#ff9b3b','#3972cb',ears('#ff9b3b',cream),
   paint(path('M142 76L152 104L161 75L171 110L182 75L191 101L199 76Z',ink)+pair(path('M79 133L110 142L79 150L105 161L85 170Z',ink))),
   muzzle, nose,star],
  ['Kip','tree frog','#87d96e','#057d85',pair(circle(120,91,40,'#87d96e')),
   paint(oval(170,175,78,32,'#d6f59d')),pair(paint(circle(163,155,3,'#447249'))),'',bow],
  ['Pip','duckling','#ffe169','#e8658c',path('M145 85Q110 22 170 62Q182 13 190 65Q226 39 201 85Z','#ffe169'),
   '',oval(170,172,46,22,'#ffa94a'),'',star],
  ['Mochi','koala','#a5b6cf','#9761d0',pair(circle(90,105,49,'#a5b6cf')+circle(90,105,32,'#ffc1b3')),
   '',muzzle,oval(170,147,15,18,ink),star],
  ['Hoot','owl','#b47953','#0e9cae',pair(path('M89 123L71 51L150 86Z','#b47953')),
   '',pair(circle(134,134,36,cream)),beak,bow],
  ['Byte','robot','#92dfed','#4264ae',path('M170 78V42','none')+circle(170,37,15,'#ff775f')+pair(oval(77,139,15,30,'#508cb1')),
   '<rect x="91" y="96" width="158" height="66" rx="28" fill="#303053"/>','', '',path('M172 212L151 236H168L164 255L190 225H174L181 212Z','#ffdd4a')],
  ['Nova','space sprite','#d6a4ff','#f46997',pair(path('M134 88Q134 50 102 43','none')+circle(102,43,16,'#ffda57')),
   paint(pair(circle(130,95,7,'#ffecae'))+circle(170,91,10,'#ffecae')),'','',star]
 ]
 for(const [name,kind,skin,shirt,crest,detail,face,snout,badge] of list){
  const id=name.toLowerCase(),svg=$('pogo').cloneNode(true)
  svg.id=id
  svg.setAttribute('aria-label',name+' the '+kind)
  svg.querySelector('[id]').id=id+'Lips'
  svg.querySelector('g').setAttribute('fill',skin)
  svg.querySelector('g > circle').remove()
  for(const el of svg.querySelectorAll('[fill="#15b9ad"]'))el.setAttribute('fill',shirt)
  const hat=svg.querySelector('.hat'),head=hat.nextElementSibling
  hat.innerHTML=crest
  if(id==='byte')head.setAttribute('rx',30)
  head.insertAdjacentHTML('afterend',detail)
  const features=svg.querySelector('.features')
  features.insertAdjacentHTML('afterbegin',face)
  const blink=features.querySelector('.blink')
  blink.nextElementSibling.remove()
  blink.insertAdjacentHTML('afterend',snout)
  const emblem=svg.querySelector('.bounce > path')
  emblem.outerHTML=badge
  $('left').append(svg)
  $('avatar').add(new Option(name+' the '+kind,id))
 }
}
buildWalkers()
duplicate('left','right')
duplicate('cast','second')
$('second').querySelector('h3').textContent='B　Character'
$('Bavatar').value='riff'
$('Bengine').value='warm'
// Delivery profiles: pace, pitch contour (semitones), gain, turn gap (ms).
const delivery={
 mysterious:[0.9, [-0.45, -1.15, -1.65, -0.55, 0.65], 0.88, 390],
 stunned:[0.88, [2.95, 1.9, 0.25, -1.25, 0.85], 1.04, 445],
 explaining:[0.97, [0.15, 0.95, 0.15, 0.7, -0.2, -1.15], 1, 255],
 dreaming:[0.89, [0.2, 1.6, 0.65, 1.95, 0.8, 0.15], 0.92, 395],
 laughing:[1.04, [1.3, 2.15, 0.65, 1.45, 0.3, -0.1], 1.04, 200],

 confused:[0.92, [0.35, -1, 0.85, -0.55, 1.65], 0.97, 360],
 nervous:[1.08, [0.35, 1.6, 0.15, 1.8, 0.3], 0.93, 305],
 scared:[1.07, [2.4, 0.65, 2.3, 1.2, 1.85], 0.98, 350],
 embarrassed:[0.96, [1.4, 0.15, 0.75, -0.8, -1.5], 0.87, 385],
 disappointed:[0.89, [0.3, -0.4, -1.45, -1.1, -2.4], 0.9, 420],
 proud:[0.97, [0.2, 1.1, 1.65, 0.7, -1.1], 1.05, 285],
 playful:[1.055, [0.6, 2.35, -0.15, 1.75, 0.55], 1.04, 180],
 sarcastic:[0.91, [0.15, 1.85, 0.6, -1.75, -1.35], 0.96, 350],

 celebration:[1.08,[1,3.3,1.4,2.4,0.2],1.08,180],
 amazement:[0.94,[0.4,3.2,2.1,0.2,1.2],1.04,330],
 thinking:[0.91,[-0.4,-1,0.4,-0.4,0.45],0.94,410],
 pain:[1.02,[3.4,1.4,-0.7,-1.3],1.05,335],
 mistake:[1.04,[2.5,0.25,-0.8,0.3,-1],0.97,290],
 realization:[1.01,[-0.4,2.8,1.3,0.7,-0.6],1.05,205],
 relief:[0.91,[1.55,0.3,-0.9,-0.45,-1.3],0.94,365],
 disgust:[0.95,[1.6,-1.4,-0.6,-1.9],0.97,315],
 annoyance:[1.02,[-1,0.6,-0.5,0.1,-2],1.04,210],
 sympathy:[0.9,[0.6,1,0.2,-0.2,-0.7],0.88,385],

 neutral:[1,[0,0,0,0],1,250],
 happy:[1.045,[.25,1.15,.85,.15],1.04,190],
 excited:[1.09,[.45,2.35,1.1,2.15,.7],1.12,145],
 curious:[.98,[0,.35,-.2,1.55],1,240],
 surprised:[1.02,[1.7,.7,.2,1.1],1.09,280],
 confident:[1.015,[.2,1,.15,.5,-1.5],1.07,205],
 serious:[.90,[-.4,-.8,-.65,-1.65],.98,390],
 skeptical:[.93,[.4,-1,.1,1.85,.35],.96,345],
 worried:[1.035,[.65,1.55,.4,1.4,-.15],.91,305],
 sad:[.88,[0,-.35,-.75,-1.25],.81,420],
 calm:[.94,[.1,-.1,-.22,-.55],.91,315],
 angry:[1.025,[-.6,1.25,.25,.5,-2.3],1.34,170]
}
const interjections=Object.entries({"celebration":"hurray|hooray|yay|woohoo|woo-hoo|yippee|bravo","amazement":"wow|whoa|gosh|goodness","thinking":"hmm|um|uh|er|well","pain":"ouch|ow|agh","mistake":"oops|whoops","realization":"aha|bingo","relief":"phew|whew","disgust":"yuck|ew","annoyance":"ugh|humph","sad":"alas","sympathy":"aw|aww|oh no|oh dear","surprised":"oh"}).flatMap(([mood,list])=>list.split('|').map(word=>[word,mood])).sort((a,b)=>b[0].length-a[0].length)
const aliases={mystery:'mysterious',explain:'explaining',dreamy:'dreaming',daydreaming:'dreaming',astonished:'stunned',excitement:'excited',anger:'angry',joy:'celebration',surprise:'surprised',hesitation:'thinking',discomfort:'pain',mistakes:'mistake',realisation:'realization',relieved:'relief',annoyed:'annoyance',sorrow:'sad',
 confusion:'confused',puzzled:'confused',bewildered:'confused',perplexed:'confused',unsure:'confused',
 fear:'scared',afraid:'scared',frightened:'scared',terrified:'scared',anxious:'nervous',nervousness:'nervous',
 embarrassment:'embarrassed',shy:'embarrassed',disappointment:'disappointed',pride:'proud',sarcasm:'sarcastic',
 teasing:'playful',amused:'playful',frustrated:'annoyance',disgusted:'disgust',amazed:'amazement',sympathetic:'sympathy',
 shocked:'surprised',joyful:'celebration',thoughtful:'thinking',curiosity:'curious',sceptical:'skeptical',
 sadness:'sad',happiness:'happy',upset:'sad',furious:'angry',joyous:'happy'}
const warningBox=document.createElement('div')
warningBox.id='scriptWarnings'
warningBox.setAttribute('role','status')
warningBox.style.cssText='white-space:pre-line;color:#804100;background:#fff3d7;padding:10px;border-radius:8px;margin:6px 0;font-size:13px;max-height:140px;overflow:auto'
warningBox.hidden=true
$('scriptText').after(warningBox)
function clearWarnings(){warningBox.textContent='';warningBox.hidden=true}
$('scriptText').addEventListener('input',clearWarnings)
function warnTag(line,message){
 warningBox.hidden=false
 warningBox.textContent+=(warningBox.textContent?'\n':'')+'Line '+line+' · '+message
}
function direction(text,prefix,line){
 let mood=$(prefix+'emotion').value,action
 let cta=mood==='cta'
 if(cta)mood='confident'
 text=text.replace(/\[([^\]\n]*)\]/g,(raw,value)=>{
  const key=value.trim().toLowerCase()
  if(/^(?:cta|call[ _-]*to[ _-]*action)$/.test(key))cta=true
  else if(['mouth','head','chin','fold','wave','cheer','clasp'].includes(key))action=key
  else if(Object.hasOwn(delivery,key)||key==='auto')mood=key
  else if(Object.hasOwn(aliases,key))mood=aliases[key]
  else warnTag(line,'Skipped unknown tag '+raw)
  return ' '
 }).replace(/[ \t]+/g,' ').replace(/ +([,.!?])/g,'$1').trim()
 if(!text){warnTag(line,'Skipped line without spoken words.');return null}
 if(cta&&mood==='auto')mood='confident'
 if(mood==='auto'){
  const opening=text.trim().toLowerCase().replace(/^[“"'‘]+/,'')
  const hit=interjections.find(([word])=>opening===word||opening.startsWith(word)&&/^[\s,.!?…:—-]/.test(opening.slice(word.length)))
  if(hit&&!(hit[0]==='well'&&/^well[ -]\w/.test(opening)))mood=hit[1]
  else if(/\b(i['’]m confused|i am confused|i don['’]t understand|what do you mean|that makes no sense)\b/i.test(text))mood='confused'
  else if(/\b(i['’]m nervous|i feel anxious|butterflies in my stomach)\b/i.test(text))mood='nervous'
  else if(/\b(i['’]m scared|i['’]m afraid|i['’]m terrified)\b/i.test(text))mood='scared'
  else if(/\b(how embarrassing|i['’]m embarrassed)\b/i.test(text))mood='embarrassed'
  else if(/\b(what a letdown|so disappointed|i['’]m disappointed)\b/i.test(text))mood='disappointed'
  else if(/\b(so proud|i['’]m proud)\b/i.test(text))mood='proud'
  else if(/\b(just kidding|only teasing)\b/i.test(text))mood='playful'
  else if(/\b(yeah right|oh great, just what i needed)\b/i.test(text))mood='sarcastic'
  else if(/\b(i guarantee|trust me|i['’]ve got this|absolutely certain)\b/i.test(text))mood='confident'
  else if(/\b(this is serious|listen carefully|i mean it|this is important)\b/i.test(text))mood='serious'
  else if(/\b(are you sure|i doubt it|sounds unlikely|you expect me to believe)\b/i.test(text))mood='skeptical'
  else if(/\b(i['’]m worried|i am worried|what if|i['’]m scared)\b/i.test(text))mood='worried'
  else if(/\b(sorry|lost|miss you|sad|lonely|unhappy)\b/i.test(text))mood='sad'
  else if(/\b(furious|angry|stop it|how dare you)\b/i.test(text))mood='angry'
  else if(/\b(oh no|wow|what the|no way)\b/i.test(text))mood='surprised'
  else if(/\b(hooray|finally|we did it)\b/i.test(text))mood='excited'
  else if(/\b(thank you|happy|glad|love it)\b/i.test(text))mood='happy'
  else
  mood=/[!?！？]{2,}/.test(text)?'surprised':/[?？]/.test(text)?'curious':
   /[!！]/.test(text)?'excited':/…|\.\.\./.test(text)?'calm':'neutral'
 }
 if(!Object.hasOwn(delivery,mood)){warnTag(line,'Using neutral delivery.');mood='neutral'}
 if(!text.trim()||text.length>450)throw Error('Check spoken text on line '+line+' (1–450 characters).')
 const [pace,curve,gain,gap]=delivery[mood]
 const strength=+$(prefix+'strength').value/100
 const scale=x=>1+strength*(x-1)
 const rate=Math.min(220,Math.max(100,Math.round(+$('rate').value*scale(pace))))
 return {text,mood,cta,action:action||(cta?'present':undefined),power:strength,rate,curve,gain:scale(gain),gap:250+strength*(gap-250),strength:mood==='neutral'?0:strength}
}
// Reset intonation at audible pauses. Estimate syllable accents from the
// envelope so a long reply can have more than one emphatic word.
function expressionFrames(raw,rate,mood,curve,gain,strength){
 const hop=Math.round(rate/100),count=Math.ceil(raw.length/hop)
 const energy=new Float32Array(count),pitch=new Float32Array(count),volume=new Float32Array(count)
 let peak=1
 for(let n=0;n<count;n++){
  let power=0
  for(let i=n*hop;i<Math.min(raw.length,(n+1)*hop);i++)power+=raw[i]**2
  energy[n]=Math.sqrt(power/hop)
  peak=Math.max(peak,energy[n])
 }
 const force=mood==='angry',bright=mood==='excited'
 const accents=new Float32Array(count)
 let prev=-20
 for(let n=1;n<count-1;n++){
  if(energy[n]<peak*.23||energy[n]<energy[n-1]||energy[n]<energy[n+1]||n-prev<17)continue
  prev=n
  for(let j=Math.max(0,n-10);j<Math.min(count,n+13);j++)
   accents[j]=Math.max(accents[j],Math.exp(-(((j-n)/6)**2))*Math.sqrt(energy[n]/peak))
 }
 let start=0,quiet=0
 function phrase(end){
  for(let n=start;n<end;n++){
   const x=(n-start)/Math.max(1,end-start-1),f=x*(curve.length-1)
   const i=Math.min(curve.length-2,Math.floor(f)),u=f-i
   const contour=curve[i]+(curve[i+1]-curve[i])*u*u*(3-2*u)
   const emphasis=accents[n]
   pitch[n]=strength*(contour+emphasis*(bright?1.25:force?.85:.28))
   volume[n]=1+(gain-1)*(.7+.3*Math.sin(Math.PI*x))+strength*emphasis*(force?.27:bright?.13:.025)
  }
  start=end
 }
 for(let n=0;n<count;n++){
  quiet=energy[n]<peak*.028?quiet+1:0
  if(quiet===12&&n-start>26)phrase(n-5)
 }
 phrase(count)
 return {pitch,volume,hop}
}
function express(clip,{strength,curve,gain,mood}){
 const raw=new Int16Array(Uint8Array.from(atob(clip.pcm),c=>c.charCodeAt(0)).buffer)
 if(!strength||!raw.length)return raw
 const events=clip.events,ms=1000/clip.rate
 const {pitch,volume,hop}=expressionFrames(raw,clip.rate,mood,curve,gain,strength)
 const out=new Int16Array(Math.ceil(raw.length*1.25))
 let at=0,j=0,k=0,low=0
 const presence=strength*(mood==='angry'?.44:mood==='excited'?.19:0)
 while(at<raw.length){
  while(k<events.length&&events[k].t<=at*ms)events[k++].t=j*ms
  const f=at/hop,i=Math.floor(f),next=Math.min(i+1,pitch.length-1),u=f-i
  const a=Math.floor(at),v=raw[a]+((raw[a+1]??raw[a])-raw[a])*(at-a)
  low+=.32*(v-low)
  const sample=(v+presence*(v-low))*(volume[i]+u*(volume[next]-volume[i]))
  const mag=Math.abs(sample)
  out[j++]=Math.round(mag<23000?sample:Math.sign(sample)*(23000+9400*Math.tanh((mag-23000)/9400)))
  at+=2**((pitch[i]+u*(pitch[next]-pitch[i]))/12)
 }
 while(k<events.length)events[k++].t=j*ms
 return out.subarray(0,j)
}
async function speakLine(style,engine,language,line){
 const response=await fetch('/speech',{method:'POST',body:JSON.stringify({text:style.text.replace(/₹\s*([\d,]+(?:\.\d+)?(?:\s+(?:lakh|crore)s?)?)/gi,'$1 rupees'),engine,language,mood:style.mood,strength:style.strength,rate:style.rate})})
 if(!response.ok)throw Error('Speech failed on line '+line)
 const clip=await response.json()
 return {samples:express(clip,clip.nativeProsody?{strength:0}:style),rate:clip.rate,events:clip.events,lead:0}
}
for(const prefix of ['','B']){
 const label=document.createElement('label')
 label.textContent='Voice emotion　'
 const menu=document.createElement('select')
 menu.id=prefix+'emotion'
 menu.add(new Option('Auto · words & punctuation','auto'))
 menu.add(new Option('CTA · face viewer','cta'))
 for(const name of Object.keys(delivery))menu.add(new Option(name[0].toUpperCase()+name.slice(1),name))
 label.append(menu)
 const amount=document.createElement('label')
 amount.innerHTML='<span>Intensity　<output>70%</output></span><input type="range" min="0" max="100" step="5" value="70">'
 const slider=amount.querySelector('input')
 slider.id=prefix+'strength'
 $(prefix+'listen').before(label,amount)
 menu.onchange=slider.oninput=()=>{
  amount.querySelector('output').textContent=slider.value+'%'
  cancelPreview()
  reset()
 }
}
const guidance=document.createElement('small')
guidance.textContent='Use A: [cta] [excited] What would you choose? Both characters face the viewer for this line. Try A: [walk] [happy] Ready? or B: [stand] [curious] Wait, where? Tags stay out of captions. Auto hears opening words like Hurray!, Hmm, Ouch!, Oops, Phew and Aw. Use [relief] to change delivery without speaking the tag. Try [mysterious], [stunned], [explaining], [dreaming] or [laughing] for smiling speech. Unknown tags are flagged and skipped. Try [confused], [nervous], [proud], [playful] or [surprised] [mouth]. Other gestures include [chin], [fold], [wave], [cheer] and [clasp].'
$('scriptText').after(guidance)

const actingLabel=document.createElement('label')
actingLabel.innerHTML='<input id="acting" type="checkbox" checked> Expressive gestures &amp; walking'
$('motion').closest('label').after(actingLabel)
// Pace change, foot lift, tilt, gaze height, eye opening, brow slope, arm reach, torso lean.
const reactionHands={mysterious:'chin',stunned:'mouth',explaining:'present',dreaming:'clasp',laughing:'talk',confused:'head',nervous:'clasp',scared:'mouth',embarrassed:'head',disappointed:'fold',proud:'present',playful:'wave',sarcastic:'fold',"celebration":"cheer","amazement":"mouth","thinking":"chin","pain":"head","mistake":"mouth","realization":"present","relief":"clasp","disgust":"mouth","annoyance":"fold","sympathy":"clasp"}
const basePose={mysterious:'skeptical',stunned:'surprised',explaining:'neutral',dreaming:'calm',laughing:'happy',confused:'skeptical',nervous:'worried',scared:'surprised',embarrassed:'worried',disappointed:'sad',proud:'confident',playful:'happy',sarcastic:'skeptical',"celebration":"excited","amazement":"surprised","thinking":"curious","pain":"sad","mistake":"worried","realization":"confident","relief":"calm","disgust":"skeptical","annoyance":"angry","sympathy":"worried"}
const storyPoses={
 mysterious:[-.15,-4,6,1,-.19,0,32,6],
 stunned:[-.22,-6,-9,-4,.25,0,95,-7],
 explaining:[-.03,1,2,0,.03,0,65,2],
 dreaming:[-.18,-5,-7,-7,-.08,0,20,-2],
 laughing:[.1,5,-5,-2,-.1,0,45,1]
}
const manner={
 neutral:[0,0,2,0,0,0,32,1],
 happy:[.07,7,4,-2,-.12,0,65,2],
 excited:[.2,12,4,-3,.12,0,92,3],
 surprised:[-.14,2,-6,-3,.21,0,105,-5],
 curious:[-.07,1,8,-2,.1,-2,73,3],
 confident:[.085,5,-3,-4,-.09,1,62,2],
 serious:[-.16,-7,0,1,-.16,3,24,4],
 skeptical:[-.09,-3,11,-1,-.18,-2,42,-4],
 worried:[-.13,-6,4,3,.14,-6,28,3],
 sad:[-.26,-14,5,6,-.25,-7,0,2],
 calm:[-.12,-8,2,1,-.08,0,20,0],
 angry:[.11,-5,2,1,-.29,9,60,5]
}
for(const leg of document.querySelectorAll('article .bounce > .hat')){
 if(!leg.closest('svg').querySelector('.stride'))continue
 const head=document.createElementNS(leg.namespaceURI,'g')
 head.classList.add('actingHead')
 const parent=leg.parentNode
 while(leg.nextSibling)head.append(leg.nextSibling)
 head.prepend(leg)
 parent.append(head)
 head.querySelector('.features').insertAdjacentHTML('beforeend','<path class="brows" stroke="#28233c" stroke-width="7" stroke-linecap="round" fill="none"/><path class="expression" stroke="#28233c" stroke-width="7" stroke-linecap="round" fill="none"/>')
 for(const arm of parent.querySelectorAll('.arm')){
  const sleeve=arm.querySelector('rect'),color=sleeve.getAttribute('fill')
  arm.innerHTML=`<path class="sleeve" stroke="#28233c" stroke-width="29" fill="none"/>
   <path class="sleeve" stroke="${color}" stroke-width="19" fill="none"/>
   <circle r="7" stroke="none" fill="${color}"/>
   <g class="palm"><path stroke-width="4.6"/><path stroke-width="2.8" fill="none"/></g>`
  parent.append(arm)
 }
}
// Integrate a smooth speed envelope so seeking and recording reproduce each footfall.
function walkClock(seconds){
 if(!$('acting').checked)return seconds
 let distance=seconds
 for(const line of turns){
  if(seconds*1000<=line.start)break
  const length=(line.end-line.start)/1000
  const u=Math.min(1,(seconds-line.start/1000)/length)
  distance+=line.power*(storyPoses[line.mood]||manner[basePose[line.mood]||line.mood])[0]*length*(u-Math.sin(2*Math.PI*u)/(2*Math.PI))
 }
 return distance
}
function performancePose(index){
 const now=pos*1000
 const line=turns.find(v=>v.start<=now&&now<v.end+115)
 if(!line||!buffer||!$('motion').checked||!$('acting').checked)return null
 const speaking=line.who===index,elapsed=now-line.start
 const duration=line.end-line.start
 const ease=v=>Math.sin(Math.PI/2*Math.max(0,Math.min(1,v)))**2
 const delay=speaking?0:Math.min(165,duration*.2)
 const amount=ease((elapsed-delay)/Math.min(170,duration*.3))*ease((line.end+115-now)/215)
 const mood=speaking?(basePose[line.mood]||line.mood):({mysterious:'curious',stunned:'worried',explaining:'curious',dreaming:'happy',laughing:'happy',confused:'curious',nervous:'worried',scared:'worried',embarrassed:'calm',disappointed:'sad',proud:'happy',playful:'happy',sarcastic:'curious',celebration:'happy',amazement:'curious',thinking:'curious',pain:'worried',mistake:'surprised',realization:'happy',relief:'happy',disgust:'skeptical',annoyance:'serious',sympathy:'calm',confident:'curious',serious:'serious',skeptical:'curious',worried:'worried',angry:'surprised',excited:'happy',curious:'curious',surprised:'curious',sad:'sad',happy:'happy'}[line.mood]||'calm')
 const [,lift,tilt,gaze,open,slope,,lean]=speaking&&storyPoses[line.mood]||manner[mood]
 const side=Math.sign(spots[1-index].x-spots[index].x)||1
 const pulse=(center,width)=>Math.exp(-(((elapsed-center)/width)**2))
 const accent=speaking?Math.max(0,...line.beats.map(t=>pulse(t,145))):pulse(duration*.72,145)
 const a=amount*Math.min(1,line.power*1.5)*(speaking?1:.72)
 const no=/\b(no|never|nope|don't|can't)\b/i.test(line.text)
 const yes=/\b(yes|exactly|absolutely|sure)\b/i.test(line.text)
 const shake=speaking&&no?7*Math.sin(elapsed*.019)*pulse(360,325):0
 const nod=speaking&&line.mood==='laughing'?4*Math.sin(elapsed*.021)*pulse(390,380):speaking&&line.mood==='explaining'?4*accent:(!speaking||yes)?8*accent:mood==='confident'?6*pulse(440,230):0
 return {mood,speaking,duration,power:line.power,action:speaking?(line.action||reactionHands[line.mood]):null,amount:a,accent,elapsed,curve:a*((speaking&&({laughing:15,dreaming:8,mysterious:3,sympathy:5,relief:8,disgust:-18,celebration:14,amazement:4}[line.mood]))||{confident:10,serious:-4,skeptical:-7,worried:-16,sad:-19,angry:-13,happy:9,excited:8}[mood]||0),
  lift:a*lift,tilt:a*(side*tilt*(.8+.2*accent)+shake),down:a*(gaze+nod),
  gaze:a*gaze,open:1+a*open,slope:slope*a,lean:side*a*lean,side,swing:1+a*lift/25}
}
function actFace(rig,p){
 const head=rig.querySelector('.actingHead')
 head.setAttribute('transform',p?'translate(0 '+p.down+') rotate('+p.tilt+' 170 197)':'')
 const brows=head.querySelector('.brows'),detail=head.querySelector('.expression')
 brows.setAttribute('d','')
 detail.setAttribute('d','')
 if(!p||p.amount<.04)return
 const {mood,amount:a}=p
 const shapes={
  confident:'M113 105Q131 96 151 106 M189 106Q209 96 227 105',
  serious:'M112 106L151 111 M189 111L228 106',
  skeptical:'M112 99Q133 76 153 97 M188 116L226 109',
  worried:'M112 114Q136 110 150 94 M190 94Q204 110 228 114',
  angry:'M112 106L151 123 M189 123L228 106',
  sad:'M112 117Q132 118 148 99 M192 99Q208 118 228 117',
  surprised:'M116 100Q134 78 152 100 M188 100Q206 78 224 100',
  curious:'M113 97Q132 83 152 99 M189 111L225 108',
  happy:'M118 106Q134 93 150 106 M190 106Q206 93 222 106',
  excited:'M114 101Q134 81 154 101 M186 101Q206 81 226 101',
  calm:'M118 107Q134 102 150 107 M190 107Q206 102 222 107',
  neutral:'M118 106Q134 99 150 106 M190 106Q206 99 222 106'
 }
 brows.setAttribute('d',shapes[mood])
 brows.setAttribute('transform','translate(0 108) scale(1 '+Math.min(1,a*1.65)+') translate(0 -108)')
 if(mood==='happy'&&viewerFocus<.5&&a>.55)detail.setAttribute('d','M116 138Q134 112 152 138 M188 138Q206 112 224 138')
}
// The sleeve bends at the elbow. Keep the hand above the torso and face artwork.
// Common control points let the fingers uncurl continuously during a reach.
const handContours=[
 [10,10, 15,7,16,-3,13,-9, 11,-13,7,-15,4,-14, 2,-16,-4,-16,-6,-13, -10,-13,-13,-9,-13,-5, -18,-5,-18,2,-14,6, -11,10,-7,12,0,12],
 [10,10, 15,5,15,-3,16,-14, 16,-22,9,-23,7,-12, 8,-32,-4,-32,-3,-13, -5,-27,-14,-25,-11,-11, -15,-4,-19,-14,-21,-6, -22,1,-12,13,0,12]
]
function palmPath(open){
 const n=handContours[0].map((v,i)=>v+(handContours[1][i]-v)*open)
 return 'M0 12 Q6 13 '+n.slice(0,2).join(' ')+' C'+n.slice(2).join(' ')+' Z'
}
function headTarget(arm,action,side){
 const head=arm.parentNode.querySelector('.actingHead')
 const pt=action==='head'?new DOMPoint(170+side*60,103):
  new DOMPoint(170+side*(action==='mouth'?24:9),action==='mouth'?186:204)
 function local(node,point){
  const list=node.transform.baseVal
  for(let j=list.numberOfItems-1;j>=0;j--)point=point.matrixTransform(list.getItem(j).matrix)
  return point
 }
 return local(head,action==='head'?pt:local(head.querySelector('.features'),pt))
}
function gestureArm(arm,i,dx,p){
 // Work in mirrored shoulder coordinates. Keep the elbow outside the ribs
 // as the wrist crosses the chest. Angles follow a fixed arc on each side.
 const side=i?1:-1
 const swing=Math.max(-1,Math.min(1,dx*side/52))
 const idleX=66-16*swing,idleY=258-6*swing*swing
 let x=idleX,y=idleY,ex=65-5*swing,ey=236,turn=164+24*swing,open=0
 if(p){
  const near=side===p.side,b=p.accent
  const action=p.speaking?(p.action||({confident:'present',serious:'fold',skeptical:'chin',worried:'clasp',surprised:'mouth',curious:'chin',angry:'fold',happy:'wave',excited:'cheer',sad:'clasp'}[p.mood]||'talk')):
   ({worried:'clasp',curious:'chin',sad:'clasp',surprised:'mouth'}[p.mood]||'listen')
  const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
  const t=p.elapsed-(p.speaking?0:160)
  const rise=ease(t/Math.min(390,p.duration*.42))
  const fall=ease((p.duration-p.elapsed)/Math.min(380,p.duration*.46))
  const wave=Math.sin((t-310)*.012)*ease((t-290)/150)*(1-ease((t-1010)/350))
  // Hand centre, elbow guide, wrist angle, finger extension.
  let target=null
  if(action==='present')target=near?[106+5*b,211-12*b,80,242,58+9*b,.94]:[60,239,90,235,-35,.08]
  if(action==='wave'&&near)target=[112+6*wave,166,96,218,8+20*wave,1]
  if(action==='cheer')target=[108+3*b,143-9*b,105,198,13,1]
  if(action==='fold')target=[-33,i?220:230,71,i?243:250,-86,0]
  if(action==='clasp')target=[14,235+2*b,66,254,-66,.12]
  if(action==='talk'&&near)target=[92+9*b,235-15*b,78,242,68+8*b,.65]
  if(near&&['mouth','head','chin'].includes(action)){
   const goal=headTarget(arm,action,side)
   const head=action==='head',chin=action==='chin'
   const release=action==='mouth'?ease((t-560)/430):0
   target=[side*(goal.x-170)+36*release,goal.y+26*release,
    head?101:74,head?162:240,head?-40:chin?-39:-61+28*release,chin?0:.73]
  }
  if(target){
   const [hx,hy,gx,gy,angle,spread]=target
   const weight=rise*fall*ease(p.power/.56)
   const arc=4*weight*(1-weight)
   const inward=angle<0
   x+=(hx-x)*weight+(hy<160?23:inward? -8:12)*arc
   y+=(hy-y)*weight-6*arc
   ex+=(gx-ex)*weight+(hy<160?25:9)*arc
   ey+=(gy-ey)*weight+5*arc
   // Never switch rotation direction mid-gesture as the walk swings through zero.
   const start=inward?turn-360:turn
   turn=start+(angle-start)*weight
   open=spread*ease((weight-.08)/.87)
  }
 }
 const theta=turn*Math.PI/180
 const wx=x-9*Math.sin(theta),wy=y+9*Math.cos(theta)
 const X=v=>170+side*v
 // A rounded elbow and a continuous sleeve avoid gaps at deep bends.
 const sx=54,sy=213
 const mid=(v,z)=>v*.72+z*.28
 const d='M'+X(sx)+' '+sy+' L'+X(mid(ex,sx))+' '+mid(ey,sy)+' Q'+X(ex)+' '+ey+' '+X(mid(ex,wx))+' '+mid(ey,wy)+' L'+X(wx)+' '+wy
 for(const part of arm.querySelectorAll('.sleeve'))part.setAttribute('d',d)
 const wrist=arm.querySelector('circle')
 wrist.setAttribute('cx',X(wx))
 wrist.setAttribute('cy',wy)
 const palm=arm.querySelector('.palm')
 palm.setAttribute('transform','translate('+X(x)+' '+y+') rotate('+(side*turn)+') scale('+side+' 1)')
 palm.firstElementChild.setAttribute('d',palmPath(open))
 palm.lastElementChild.setAttribute('d','M-12 '+(-6+open*2)+' Q-6 -6 -5 0')
}
const artwork=[]
let pendingUploads=0
function actor(prefix){
 const $=id=>document.getElementById(id==='status'?id:prefix+id)
let x=300,y=200,iw=400,ih=400
function place(){
 $('placed').setAttribute('transform','translate('+x+' '+y+') scale('+iw*$('width').value/6200+')')
 $('patch').setAttribute('fill',$('cover').checked?$('color').value:'none')
}
for(const id of ['width','cover','color'])$(id).oninput=place
function switchAvatar(){
 const id=$('avatar').value
 for(const name of [...duos.flat(),'fox','pickle','blob','toast','custom'])$(name).style.display=name===id?'block':'none'
 $('options').hidden=id!=='custom'
 $(({pogo:'pogoLips',riff:'riffLips',fox:'foxLips',pickle:'pickleLips',blob:'blobLips',toast:'toastLips',custom:'overlay'})[id]||id+'Lips').append($('animated'))
}
$('avatar').onchange=switchAvatar
switchAvatar()
$('file').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 e.target.value=''
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12582912)return alert('Choose a PNG, JPEG or WebP up to 12 MB.')
 const img=new Image()
 img.src=URL.createObjectURL(file)
 pendingUploads++
 try{await img.decode()}catch{URL.revokeObjectURL(img.src);return alert('Could not read this image.')}finally{pendingUploads--}
 installArt(img)
 $('avatar').value="custom"
 switchAvatar();place();syncDuo();layout()
}
function installArt(img){
 const scale=Math.min(565/img.width,402/img.height)
 iw=img.width*scale;ih=img.height*scale
 const art=$('art')
 if(art.href.baseVal)URL.revokeObjectURL(art.href.baseVal)
 for(const [key,value] of Object.entries({x:300-iw/2,y:215-ih/2,width:iw,height:ih,href:img.src}))art.setAttribute(key,value)
 const reference=Math.abs(iw/ih-254/288)<.005
 x=300+(reference?110/254-.5:0)*iw
 y=215+(reference?61/288-.5:.1)*ih
 $('width').value=reference?13:14
 $('color').value='#ffd09e'
 $('avatar').querySelector('option[value=custom]').disabled=false
}
artwork.push({point:()=>({x,y}),restore(img,point){
 const width=$('width').value,color=$('color').value
 if(img)installArt(img)
 else{
  const art=$('art')
  if(art.href.baseVal)URL.revokeObjectURL(art.href.baseVal)
  art.removeAttribute('href')
  $('avatar').querySelector('option[value=custom]').disabled=true
  iw=ih=400
 }
 x=point.x;y=point.y
 $('width').value=width;$('color').value=color
 switchAvatar();place()
}})
function position(e){
 const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform($('picture').getScreenCTM().inverse())
 x=Math.min(300+iw/2,Math.max(300-iw/2,pt.x))
 y=Math.min(215+ih/2,Math.max(215-ih/2,pt.y))
 place()
}
$('custom').onpointerdown=e=>{if(!$('editMouth').checked)return;e.stopPropagation();$('custom').setPointerCapture(e.pointerId);position(e)}
$('custom').onpointermove=e=>{if($('custom').hasPointerCapture(e.pointerId))position(e)}
function animateAvatar(t,m,source,facing){
 const sway=m*1.35*Math.sin(t*1.35)
 const rig=$($('avatar').value)
 if(rig.querySelector('.bounce')){
  const beat=source?Math.abs(Math.sin(pos*6)):0
  const lean=sway*(source?2:1)
  rig.querySelector('.bounce').setAttribute('transform','translate(0 '+(-m*(beat*6+2*Math.sin(t*2)))+') rotate('+lean+' 170 260)')
  const p=rig.querySelector('.stride')?performancePose(index):null
  if(p&&viewerFocus){
   p.gaze*=1-viewerFocus
   p.tilt*=1-.75*viewerFocus
   p.open+=(1-p.open)*viewerFocus
  }

  rig.querySelector('.hat').setAttribute('transform',(rig.id.endsWith('pogo')?'translate(0 19) scale(1 .81) ':'')+'rotate('+(m*(beat*9+Math.sin(3*t)*4))+' 170 75)')
  rig.querySelector('.features').setAttribute('transform','translate('+(170+26*yaw)+' 0) scale('+(1-.17*yaw*yaw)+' 1) translate(-170 0)')
  if(rig.querySelector('.stride')){actFace(rig,p);stride(rig,index,p,facing)}
  rig.querySelector('.blink').setAttribute('transform','translate(0 134) scale(1 '+(Math.min(1,.08+Math.abs(t%3.8-2)*11)*(p?.mood==='happy'&&viewerFocus<.5&&p.amount>.55?0:p?.open??1))+') translate(0 -134)')
  for(const eyes of rig.querySelectorAll('.pupils'))eyes.setAttribute('transform','translate('+6*yaw+' '+(p?.gaze||0)+')')
 }
 $('picture').setAttribute('transform','rotate('+sway+' 300 390)')
}

function pose(ms,p){
 let i=events.findLastIndex(e=>e.t<=ms)
 const a=events[i]||{name:'Rest',t:-200},b=events[i+1]
 let [w,h]=poses[a.name],tongue=+(a.name==='Tongue')
 if(b){
  const mix=Math.max(0,1-(b.t-ms)/Math.min(85,(b.t-a.t)*.75))
  const f=mix*mix*(3-2*mix),[x,y]=poses[b.name]
  w+=(x-w)*f;h+=(y-h)*f;tongue+=(+(b.name==='Tongue')-tongue)*f
 }
 if(p?.mood==='surprised'){w=15;if(ms<0)h=25*p.amount;else if(h>5)h=Math.max(21,h)}
 const top=-h*.43+(p?.mood==='surprised'?0:5)+(p?.curve||0)*Math.max(.38,1-h/45)
 const path='M-'+w+' 0 Q0 '+2*top+' '+w+' 0 Q0 '+2*(top+h)+' -'+w+' 0Z'
 for(const id of ['mouth','mask'])$(id).setAttribute('d',path)
 $('teeth').setAttribute('y',top-4)
 $('tongue').setAttribute('cy',top+h+6-10*tongue)
 if(buffer&&ms>=0)$('status').textContent=(prefix?'B':'A')+' · Sound  /'+(a.p||'–')+'/    •    Mouth  '+a.name
}


const group=(parent,start)=>{
 const layer=document.createElementNS('http://www.w3.org/2000/svg','g')
 layer.append(...Array.from(parent.children).slice(start))
 parent.append(layer)
 return layer
}
const fox=group($('head'),5)
const index=prefix?1:0
let yaw=0,last=0,normalYaw=0
return (t,m,ms)=>{
 const direction=Math.sign(spots[1-index].x-spots[index].x)||(index?-1:1)
 const setting=document.getElementById('look').value
 const clock=buffer?pos:t
 const phase=(clock+(index?0:3.4))%8
 const standing=!walking()||(buffer?!gait?.moving:motionCue(document.getElementById('scriptText').value.trim().replace(/^[AB]\s*[:：]/i,''))==='stand')
 const glance=!standing&&setting==='auto'&&phase>5.3&&phase<7.1
 const goal=mode==='solo'||setting==='front'||glance?0:direction*(standing?1.18:1)
 normalYaw=t<last?goal:normalYaw+(goal-normalYaw)*(1-Math.exp(-9*Math.min(.1,t-last)))
 yaw=normalYaw*(1-viewerFocus)
 last=t
 const width=1-.17*yaw*yaw
 fox.setAttribute('transform','translate('+(300+59*yaw)+' 0) scale('+width+' 1) translate(-300 0)')
 $('head').children[4].setAttribute('d','M147 262Q209 193 '+(300+54*yaw)+' 249Q391 193 453 262Q408 331 300 339Q192 331 147 262')
 $('custom').style.transform='perspective(650px) rotateY('+(yaw*25)+'deg)'

 const source=ms>=0
 pose(ms,$($('avatar').value).querySelector('.stride')?performancePose(index):null)
 $('eyes').setAttribute('transform','translate(0 203) scale(1 '+Math.min(1,.08+Math.abs(t%3.8-2)*11)+') translate(0 -203)')
 $('bodyRig').setAttribute('transform','translate(0 '+m*3*Math.sin(t*1.8)+') rotate('+m*1.5*Math.sin(t)+' 300 430)')
 $('head').setAttribute('transform','rotate('+m*(2*Math.sin(t*1.6)+(source?2.2*Math.sin(pos*6):0))+' 300 330)')
 animateAvatar(t,m,source,standing&&mode==='duet'&&setting!=='front'?direction:1)

}
}
const actors=[actor(''),actor('B')]
const scripts={duet:$('scriptText').value,solo:'Hello there! How are you today?'}
let mode='duet'
$('mode').onchange=()=>{
 scripts[mode]=$('scriptText').value
 mode=$('mode').value
 $('scriptText').value=scripts[mode]
 stage.classList.toggle('solo',mode==='solo')
 setFormat()
 $('right').hidden=$('second').hidden=mode==='solo'
 $('hint').textContent=mode==='solo'?'Script':'Dialogue · Start each line with A or B and a colon'
 reset()
}
$('engine').onchange=$('Bengine').onchange=reset
async function renderDialogue(text){
 clearWarnings()
 const lines=mode==='solo'?[text]:text.split(/\n/)
 const parts=[]
 let total=0
 events=[];turns=[]
 for(const [i,line] of lines.entries()){
  if(!line.trim()||(mode==='duet'&&/^\s*#{1,6}\s+/.test(line)))continue
  if(mode!=='solo'&&/^\s*(?:\[[^\]]*\]\s*)+$/.test(line)){
   warnTag(i+1,'Skipped direction without a speaker or dialogue: '+line.trim())
   continue
  }
  const match=mode==='solo'?['','A',line]:line.match(/^\s*([AB])\s*[:：]\s*(.+)/i)
  if(!match||!match[2].trim())throw Error('Check line '+(i+1)+' · Use A: or B: and up to 450 characters.')
  const who=Number(match[1].toUpperCase()==='B')
  const style=direction(cleanMotion(match[2]),who?'B':'',i+1)
  if(!style)continue
  const engine=$(who?'Bengine':'engine').value, language='en'
  $('play').textContent='Generating '+(i+1)+' of '+lines.length+'…'
  const data=await speakLine(style,engine,language,i+1)
  const raw=data.samples
  if(!raw.length)throw Error('No speech on line '+(i+1))
  const samples=new Int16Array(Math.round(raw.length*22050/data.rate))
  for(let j=0;j<samples.length;j++){
   const k=j*data.rate/22050,n=Math.floor(k)
   samples[j]=raw[n]+((raw[n+1]??raw[n])-raw[n])*(k-n)
  }
  const start=total/22.05,end=(total+samples.length)/22.05
  // Pick the strongest speech energy in each phrase for a hand beat.
  const beats=[]
  for(let j=0;j<samples.length;j+=26460){
   let best=0,peak=j
   for(let k=j;k<Math.min(samples.length,j+26460);k+=882){
    let energy=0
    for(let n=k;n<Math.min(k+882,samples.length);n+=4)energy+=samples[n]**2
    if(energy>best){best=energy;peak=k}
   }
   if(best&&(!beats.length||peak/22.05-beats.at(-1)>500))beats.push(peak/22.05)
  }
  turns.push({who,start,end,cta:style.cta,text:style.text.trim(),speechStart:start+data.lead,mood:style.mood,action:style.action,power:style.power,beats})
  events.push({t:start,p:'',name:'Rest'})
  for(const {p,t} of data.events)if(t<=end-start)events.push({p,t:start+t,name:shape(p.replace(/[ˈˌː]/g,''))})
  events.push({t:end,p:'',name:'Rest'})
  parts.push(samples)
  total+=samples.length+(i<lines.length-1?Math.round(style.gap*22.05):0)
 }
 if(!parts.length)throw Error("Add spoken words to at least one line.")
 const result=new Int16Array(Math.round(turns.at(-1).start*22.05)+parts.at(-1).length)
 parts.forEach((part,i)=>result.set(part,Math.round(turns[i].start*22.05)))
 return result
}
const stage=document.querySelector('article')
let background, uploadedScene, previousScene, uploadVersion=0
$('bg').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 e.target.value=''
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12582912)return alert('Choose a PNG, JPEG or WebP up to 12 MB.')
 const version=++uploadVersion
 const img=new Image()
 img.src=URL.createObjectURL(file)
 pendingUploads++
 try{await img.decode()}catch{URL.revokeObjectURL(img.src);return alert('Invalid image')}finally{pendingUploads--}
 if(version!==uploadVersion){URL.revokeObjectURL(img.src);return}
 setBackground(img)
}
function setBackground(img){
 if(background)URL.revokeObjectURL(background)
 if(!background){
  previousScene=scenery.value
  scenery.add(new Option('Uploaded image · follows walk','upload'))
 }
 scenery.value='upload'
 uploadedScene=img
 background=img.src
 stage.style.backgroundImage='url('+background+')'
 layout()
 $('clear').hidden=false
}
$('clear').onclick=()=>{
 stage.style.backgroundImage=''
 URL.revokeObjectURL(background)
 background=uploadedScene=null
 uploadVersion++
 if(scenery.value==='upload')scenery.value=previousScene
 scenery.querySelector('option[value="upload"]')?.remove()
 $('clear').hidden=true
 layout()
}

const nodes=[$('left'),$('right')]
const spots=[{x:.26,y:.51},{x:.74,y:.51}]
const single={x:.5,y:.5}
function splitView(){
 const choice=$('framing')?.value
 return mode==='duet'&&(choice==='split'||(choice==='auto'&&$('format').value==='1080x1920'))
}
const spot=i=>mode==='solo'?single:spots[i]
function layout(){
 if(!stage.clientWidth||!stage.clientHeight)return
 nodes.forEach((el,i)=>{
  if(mode==='solo'&&i)return
  const key=i?'Bsize':'size'
  const percent=+$(key).value
  const svg=el.querySelector('svg:not([style*="display: none"]):not([style*="display:none"])')
  const box=svg?.viewBox.baseVal
  const ratio=stage.clientWidth/stage.clientHeight
  const split=splitView()
  const walker=!!svg?.querySelector('.stride')
  const solo=mode==='solo'
  const base=solo||split?94:walker?61:50
  const limit=box?(walker?91:98)*stage.clientHeight*box.width/(stage.clientWidth*box.height)/(split?2:1):98
  const requested=base*percent/100
  el.style.width=Math.min(98,limit,requested)+'%'
  $(key+'Value').value=percent+'%'+(parseFloat(el.style.width)+.1<requested?' · fitted':'')
  const point=spot(i)
  const w=el.offsetWidth/(2*stage.clientWidth),h=el.offsetHeight/(2*stage.clientHeight)
  // Allow transparent SVG margins outside the frame, never the visible face.
  const edge=w*(walker ? .81 : 1)
  const top=split?i*.5:0,bottom=top+(split ? .5 : 1)
  if(!point.manual){
   point.x=solo||split ? .5 : i ? .75 : .25
   const floor=split ? .86 : ratio<1 ? .74 : .855
   point.y=walker && $('walk').checked && $('motion').checked ? top+floor*(bottom-top)-.86*h : (top+bottom)/2
  }
  point.x=Math.max(edge,Math.min(1-edge,point.x))
  point.y=Math.max(top+h,Math.min(bottom-h,point.y))
  el.style.left=point.x*100+'%'
  el.style.top=point.y*100+'%'
 })
}
nodes.forEach((el,i)=>{
 el.tabIndex=0
 el.setAttribute('aria-label','Character '+(i?'B':'A')+' · drag or move with arrow keys')
 let drag
 el.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary)return
  e.preventDefault()
  el.setPointerCapture(e.pointerId)
  el.style.zIndex=2;nodes[1-i].style.zIndex=1
  drag={x:e.clientX,y:e.clientY,...{startX:spot(i).x,startY:spot(i).y}}
 }
 el.onpointermove=e=>{
  if(!drag||!el.hasPointerCapture(e.pointerId))return
  spot(i).x=drag.startX+(e.clientX-drag.x)/stage.clientWidth
  spot(i).manual=true
  spot(i).y=drag.startY+(e.clientY-drag.y)/stage.clientHeight
  layout()
 }
 el.onlostpointercapture=()=>drag=null
 el.onkeydown=e=>{
  if(!e.key.startsWith('Arrow'))return
  e.preventDefault()
  spot(i).x+=.015*((e.key==='ArrowRight')-(e.key==='ArrowLeft'))
  spot(i).manual=true
  spot(i).y+=.015*((e.key==='ArrowDown')-(e.key==='ArrowUp'))
  layout()
 }
})
$('home').onclick=()=>{
 for(const point of [...spots,single])point.manual=false
 Object.assign(single,{x:.5,y:.5})
 spots.forEach((s,i)=>Object.assign(s,{x:i?.74:.26,y:.51}))
 layout()
}
$('size').oninput=$('Bsize').oninput=layout
const resize=new ResizeObserver(layout)
;[stage,...nodes].forEach(n=>resize.observe(n))
layout()

let take=null
const note=$('notice'),saveMovie=$('saveMovie')
function lock(value){
 for(const el of document.querySelectorAll('aside select,aside input,aside textarea,fieldset button,#play,#seek,#clear'))el.disabled=value
}
function imageFrom(url){
 return new Promise((resolve,reject)=>{
  const img=new Image()
  img.onload=()=>resolve(img);img.onerror=reject;img.src=url
 })
}
// Reuse each rig's geometry. Read moving parts on the same frame as the preview.
function compilePart(el,r){
 const tag=el.localName
 if(tag==='clipPath')return null
 const children=Array.from(el.children,e=>compilePart(e,r)).filter(Boolean)
 const style=getComputedStyle(el)
 const fill=style.fill,stroke=style.stroke,lineWidth=parseFloat(style.strokeWidth)
 const cap=style.strokeLinecap,join=style.strokeLinejoin
 const mask=el.hasAttribute('clip-path')?el.parentNode.querySelector('clipPath path'):null
 const num=k=>Number(el.getAttribute(k))
 let oldD,path
 return c=>{
  c.save()
  const list=el.transform.baseVal
  for(let i=0;i<list.numberOfItems;i++){
   const m=list.getItem(i).matrix
   c.transform(m.a,m.b,m.c,m.d,m.e,m.f)
  }
  if(mask)c.clip(new Path2D(mask.getAttribute('d')||''))
  if(tag==='image'){
   const img=r.images.get(el.href.baseVal)
   if(img)c.drawImage(img,num('x'),num('y'),num('width'),num('height'))
  }else if(tag==='path'){
   const d=el.getAttribute('d')||''
   if(d!==oldD){oldD=d;path=new Path2D(d)}
  }else if(tag==='rect'){
   path=new Path2D()
   path.roundRect(num('x'),num('y'),num('width'),num('height'),num('rx'))
  }else if(tag==='circle'||tag==='ellipse'){
   path=new Path2D()
   path.ellipse(num('cx'),num('cy'),num('r')||num('rx'),num('r')||num('ry'),0,0,Math.PI*2)
  }
  if(path){
   if(fill!=='none'){c.fillStyle=fill;c.fill(path)}
   if(stroke!=='none'){
    c.strokeStyle=stroke;c.lineWidth=lineWidth;c.lineCap=cap;c.lineJoin=join;c.stroke(path)
   }
  }
  for(const draw of children)draw(c)
  c.restore()
 }
}
function paint(r){
 const bg=r.bg,c=r.c,w=c.canvas.width,h=c.canvas.height
 if(!trail.hidden)c.drawImage(trail,0,0,w,h)
 else if(bg){
  c.fillStyle='white';c.fillRect(0,0,w,h)
  const k=Math.max(w/bg.width,h/bg.height)
  c.drawImage(bg,(w-bg.width*k)/2,(h-bg.height*k)/2,bg.width*k,bg.height*k)
 }else{c.fillStyle=r.gradient;c.fillRect(0,0,w,h)}
 const bounds=stage.getBoundingClientRect()
 for(const {svg,parts} of r.rigs.sort((a,b)=>a.node.style.zIndex-b.node.style.zIndex)){
  const box=svg.getBoundingClientRect(),view=svg.viewBox.baseVal
  c.save()
  c.translate((box.left-bounds.left-stage.clientLeft)*w/stage.clientWidth,(box.top-bounds.top-stage.clientTop)*h/stage.clientHeight)
  c.scale(box.width*w/stage.clientWidth/view.width,box.height*h/stage.clientHeight/view.height)
  c.beginPath();c.rect(0,0,view.width,view.height);c.clip()
  for(const draw of parts)draw(c)
  c.restore()
 }
 if(!overlayCanvas.hidden)c.drawImage(overlayCanvas,0,0,w,h)
}
function finishTake(){
 if(!take||take.done)return
 take.done=true
 $('record').disabled=true
 take.rec?.stop()
}
async function beginTake(){
 if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)throw Error('Use a recent Chrome or Edge browser to record.')
 note.textContent='Preparing video…'
 const surface=document.createElement('canvas')
 surface.width=trail.width;surface.height=trail.height
 const c=surface.getContext('2d'),gradient=c.createLinearGradient(0,0,(surface.width+surface.height)/2,(surface.width+surface.height)/2)
 gradient.addColorStop(0,'#c1f1e7');gradient.addColorStop(1,'#76cecc')
 const r={c,gradient,images:new Map(),bg:background?await imageFrom(background):null}
 for(const el of stage.querySelectorAll('image[href]')){
  const url=el.getAttribute('href')
  r.images.set(url,await imageFrom(url))
 }
 await new Promise(requestAnimationFrame)
 r.rigs=nodes.filter(n=>!n.hidden).map(node=>{
  const svg=Array.from(node.children).find(s=>s.style.display==='block')
  return {node,svg,parts:Array.from(svg.children,e=>compilePart(e,r)).filter(Boolean)}
 })
 paint(r)
 const video={codec:'vp8',width:surface.width,height:surface.height,framerate:30,bitrate:5000000,latencyMode:'realtime'}
 const audio={codec:'opus',sampleRate:48000,numberOfChannels:1,bitrate:96000}
 if(window.VideoEncoder&&window.AudioEncoder&&(await VideoEncoder.isConfigSupported(video)).supported&&(await AudioEncoder.isConfigSupported(audio)).supported){
  await exportFrames(r,video,audio)
  return true
 }
 const sound=ctx.createMediaStreamDestination()
 const stream=surface.captureStream(30)
 stream.addTrack(sound.stream.getAudioTracks()[0])
 const mimeType=['video/webm;codecs=vp8,opus','video/webm','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t))
 if(!mimeType)throw Error('Video recording is unavailable in this browser.')
 const rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:4000000})
 const chunks=[]
 rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
 rec.onerror=()=>{r.failed=true;stop();finishTake()}
 rec.onstop=()=>{
  stream.getTracks().forEach(track=>track.stop())
  take=null;lock(false)
  $('record').disabled=false
  $('record').classList.remove('live')
  $('record').textContent='●　Record scene'
  if(!chunks.length||r.failed){note.textContent='Recording failed. Try again in Chrome.';return}
  offerMovie(new Blob(chunks,{type:rec.mimeType}),mimeType.includes('mp4')?'mp4':'webm')
 }
 rec.start(1000)
 take=Object.assign(r,{rec,sound})
 saveMovie.hidden=true
 $('record').classList.add('live')
 $('record').textContent='■　Stop recording'

}
$('record').onclick=()=>{
 if(take){stop();finishTake()}
 else if(!loading){note.textContent='Preparing dialogue…';runScene(true)}
}
let previewSource,previewId=0
function cancelPreview(){
 previewId++
 if(previewSource){previewSource.stop();previewSource=null}
 for(const button of document.querySelectorAll('.listen'))button.textContent='▷ Preview voice'
}
for(const prefix of ['','B']){
 const button=$(prefix+'listen')
 $(prefix+'engine').addEventListener('change',cancelPreview)
 button.onclick=async()=>{
  if(loading||take)return
  const playing=button.textContent!=='▷ Preview voice'
  cancelPreview()
  if(playing)return
  if(source)stop()
  const token=previewId
  button.textContent='Preparing…'
  try{
   await ctx.resume()
   const engine=$(prefix+'engine').value, language='en'
   const text='Wait, you walked all that way? I thought you took the bus!'
   const style=direction(text,prefix,1)
   const clip=await speakLine(style,engine,language,1)
   if(token!==previewId)return
   const data=clip.samples
   const audio=ctx.createBuffer(1,data.length,clip.rate)
   audio.copyToChannel(Float32Array.from(data,x=>x/32768),0)
   previewSource=ctx.createBufferSource()
   previewSource.buffer=audio
   previewSource.connect(ctx.destination)
   previewSource.onended=()=>{if(token===previewId){previewSource=null;button.textContent='▷ Preview voice'}}
   previewSource.start()
   button.textContent='■ Stop preview'
  }catch(error){if(token===previewId){button.textContent='Preview failed · Retry';note.textContent=error.message}}
 }
}

const trail=document.createElement('canvas')
trail.width=1160;trail.height=800
trail.style.cssText='position:absolute;inset:0;width:100%;height:100%;margin:0;pointer-events:none'
stage.prepend(trail)
const walking=()=>$('walk').checked&&$('motion').checked
let worldWidth,parkSpeed
function setFormat(){
 const [w,h]=$('format').value.split('x').map(Number)
 trail.width=w;trail.height=h
 worldWidth=800*w/h*(splitView()?2:1)
 parkSpeed=337*Math.min(1,worldWidth/1160)
 stage.style.aspectRatio=w+' / '+h
 stage.style.maxWidth=84*w/h+'vh'
 stage.style.justifySelf='center'
 for(const point of [...spots,single])point.manual=false
 layout()
}
let gait=null
// Earlier Docker images can serve the original HTML alongside updated JS.
if(!$('format')){
 const label=document.createElement('label')
 label.textContent='Video size '
 const select=document.createElement('select')
 select.id='format'
 for(const [ratio,w,h] of [['Original',1160,800],['9:16',1080,1920],['1:1',1080,1080],['16:9',1920,1080],['4:5',1080,1350],['4:3',1440,1080]]){
  select.add(new Option(ratio+' · '+w+' × '+h,w+'x'+h))
 }
 label.append(select)
 document.querySelector('aside').prepend(label)
}
$('format').add(new Option('5:4 · 1350 × 1080','1350x1080'))
const framing=document.createElement('label')
framing.innerHTML='Framing <select id="framing"><option value="auto">Auto · mobile fit</option><option value="pair">Side by side</option><option value="split">Stacked · two panels</option></select>'
$('format').closest('label').after(framing)
$('framing').onchange=$('format').onchange=setFormat
setFormat()
document.querySelector('h1').textContent='Animation studio · Offline 4.4 · English'
// Movement cues carry forward until the next explicit change.
function motionCue(text){
 const prefix=text.match(/^(?:\s*\[[^\]]+\])*/)[0]
 return prefix.match(/\[(stand|walk)\]/i)?.[1].toLowerCase()||''
}
function cleanMotion(text){
 return text.replace(/^(?:\s*\[[^\]]+\])*/,tags=>tags.replace(/\[(walk|stand)\]/ig,'')).trim()
}
const track=document.createElement('div')
track.id='movementTrack'
track.style.cssText='display:block;padding:12px;background:#f5f4ff;border-radius:10px;margin:10px 0'
track.innerHTML='<strong>Movement timeline</strong><p style="margin:5px 0">Each cue continues until the next change. Use Walk &amp; talk and Body movement to enable walking.</p><div id="moves" style="max-height:200px;overflow:auto"></div>'
$('scriptText').after(track)
const strip=document.createElement('div')
strip.style.cssText='display:flex;gap:2px;margin:10px 0 4px;height:26px'
strip.id='motionStrip'
$('seek').before(strip)
function renderTrack(){
 const rows=$('moves')
 rows.replaceChildren()
 strip.replaceChildren()
 track.hidden=mode==='solo'
 const lines=$('scriptText').value.split('\n')
 let state='walk',index=0
 for(const [n,line] of lines.entries()){
  if(!line.trim()||mode==='solo')continue
  const match=line.match(/^(\s*[AB]\s*[:：]\s*)(.*)/i)
  if(!match)continue
  const cue=motionCue(match[2])
  state=cue||state
  if(!match[2].replace(/\[[^\]]*\]/g, "").trim())continue
  const turn=buffer?turns[index]:null
  if(turn)turn.move=state
  const row=document.createElement('div')
  row.style.cssText='display:flex;align-items:center;gap:6px;padding:4px 0'
  const label=document.createElement('span')
  label.style.cssText='flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap'
  label.textContent=(turn?(turn.start/1000).toFixed(1)+'s · ': (index+1)+' · ')+line.replace(/\[[^\]]+\]\s*/g,'')
  label.title=line
  const select=document.createElement('select')
  select.style.cssText='width:117px;margin:0'
  select.setAttribute('aria-label','Movement line '+(index+1))
  select.add(new Option('Continue',''))
  select.add(new Option('Walk','walk'))
  select.add(new Option('Stand','stand'))
  select.value=cue
  select.disabled=loading||!!take
  select.onchange=()=>{
   const updated=$('scriptText').value.split('\n')
   updated[n]=match[1]+(select.value?'['+select.value+'] ':'')+cleanMotion(match[2])
   if(updated.join('\n').length>4000){select.value=cue;return alert('Shorten the script to add this cue.')}
   $('scriptText').value=updated.join('\n')
   renderTrack()
  }
  row.append(label,select)
  rows.append(row)
  if(turn){
   const block=document.createElement('button')
   const end=turns[index+1]?.start??buffer.duration*1000
   block.style.cssText='flex:'+(end-turn.start)+' 1 0;min-width:0;overflow:hidden;padding:0;border:0;margin:0;font-size:11px;color:white;background:'+(state==='walk'?'#5945c5':'#126959')
   block.textContent=state==='walk'?'Walk':'Stand'
   block.title=label.textContent
   block.onclick=()=>{if(!loading&&!take){$('seek').value=turn.start/1000;$('seek').dispatchEvent(new Event('input'))}}
   strip.append(block)
  }
  index++
 }
 strip.hidden=!strip.children.length
 strip.style.display=strip.hidden?'none':'flex'
 if(buffer)buildRuns()
}
let runs=[]
function buildRuns(){
 runs=[]
 for(const line of turns){
  const moving=line.move!=='stand'
  if(runs.at(-1)?.moving===moving)continue
  const start=line.start/1000
  if(runs.length)runs.at(-1).end=start
  runs.push({start,end:buffer.duration,moving})
 }
 let distance=0
 for(const run of runs){
  run.offset=distance
  run.base=walkClock(run.start)
  run.length=walkClock(run.end)-run.base
  if(run.moving)distance+=run.length
 }
}
function motionAt(seconds){
 const run=runs.find(r=>seconds<r.end)||runs.at(-1)
 if(run){
  const elapsed=run.moving?Math.max(0,walkClock(seconds)-run.base):0
  return {moving:run.moving,duration:run.length,elapsed,distance:run.offset+elapsed}
 }
 return {moving:false,distance:0}
}
$('acting').addEventListener('change',()=>{if(buffer)buildRuns()})
$('mode').addEventListener('change',renderTrack)
renderTrack()

function measureGait(){
 if(!walking()||!buffer)return null
 const scales=nodes.map(node=>{
  if(node.hidden)return 0
  const svg=Array.from(node.children).find(s=>s.style.display==='block'&&s.querySelector('.stride'))
  return svg?svg.getBoundingClientRect().width/stage.clientWidth*worldWidth/340:0
 })
 const visible=scales.filter(Boolean)
 if(!visible.length)return null
 const {moving,duration,elapsed,distance}=motionAt(pos)
 if(!moving)return {scales,moving:false,scroll:parkSpeed*distance}
 const cadence=Math.max(2.08,parkSpeed/(112*Math.min(...visible)))
 const intervals=Math.max(1,Math.ceil(duration*cadence-.35))
 const period=duration/intervals
 const time=Math.min(intervals,elapsed/period)+.5
 const step=Math.floor(time)
 const first=step===0,last=step===intervals
 const fraction=first?(time-.5)*2:last?(time-step)*2:time-step
 const u=Math.max(0,Math.min(1,fraction))
 const partial=first||last
 const progress=u*u*(3-2*u)
 return {scales,moving,step,intervals,first,last,u,partial,progress,
  length:parkSpeed*period,scroll:parkSpeed*distance}
}
function stride(rig,index,p,facing){
 const g=gait
 const active=g?.moving&&g.scales[index]&&pos>0&&pos<buffer.duration
 const u=active?g.u:0
 const lift=Math.sin(Math.PI*u)**2
 const weight=!active?0:g.first?g.progress:g.last?1-g.progress:1
 const bob=-(6+(p?.lift||0)*.25)*lift*(active&&g.partial ? .55:1)
 const lean=(active?2.5*Math.cos(Math.PI*(g.step+u))*weight:0)+(p?.lean||0)
 if(active||p)rig.querySelector('.bounce').setAttribute('transform','translate(0 '+bob+') rotate('+lean+' 170 254)')
 // Mirror only the tail around the rig's centre. Keep its hip pivot and sway.
 const mirror=facing<0?'translate(206 0) scale(-.84 1) translate(-134 0) ':''
 rig.querySelector('.tail')?.setAttribute('transform',mirror+'rotate('+(-4*lean*facing)+' 134 257)')
 rig.querySelectorAll('.stride').forEach((leg,i)=>{
  const side=i?1:-1
  const swinging=active&&i===g.step%2
  const up=swinging?lift:0
  const hip=170+side*4
  let dx=0,spread=1
  if(active){
   const start=g.first?0:swinging?-.5:.5
   const travel=u*(g.partial ? .5:1)
   const advance=swinging?g.progress*(g.partial?1:2):0
   dx=(start+advance-travel)*g.length/g.scales[index]
   const finalSwing=g.intervals-((g.intervals-i)%2)
   const opening=g.step<i?1:g.step===i?1-g.progress:0
   const closing=g.step>finalSwing?1:g.step===finalSwing?g.progress:0
   spread=opening+closing
  }
  const x=hip+dx+side*16*spread,y=322+side*6-up*(30+(p?.lift||0))
  const knee=(hip+x)*.5+6+up*(23+(p?.lift||0)*.5)
  leg.querySelector('.leg').setAttribute('d','M'+hip+' '+(248+bob)+' L'+knee+' '+((y+248+bob)/2)+' L'+x+' '+y)
  leg.querySelector('.leg').setAttribute('stroke',i?'#28233c':'#544e70')
  leg.querySelector('.boot').setAttribute('transform','translate('+x+' '+y+') rotate('+(up*(26-48*u))+') scale('+(.88*facing)+' 1)')
  gestureArm(rig.querySelectorAll('.arm')[i],i,dx,p)

 })
}
const duoLabel=document.createElement('label')
const duo=document.createElement('select')
duo.id='duo'
duoLabel.append('Walking duo ',duo)
$('walk').closest('label').before(duoLabel)
$('walk').nextSibling.textContent=' Walk & talk'
for(const [i,ids] of duos.entries())duo.add(new Option(ids.map(id=>id[0].toUpperCase()+id.slice(1)).join(' & '),i))
duo.add(new Option('Custom pair','custom'))
function syncDuo(){
 const index=duos.findIndex(([a,b])=>a===$('avatar').value&&b===$('Bavatar').value)
 duo.value=index<0?'custom':String(index)
 duoLabel.hidden=$('mode').value==='solo'
}
duo.onchange=()=>{
 if(duo.value==='custom')return
 const chosen=duos[+duo.value]
 for(const [i,key] of ['avatar','Bavatar'].entries()){
  $(key).value=chosen[i]
  $(key).dispatchEvent(new Event('change'))
 }
 $('walk').checked=$('motion').checked=true
 layout()
}
for(const id of ['mode','avatar','Bavatar'])$(id).addEventListener('change',syncDuo)
syncDuo()
// A single transparent layer keeps preview and exported text identical.
const captionControls=document.createElement('fieldset')
captionControls.style.cssText='margin:16px 0;border:1px solid #dfdced;border-radius:14px;padding:12px 14px'
captionControls.innerHTML=`
 <legend style="font-weight:700;font-size:14px">On-screen text</legend>
 <label style="margin-top:0"><input id="subtitles" type="checkbox"> Spoken captions</label>
 <label><input id="showHook" type="checkbox"> Timed story hooks</label>
 <div id="hookSettings" hidden>
  <style>
   #hookSettings .hookRow{margin:9px 0;padding:10px;background:#f6f5fc;border-radius:10px}
   #hookSettings .hookRow label{margin:0;font-size:13px}
   #hookSettings .hookRow input:not([type=checkbox]){width:100%;min-width:0;padding:8px;border:1px solid #ccc8e1;border-radius:7px;font:14px system-ui}
   #hookSettings .hookRow input[type=text]{margin:7px 0}
   #hookSettings .hookTimes{display:grid;grid-template-columns:1fr 1fr;gap:8px}
   #hookSettings .hookRow button{background:transparent;color:#5036c4;width:auto;padding:2px;margin:0;font-size:12px}
   #hookSettings .hookRow button:disabled{cursor:default;color:#716989}
   #hookSettings .hookRow input:invalid{border-color:#b54617}
  </style>
  <small>Check a hook to expand it. Uncheck to hide it and keep its text. Times are in seconds from the start of the video.</small>
  <div id="hookRows"></div>
  <small id="hookNote" role="status" style="display:block;margin:8px 0"></small>
  <strong style="font-size:13px">Style for all hooks</strong>
 </div>`
$('scriptText').after(captionControls)
const hookSlots=Array.from({length:5},(_,i)=>{
 const n=i+1,k=i?n:''
 const row=document.createElement('div')
 row.className='hookRow'
 row.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center">
 <label><input type="checkbox" id="hookOn${n}" ${i===0?"checked":""} aria-controls="hookBody${n}"> Hook ${n}</label>
 <button type="button" disabled title="Generate speech first, then jump to this hook">Go to start</button></div>
 <div id="hookBody${n}"><input id="hookText${k}" type="text" aria-label="Hook ${n} text" maxlength="60" placeholder="${i?'Optional hook':'Opening question'}">
 <div class="hookTimes">
 <label>Start (s)<input id="hookStart${n}" type="number" min="0" step="0.1" value="${i*5}" required></label>
 <label>Duration (s)<input id="hookSeconds${k}" type="number" min="0.1" step="0.1" value="3" required></label>
 </div></div>`
 $('hookRows').append(row)
 const slot={n,on:$('hookOn'+n),text:$('hookText'+k),start:$('hookStart'+n),duration:$('hookSeconds'+k),jump:row.querySelector('button')}
 slot.jump.onclick=()=>{
  if(!buffer||take||loading||slot.jump.disabled)return
  stop()
  $('seek').value=slot.start.value
  $('seek').dispatchEvent(new Event('input'))
 }
 return slot
})
const hookDefaults=Object.fromEntries([...$('hookRows').querySelectorAll('input')].map(e=>[e.id,e.type==='checkbox'?e.checked:e.value]))
let hookSchedule=[],hookBuffer,hookBusy
function scheduleHooks(){
 hookBuffer=buffer;hookBusy=!!(loading||take)
 const notes=[]
 hookSchedule=[]
 for(const s of hookSlots){
  $('hookBody'+s.n).hidden=!s.on.checked
  s.jump.hidden=!s.on.checked
  s.on.setAttribute('aria-expanded',String(s.on.checked))
  s.jump.disabled=true
  const text=s.text.value.trim()
  if(!s.on.checked||!text)continue
  if(!s.start.validity.valid||!s.duration.validity.valid){
   notes.push('Hook '+s.n+' needs a valid start and duration. Use tenths of a second.')
   continue
  }
  const start=Math.round(s.start.valueAsNumber*10)*100
  const end=start+Math.round(s.duration.valueAsNumber*10)*100
  if(buffer&&start>=buffer.duration*1000){notes.push('Hook '+s.n+' starts after the video ends.');continue}
  s.jump.disabled=!buffer||hookBusy
  hookSchedule.push({start,end,text,n:s.n})
 }
 hookSchedule.sort((a,b)=>a.start-b.start||a.n-b.n)
 for(let i=1;i<hookSchedule.length;i++){
  const a=hookSchedule[i-1],b=hookSchedule[i]
  if(a.end>b.start){
   notes.push(a.start===b.start?'Hook '+b.n+' replaces hook '+a.n+' at the same time.':'Hook '+a.n+' ends when hook '+b.n+' starts.')
   a.end=b.start
  }
 }
 $('hookNote').textContent=notes.join(' ')||'Generate speech to use Go to start. A later hook replaces an earlier one.'
 $('hookNote').style.color=notes.length?'#944310':'#514c64'
}
$('hookRows').addEventListener('input',scheduleHooks)
$('hookRows').addEventListener('change',scheduleHooks)
$('showHook').onchange=()=>{$('hookSettings').hidden=!$('showHook').checked;scheduleHooks()}
scheduleHooks()
const textBoxes=new Map()
let styleRevision=0
function stylePanel(id,title,top){
 const panel=document.createElement('div')
 panel.style.cssText='padding:10px 12px;background:#f6f5fc;border-radius:12px'
 const sliders=[['X','Horizontal',0,100,50],['Y','Vertical',0,100,top?0:100],['Scale','Text size',55,180,100],['Alpha','Background opacity',0,100,top?100:92]]
 for(const [key,label,min,max,value] of sliders){
  const name=id+key
  panel.insertAdjacentHTML('beforeend','<label style="margin:3px 0">'+label+' <output id="'+name+'Out">'+value+'%</output><input aria-label="'+title+' '+label+'" type="range" id="'+name+'" min="'+min+'" max="'+max+'" value="'+value+'"></label>')
 }
 const colors=[['Ink',top?'Text':'Text A',top?'#241c38':'#ffffff'],...top?[]:[['InkB','Text B','#ffe2a5']],['Bg','Background',top?'#ffde72':'#1a1430']]
 const row=document.createElement('div')
 row.style.cssText='display:flex;gap:12px;flex-wrap:wrap'
 for(const [key,label,value] of colors){
  row.insertAdjacentHTML('beforeend','<label style="margin:0">'+label+'<input style="display:block;width:48px;height:32px;cursor:pointer" aria-label="'+title+' '+label+'" type="color" id="'+id+key+'" value="'+value+'"></label>')
 }
 panel.append(row)
 const reset=document.createElement('button')
 reset.type='button';reset.textContent='Reset '+title.toLowerCase()+' style'
 reset.style.cssText='margin-top:10px;background:white;color:#5544b5;font-size:13px'
 panel.append(reset)
 if(top)$('hookSettings').append(panel)
 else{
  $('subtitles').closest('label').after(panel)
  panel.hidden=true
  $('subtitles').onchange=()=>{panel.hidden=!$('subtitles').checked}
 }
 function refresh(){
  for(const [key] of sliders)$(id+key+'Out').value=$(id+key).value+'%'
  styleRevision++
 }
 panel.oninput=refresh
 reset.onclick=()=>{
  for(const input of panel.querySelectorAll('input'))input.value=input.defaultValue
  refresh()
 }
 return refresh
}
const refreshStyle={sub:stylePanel('sub','Caption',false),title:stylePanel('title','Hook',true)}
let movingText
function stagePoint(e){
 const b=stage.getBoundingClientRect()
 return [(e.clientX-b.left-stage.clientLeft)*trail.width/stage.clientWidth,(e.clientY-b.top-stage.clientTop)*trail.height/stage.clientHeight]
}
stage.addEventListener('pointerdown',e=>{
 if(take||loading||e.button!==0||!e.isPrimary)return
 const [x,y]=stagePoint(e)
 for(const [id,b] of [...textBoxes].reverse()){
  if(x<b.x||x>b.x+b.width||y<b.y||y>b.y+b.height)continue
  e.preventDefault();e.stopPropagation()
  stage.setPointerCapture(e.pointerId)
  movingText={id,dx:x-b.x,dy:y-b.y,pointer:e.pointerId}
  return
 }
},true)
stage.addEventListener('pointermove',e=>{
 if(!movingText||movingText.pointer!==e.pointerId||take||loading)return
 const {id,dx,dy}=movingText,b=textBoxes.get(id)
 if(!b)return
 const [x,y]=stagePoint(e)
 $(id+'X').value=100*(x-dx-b.mx)/b.freeX
 $(id+'Y').value=100*(y-dy-b.my)/b.freeY
 refreshStyle[id]()
})
stage.addEventListener('lostpointercapture',()=>{movingText=null})

const overlayCanvas=document.createElement('canvas')
overlayCanvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;margin:0;pointer-events:none;background:transparent;z-index:5'
overlayCanvas.hidden=true
stage.append(overlayCanvas)
stage.style.touchAction='auto'
const pen=overlayCanvas.getContext('2d')
let lastOverlay=''
function textLines(text,size,width){
 pen.font='800 '+size+'px StudioHindi,system-ui,sans-serif'
 const rows=[]
 let line=''
 for(const word of text.trim().split(/\s+/)){
  const next=line?line+' '+word:word
  if(line&&pen.measureText(next).width>width){rows.push(line);line=word}
  else line=next
 }
 if(line)rows.push(line)
 return rows
}
function drawTextLayer(){
 const w=trail.width,h=trail.height,unit=Math.min(w,h)
 const now=pos*1000
 const turn=$('subtitles').checked&&buffer&&turns.find(t=>t.speechStart<=now&&now<t.end&&t.text)
 if(hookBuffer!==buffer||hookBusy!==!!(loading||take))scheduleHooks()
 const hook=$('showHook').checked?(hookSchedule.find(h=>now>=h.start&&now<h.end)?.text||''):''
 const size=Math.round(unit*.057*$('subScale').value/100)
 let caption=''
 if(turn){
  // The speech API gives line boundaries. Estimate phrase times by text length.
  if(turn.wrapWidth!==w||turn.wrapSize!==size){
   turn.wrapWidth=w;turn.wrapSize=size
   turn.rows=textLines(turn.text,size,w*.86)
   turn.weight=turn.rows.reduce((n,row)=>n+row.length,0)
  }
  let offset=turn.weight*(now-turn.speechStart)/(turn.end-turn.speechStart)
  for(const row of turn.rows){
   caption=row
   offset-=row.length
   if(offset<0)break
  }
 }
 if(!buffer&&$('subtitles').checked&&!loading){
  const first=$('scriptText').value.trim().split('\n')[0].replace(/^[AB]\s*[:：]\s*/i,'')
  caption=textLines(first.replace(/^(?:\[[^\]]+\]\s*)+/,''),size,w*.86)[0]||''
 }
 const key=JSON.stringify([w,h,hook,caption,turn?.who,styleRevision])
 if(key===lastOverlay)return
 lastOverlay=key
 textBoxes.clear()
 stage.style.touchAction=caption||hook?'none':'auto'
 overlayCanvas.hidden=!(caption||hook)
 if(overlayCanvas.hidden)return
 if(overlayCanvas.width!==w||overlayCanvas.height!==h){
  overlayCanvas.width=w;overlayCanvas.height=h
 }else pen.clearRect(0,0,w,h)
 function card(rows,font,top){
  pen.font='800 '+font+'px StudioHindi,system-ui,sans-serif'
  pen.textAlign='center';pen.textBaseline='middle'
  const pad=unit*.024,line=font*1.36
  const width=Math.min(w*.86,Math.max(...rows.map(s=>pen.measureText(s).width)))+2*pad
  const height=line*rows.length+unit*.018
  const id=top?'title':'sub'
  const mx=w*.025,my=h*.035
  const freeX=w-width-2*mx,freeY=h-height-2*my
  const x=mx+freeX*$(id+'X').value/100,y=my+freeY*$(id+'Y').value/100
  textBoxes.set(id,{x,y,width,height,freeX,freeY,mx,my})
  pen.fillStyle=$(id+'Bg').value
  pen.globalAlpha=$(id+'Alpha').value/100
  pen.beginPath();pen.roundRect(x,y,width,height,unit*.021);pen.fill()
  pen.globalAlpha=1
  pen.fillStyle=$(id+(!top&&turn?.who?'InkB':'Ink')).value
  rows.forEach((row,i)=>pen.fillText(row,x+width/2,y+height/2+(i-(rows.length-1)/2)*line,w*.86))
 }
 if(hook){
  let font=Math.round(unit*.062*$('titleScale').value/100),rows=textLines(hook,font,w*.86)
  while(rows.length>3&&font>unit*.026)rows=textLines(hook,--font,w*.86)
  card(rows,font,true)
 }
 if(caption)card([caption],size,false)
}

const scenery=document.createElement('select')
scenery.id='scenery'
const sceneLabel=document.createElement('label')
sceneLabel.append('Walking background ',scenery)
$('bg').closest('.tools').before(sceneLabel)
const places=[
 ['Original park'],
 ['Sunset beach','ff9985 ffe6ac 56bcc6 ffd9a1 e7ac78'],
 ['Pine mountains','82ceea fff5d7 6aba91 e7c398 c39573'],
 ['City lights','30285e e783ac 505584 8786ac 63658b'],
 ['Cherry blossom lane','b6dcff fff2e7 9bcb9a f6dbcc e7b6ad'],
 ['Desert canyon','f38c68 ffda91 e8a166 fbd391 eca668'],
 ['Snow village','769ada fde8dc c0ddfa f2faff cddff5'],
 ['Meadow windmills','81d3fa fff5bd 99ca62 f9db94 dfb578'],
 ['Riverside promenade','85c6ee ffdcaf 51aac0 eac6ad c69885'],
 ['Moon walk','19193e 625d9e 7874a5 b6b3d3 9390b9'],
 ['Candy land','c0a4fa ffd8e8 82dbbf fff0cd efbbac']
]
places.forEach(([name],i)=>scenery.add(new Option(name,i)))
scenery.onchange=()=>{
 uploadVersion++
 if(background)$('clear').onclick()
 layout()
 drawTrail()
}
function drawScene(c,scroll,id){
 const [sky,haze,field,path,shade]=places[id][1].split(' ').map(v=>'#'+v)
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
 function oval(x,y,w,h,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill()
 }
 function poly(color,...p){
  c.fillStyle=color;c.beginPath()
  for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1])
  c.closePath();c.fill()
 }
 function repeat(step,speed,draw){
  for(let x=-scroll*speed%step-step;x<worldWidth+step;x+=step)draw(x)
 }
 const wash=c.createLinearGradient(0,0,0,510)
 wash.addColorStop(0,sky);wash.addColorStop(1,haze)
 rect(0,0,worldWidth,880,wash)
 const night=id===3||id===9
 oval(worldWidth*.79,185,78,78,night?'#fff6d9':'#ffedaa')
 if(night){
  repeat(360,.03,x=>{for(let j=0;j<16;j++)oval(x+j*23,30+j*83%288,2+j%2,2+j%2,'#fff6db')})
 }else repeat(490,.055,x=>{
  oval(x+95,175,83,21,'#ffffff99');oval(x+88,155,38,32,'#ffffff99')
 })
 const pine=(x,y,color)=>{
  rect(x-8,y-100,16,100,'#825567')
  for(let i=0;i<3;i++)poly(color,x-78+i*13,y-32-i*58,x,y-170-i*58,x+78-i*13,y-32-i*58)
 }
 if([2,6,9].includes(id))repeat(420,.11,x=>{
  poly(id===9?'#544d80':'#819dbe',x-285,520,x+30,205,x+360,520)
  if(id!==9)poly('#f3fcff',x-73,308,x+30,205,x+132,303,x+58,280,x+30,301,x-5,279)
 })
 if([4,7,10].includes(id))repeat(420,.12,x=>{
  oval(x,530,320,205,id===10?'#ee98c6':'#75bc98')
  oval(x+150,532,255,151,id===10?'#ffc3d9':'#b6dd88')
 })
 if(id===3||id===8)repeat(560,.13,x=>{
  for(let j=0;j<5;j++){
   const left=x+j*112,top=170+(j*87)%174
   rect(left,top,110,520-top,id===8?'#9196b2':j%2?'#423b72':'#55508a')
   for(let k=0;k<3;k++)for(let y=top+22;y<485;y+=46)
    rect(left+15+k*30,y,16,20,(y+k)%3?'#ffffff44':'#ffdf91')
  }
 })
 if(id===5)repeat(600,.12,x=>{
  poly('#c66c56',x-200,530,x-80,400,x-35,400,x,240,x+160,240,x+175,338,x+250,338,x+317,530)
  rect(x,240,163,22,'#ec9364')
 })
 rect(0,480,worldWidth,400,field)
 if(id===1||id===8){
  rect(0,395,worldWidth,173,field)
  repeat(242,.18,x=>{
   for(let n=0;n<6;n++)oval(x+n*77%230,413+n*26,30+n*2,3,'#ffffff94')
   if(id===1)oval(x,564,138,13,'#ffefce')
  })
 }
 repeat(430,.39,x=>{
  x+=85
  if(id===1){
   poly('#97614f',x-15,560,x+13,560,x+46,302,x+27,298)
   for(let i=-2;i<=2;i++){
    c.save();c.translate(x+36,305);c.rotate(i*.83)
    oval(0,-65,26,92,i%2?'#208e83':'#4cb384');c.restore()
   }
  }else if(id===2){
   pine(x+95,512,'#458e7b');pine(x,562,'#286c64')
  }else if(id===3||id===8){
   if(id===8){rect(x-215,495,430,12,'#42556f');rect(x+175,495,12,90,'#42556f')}
   rect(x-7,315,14,265,'#354064')
   oval(x,310,60,60,'#ffe29b35');oval(x,310,31,31,'#fff1ad')
   rect(x-29,339,58,10,'#354064')
  }else if(id===4){
   rect(x-14,333,28,222,'#855366')
   for(const [dx,dy,r] of [[0,0,117],[-84,2,83],[80,-9,88],[0,-75,95]])oval(x+dx,305+dy,r,r*.86,dy<-50?'#ffd2de':'#f894ba')
   for(let i=0;i<12;i++)oval(x+i*47%244-120,257+i*31%104,9,6,'#ffe0e7')
  }else if(id===5){
   for(const [dx,y,w,h] of [[-15,328,30,226],[-62,401,22,62],[40,379,22,84],[-62,445,124,23]]){
    rect(x+dx,y,w,h,'#398876');oval(x+dx+w/2,y,w/2,11,'#398876')
   }
  }else if(id===6){
   rect(x-90,409,181,130,'#a86660')
   poly('#fffaff',x-120,415,x,303,x+120,415)
   rect(x-52,445,50,53,'#ffdc8c');rect(x+28,439,40,100,'#684462')
   pine(x+145,554,'#46728a')
  }else if(id===7){
   poly('#fff2d6',x-70,520,x-37,310,x+37,310,x+70,520)
   poly('#c4534b',x-60,320,x,259,x+60,320)
   c.save();c.translate(x,331);c.rotate(.62)
   for(let j=0;j<4;j++){c.rotate(Math.PI/2);poly('#886765',0,0,0,-134,30,-134,11,-22)}
   oval(0,0,15,15,'#d5734b');c.restore()
  }else if(id===9){
   oval(x,531,94,21,'#56547c');oval(x,535,70,11,'#908bbd')
   oval(x+135,297,63,63,'#f59880');oval(x+135,297,99,13,'#ffd4a6')
  }else{
   rect(x-9,295,18,255,'#fff4d8')
   for(let j=5;j>0;j--)oval(x,310,j*20,j*20,j%2?'#fa668c':'#fff3ed')
  }
 })
 rect(0,585,worldWidth,171,path)
 rect(0,585,worldWidth,7,'#ffffff60')
 repeat(190,1,x=>{
  if([3,8].includes(id))rect(x,585,4,171,shade)
  else{oval(x,719,22,6,shade);oval(x+104,616,15,5,shade)}
  oval(x+50,782,10,5,id===4?'#ffb5cc':'#ffffffaa')
 })
}

// Alternate mirrored tiles so an arbitrary photo can loop without a hard cut.
// Use the same ground distance as the feet, including on seek and offline export.
function drawUpload(c,img,scroll){
 const scale=Math.max(worldWidth/img.naturalWidth,800/img.naturalHeight)
 const w=img.naturalWidth*scale,h=img.naturalHeight*scale
 const px=c.getTransform().a
 const distance=scroll+(w-worldWidth)/2
 const tile=Math.floor(distance/w)
 const left=Math.round((tile*w-distance)*px)/px
 const width=Math.ceil(w*px)/px
 c.fillStyle='white'
 c.fillRect(0,0,worldWidth,800)
 for(let i=0;i<2;i++){
  const flip=(tile+i)%2!==0
  c.save()
  c.translate(left+(i+Number(flip))*width,(800-h)/2)
  if(flip)c.scale(-1,1)
  c.drawImage(img,0,0,width,h)
  c.restore()
 }
}
function drawTrail(){
 trail.hidden=!walking()||!nodes.some(n=>!n.hidden&&Array.from(n.children).some(s=>s.style.display==='block'&&s.querySelector('.stride')))
 if(trail.hidden)return
 const scroll=gait?.scroll||0
 const c=trail.getContext('2d')
 const panels=splitView()?2:1
 const height=trail.height/panels
 for(let i=0;i<panels;i++){
  c.save()
  c.setTransform(height/800,0,0,height/800,0,i*height)
  c.beginPath();c.rect(0,0,worldWidth,800);c.clip()
  if(uploadedScene){drawUpload(c,uploadedScene,scroll);c.restore();continue}
  c.fillStyle='#a8d878';c.fillRect(0,0,worldWidth,800)
  if(worldWidth<800)c.translate(0,-80)
  if(+scenery.value)drawScene(c,scroll,+scenery.value)
  else drawPark(c,scroll)
  c.restore()
 }
}
function drawPark(c,scroll){
 const sky=c.createLinearGradient(0,0,0,600)
 sky.addColorStop(0,'#90d9ff');sky.addColorStop(1,'#fff8ca')
 c.fillStyle=sky;c.fillRect(0,0,worldWidth,800)
 function oval(x,y,w,h,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill()
 }
 oval(worldWidth*.81,worldWidth<800?175:127,68,68,'#ffdf74')
 for(let x=-300-scroll*25/parkSpeed%440;x<worldWidth+340;x+=440)oval(x,540,340,210,'#82ccb5')
 c.fillStyle='#a8d878';c.fillRect(0,510,worldWidth,290)
 for(let x=90-scroll*78/parkSpeed%390;x<worldWidth+200;x+=390){
  c.fillStyle='#906044';c.fillRect(x-12,330,24,218)
  oval(x,305,95,122,'#399d80');oval(x-31,262,70,86,'#60bc78')
  oval(x+28,324,12,12,'#ff9777');oval(x-25,273,12,12,'#ff9777')
 }
 c.fillStyle='#f8ce92';c.fillRect(0,585,worldWidth,171)
 for(let x=-scroll%192;x<worldWidth+192;x+=192){
  oval(x,695,32,6,'#eab47b');oval(x+95,622,22,4,'#ffedbb')
  oval(x+72,776,9,7,'#fffdf1');oval(x,562,7,6,'#fff6a2')
 }
}

for(const id of ['walk','motion','avatar','Bavatar','clear'])$(id).addEventListener(id==='clear'?'click':'change',layout)

function offerMovie(blob,ext){
  if(saveMovie.href)URL.revokeObjectURL(saveMovie.href)
  saveMovie.href=URL.createObjectURL(blob)
  saveMovie.download='Chatter-'+$('format').value+'-'+Date.now()+'.'+ext
  saveMovie.textContent='↓ Download '+ext.toUpperCase()+' · '+(blob.size/1e6).toFixed(2)+' MB'
  saveMovie.hidden=false
  note.textContent='Recording ready. Save it before recording again or leaving this page.'
}
// Use the audio timeline as the clock, irrespective of the encoder's speed.
async function exportFrames(r,video,audio){
 const fps=30, count=Math.ceil(buffer.duration*fps)
 const offline=new OfflineAudioContext(1,Math.ceil(buffer.duration*48000),48000)
 const track=offline.createBufferSource()
 track.buffer=buffer;track.connect(offline.destination);track.start()
 const pcm=(await offline.startRendering()).getChannelData(0)
 const target=new WebMMuxer.ArrayBufferTarget()
 const mux=new WebMMuxer.Muxer({target,video:{codec:'V_VP8',width:video.width,height:video.height,frameRate:fps},
  audio:{codec:'A_OPUS',sampleRate:48000,numberOfChannels:1},firstTimestampBehavior:'offset'})
 let failure
 const error=e=>{failure=e}
 const ve=new VideoEncoder({output:(chunk,meta)=>mux.addVideoChunk(chunk,meta),error})
 const ae=new AudioEncoder({output:(chunk,meta)=>mux.addAudioChunk(chunk,meta),error})
 take=r;r.offline=true
 saveMovie.hidden=true
 $('record').disabled=false
 $('record').classList.add('live')
 $('record').textContent='■　Stop export'
 const startTime=performance.now()
 try{
  ve.configure(video);ae.configure(audio)
  let sample=0
  for(let i=0;i<count&&!r.done;i++){
   if(failure)throw failure
   pos=i/fps
   renderFrame(startTime+pos*1000)
   paint(r)
   const frame=new VideoFrame(r.c.canvas,{timestamp:Math.round(pos*1e6),duration:Math.round(1e6/fps)})
   ve.encode(frame,{keyFrame:i%60===0});frame.close()
   const end=Math.min(pcm.length,(i+1)*1600)
   if(end>sample){
    const data=new AudioData({format:'f32',sampleRate:48000,numberOfChannels:1,numberOfFrames:end-sample,
     timestamp:Math.round(sample*1e6/48000),data:pcm.subarray(sample,end)})
    ae.encode(data);data.close();sample=end
   }
   note.textContent='Exporting with sound · '+Math.floor(100*(i+1)/count)+'%'
   if(i%3===0||ve.encodeQueueSize>4){
    do{await new Promise(resolve=>setTimeout(resolve,5))}while(!failure&&ve.encodeQueueSize>4)
   }
  }
  $('record').disabled=true
  await Promise.all([ve.flush(),ae.flush()])
  if(failure)throw failure
  mux.finalize()
  if(!r.done)pos=buffer.duration
  offerMovie(new Blob([target.buffer],{type:'video/webm'}),'webm')
 }finally{
  if(ve.state!=='closed')ve.close()
  if(ae.state!=='closed')ae.close()
  take=null
  $('record').classList.remove('live')
  $('record').textContent='●　Record scene'
 }
}

/* webm-muxer 5.1.4 · https://github.com/Vanilagy/webm-muxer
MIT License

Copyright (c) 2022 Vanilagy

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
"use strict";var WebMMuxer=(()=>{var t=Object.defineProperty,e=Object.getOwnPropertyDescriptor,i=Object.getOwnPropertyNames,s=Object.prototype.hasOwnProperty,a=(t,e,i)=>{if(!e.has(t))throw TypeError("Cannot "+i)},r=(t,e,i)=>(a(t,e,"read from private field"),i?i.call(t):e.get(t)),n=(t,e,i)=>{if(e.has(t))throw TypeError("Cannot add the same private member more than once");e instanceof WeakSet?e.add(t):e.set(t,i)},h=(t,e,i,s)=>(a(t,e,"write to private field"),s?s.call(t,i):e.set(t,i),i),o=(t,e,i)=>(a(t,e,"access private method"),i),d={};((e,i)=>{for(var s in i)t(e,s,{get:i[s],enumerable:!0})})(d,{ArrayBufferTarget:()=>I,FileSystemWritableFileStreamTarget:()=>x,Muxer:()=>We,StreamTarget:()=>B,SubtitleEncoder:()=>$e});var l,u,c,f,w,p,m,b,g,y,k,v,M,E,W,T,S,U=class{constructor(t){this.value=t}},C=class{constructor(t){this.value=t}},A=t=>t<256?1:t<65536?2:t<1<<24?3:t<2**32?4:t<2**40?5:6,L=(t,e,i)=>{let s=0;for(let a=e;a<i;a++){let e=7-(7&a);s<<=1,s|=(t[Math.floor(a/8)]&1<<e)>>e}return s},z=(Symbol("isTarget"),class{}),I=class extends z{constructor(){super(...arguments),this.buffer=null}},B=class extends z{constructor(t){if(super(),this.options=t,"object"!=typeof t)throw new TypeError("StreamTarget requires an options object to be passed to its constructor.");if(t.onData){if("function"!=typeof t.onData)throw new TypeError("options.onData, when provided, must be a function.");if(t.onData.length<2)throw new TypeError("options.onData, when provided, must be a function that takes in at least two arguments (data and position). Ignoring the position argument, which specifies the byte offset at which the data is to be written, can lead to broken outputs.")}if(t.onHeader&&"function"!=typeof t.onHeader)throw new TypeError("options.onHeader, when provided, must be a function.");if(t.onCluster&&"function"!=typeof t.onCluster)throw new TypeError("options.onCluster, when provided, must be a function.");if(void 0!==t.chunked&&"boolean"!=typeof t.chunked)throw new TypeError("options.chunked, when provided, must be a boolean.");if(void 0!==t.chunkSize&&(!Number.isInteger(t.chunkSize)||t.chunkSize<1024))throw new TypeError("options.chunkSize, when provided, must be an integer and not smaller than 1024.")}},x=class extends z{constructor(t,e){if(super(),this.stream=t,this.options=e,!(t instanceof FileSystemWritableFileStream))throw new TypeError("FileSystemWritableFileStreamTarget requires a FileSystemWritableFileStream instance.");if(void 0!==e&&"object"!=typeof e)throw new TypeError("FileSystemWritableFileStreamTarget's options, when provided, must be an object.");if(e&&void 0!==e.chunkSize&&(!Number.isInteger(e.chunkSize)||e.chunkSize<=0))throw new TypeError("options.chunkSize, when provided, must be a positive integer")}},N=class{constructor(){n(this,c),n(this,w),n(this,m),n(this,g),n(this,k),this.pos=0,n(this,l,new Uint8Array(8)),n(this,u,new DataView(r(this,l).buffer)),this.offsets=new WeakMap,this.dataOffsets=new WeakMap}seek(t){this.pos=t}writeEBMLVarInt(t,e=(t=>{if(t<127)return 1;if(t<16383)return 2;if(t<2097151)return 3;if(t<268435455)return 4;if(t<2**35-1)return 5;if(t<2**42-1)return 6;throw new Error("EBML VINT size not supported "+t)})(t)){let i=0;switch(e){case 1:r(this,u).setUint8(i++,128|t);break;case 2:r(this,u).setUint8(i++,64|t>>8),r(this,u).setUint8(i++,t);break;case 3:r(this,u).setUint8(i++,32|t>>16),r(this,u).setUint8(i++,t>>8),r(this,u).setUint8(i++,t);break;case 4:r(this,u).setUint8(i++,16|t>>24),r(this,u).setUint8(i++,t>>16),r(this,u).setUint8(i++,t>>8),r(this,u).setUint8(i++,t);break;case 5:r(this,u).setUint8(i++,8|t/2**32&7),r(this,u).setUint8(i++,t>>24),r(this,u).setUint8(i++,t>>16),r(this,u).setUint8(i++,t>>8),r(this,u).setUint8(i++,t);break;case 6:r(this,u).setUint8(i++,4|t/2**40&3),r(this,u).setUint8(i++,t/2**32|0),r(this,u).setUint8(i++,t>>24),r(this,u).setUint8(i++,t>>16),r(this,u).setUint8(i++,t>>8),r(this,u).setUint8(i++,t);break;default:throw new Error("Bad EBML VINT size "+e)}this.write(r(this,l).subarray(0,i))}writeEBML(t){if(null!==t)if(t instanceof Uint8Array)this.write(t);else if(Array.isArray(t))for(let e of t)this.writeEBML(e);else if(this.offsets.set(t,this.pos),o(this,g,y).call(this,t.id),Array.isArray(t.data)){let e=this.pos,i=-1===t.size?1:t.size??4;-1===t.size?o(this,c,f).call(this,255):this.seek(this.pos+i);let s=this.pos;if(this.dataOffsets.set(t,s),this.writeEBML(t.data),-1!==t.size){let t=this.pos-s,a=this.pos;this.seek(e),this.writeEBMLVarInt(t,i),this.seek(a)}}else if("number"==typeof t.data){let e=t.size??A(t.data);this.writeEBMLVarInt(e),o(this,g,y).call(this,t.data,e)}else"string"==typeof t.data?(this.writeEBMLVarInt(t.data.length),o(this,k,v).call(this,t.data)):t.data instanceof Uint8Array?(this.writeEBMLVarInt(t.data.byteLength,t.size),this.write(t.data)):t.data instanceof U?(this.writeEBMLVarInt(4),o(this,w,p).call(this,t.data.value)):t.data instanceof C&&(this.writeEBMLVarInt(8),o(this,m,b).call(this,t.data.value))}};l=new WeakMap,u=new WeakMap,c=new WeakSet,f=function(t){r(this,u).setUint8(0,t),this.write(r(this,l).subarray(0,1))},w=new WeakSet,p=function(t){r(this,u).setFloat32(0,t,!1),this.write(r(this,l).subarray(0,4))},m=new WeakSet,b=function(t){r(this,u).setFloat64(0,t,!1),this.write(r(this,l))},g=new WeakSet,y=function(t,e=A(t)){let i=0;switch(e){case 6:r(this,u).setUint8(i++,t/2**40|0);case 5:r(this,u).setUint8(i++,t/2**32|0);case 4:r(this,u).setUint8(i++,t>>24);case 3:r(this,u).setUint8(i++,t>>16);case 2:r(this,u).setUint8(i++,t>>8);case 1:r(this,u).setUint8(i++,t);break;default:throw new Error("Bad UINT size "+e)}this.write(r(this,l).subarray(0,i))},k=new WeakSet,v=function(t){this.write(new Uint8Array(t.split("").map(t=>t.charCodeAt(0))))};var V,j,F,R,$=class extends N{constructor(t){super(),n(this,T),n(this,M,void 0),n(this,E,new ArrayBuffer(65536)),n(this,W,new Uint8Array(r(this,E))),h(this,M,t)}write(t){o(this,T,S).call(this,this.pos+t.byteLength),r(this,W).set(t,this.pos),this.pos+=t.byteLength}finalize(){o(this,T,S).call(this,this.pos),r(this,M).buffer=r(this,E).slice(0,this.pos)}};M=new WeakMap,E=new WeakMap,W=new WeakMap,T=new WeakSet,S=function(t){let e=r(this,E).byteLength;for(;e<t;)e*=2;if(e===r(this,E).byteLength)return;let i=new ArrayBuffer(e),s=new Uint8Array(i);s.set(r(this,W),0),h(this,E,i),h(this,W,s)};var O=class extends N{constructor(t){super(),this.target=t,n(this,V,!1),n(this,j,void 0),n(this,F,void 0),n(this,R,void 0)}write(t){if(!r(this,V))return;let e=this.pos;if(e<r(this,F)){if(e+t.byteLength<=r(this,F))return;t=t.subarray(r(this,F)-e),e=0}let i=e+t.byteLength-r(this,F),s=r(this,j).byteLength;for(;s<i;)s*=2;if(s!==r(this,j).byteLength){let t=new Uint8Array(s);t.set(r(this,j),0),h(this,j,t)}r(this,j).set(t,e-r(this,F)),h(this,R,Math.max(r(this,R),e+t.byteLength))}startTrackingWrites(){h(this,V,!0),h(this,j,new Uint8Array(1024)),h(this,F,this.pos),h(this,R,this.pos)}getTrackedWrites(){if(!r(this,V))throw new Error("Can't get tracked writes since nothing was tracked.");let t={data:r(this,j).subarray(0,r(this,R)-r(this,F)),start:r(this,F),end:r(this,R)};return h(this,j,void 0),h(this,V,!1),t}};V=new WeakMap,j=new WeakMap,F=new WeakMap,R=new WeakMap;var D,H,P,q,_,G,J,K,Q,X,Y,Z,tt,et,it=class extends O{constructor(t,e){super(t),n(this,J),n(this,Q),n(this,Y),n(this,tt),n(this,D,[]),n(this,H,0),n(this,P,void 0),n(this,q,void 0),n(this,_,void 0),n(this,G,[]),h(this,P,e),h(this,q,t.options?.chunked??!1),h(this,_,t.options?.chunkSize??16777216)}write(t){super.write(t),r(this,D).push({data:t.slice(),start:this.pos}),this.pos+=t.byteLength}flush(){if(0===r(this,D).length)return;let t=[],e=[...r(this,D)].sort((t,e)=>t.start-e.start);t.push({start:e[0].start,size:e[0].data.byteLength});for(let i=1;i<e.length;i++){let s=t[t.length-1],a=e[i];a.start<=s.start+s.size?s.size=Math.max(s.size,a.start+a.data.byteLength-s.start):t.push({start:a.start,size:a.data.byteLength})}for(let e of t){e.data=new Uint8Array(e.size);for(let t of r(this,D))e.start<=t.start&&t.start<e.start+e.size&&e.data.set(t.data,t.start-e.start);if(r(this,q))o(this,J,K).call(this,e.data,e.start),o(this,tt,et).call(this);else{if(r(this,P)&&e.start<r(this,H))throw new Error("Internal error: Monotonicity violation.");this.target.options.onData?.(e.data,e.start),h(this,H,e.start+e.data.byteLength)}}r(this,D).length=0}finalize(){r(this,q)&&o(this,tt,et).call(this,!0)}};D=new WeakMap,H=new WeakMap,P=new WeakMap,q=new WeakMap,_=new WeakMap,G=new WeakMap,J=new WeakSet,K=function(t,e){let i=r(this,G).findIndex(t=>t.start<=e&&e<t.start+r(this,_));-1===i&&(i=o(this,Y,Z).call(this,e));let s=r(this,G)[i],a=e-s.start,n=t.subarray(0,Math.min(r(this,_)-a,t.byteLength));s.data.set(n,a);let h={start:a,end:a+n.byteLength};if(o(this,Q,X).call(this,s,h),0===s.written[0].start&&s.written[0].end===r(this,_)&&(s.shouldFlush=!0),r(this,G).length>2){for(let t=0;t<r(this,G).length-1;t++)r(this,G)[t].shouldFlush=!0;o(this,tt,et).call(this)}n.byteLength<t.byteLength&&o(this,J,K).call(this,t.subarray(n.byteLength),e+n.byteLength)},Q=new WeakSet,X=function(t,e){let i=0,s=t.written.length-1,a=-1;for(;i<=s;){let r=Math.floor(i+(s-i+1)/2);t.written[r].start<=e.start?(i=r+1,a=r):s=r-1}for(t.written.splice(a+1,0,e),(-1===a||t.written[a].end<e.start)&&a++;a<t.written.length-1&&t.written[a].end>=t.written[a+1].start;)t.written[a].end=Math.max(t.written[a].end,t.written[a+1].end),t.written.splice(a+1,1)},Y=new WeakSet,Z=function(t){let e={start:Math.floor(t/r(this,_))*r(this,_),data:new Uint8Array(r(this,_)),written:[],shouldFlush:!1};return r(this,G).push(e),r(this,G).sort((t,e)=>t.start-e.start),r(this,G).indexOf(e)},tt=new WeakSet,et=function(t=!1){for(let e=0;e<r(this,G).length;e++){let i=r(this,G)[e];if(i.shouldFlush||t){for(let t of i.written){if(r(this,P)&&i.start+t.start<r(this,H))throw new Error("Internal error: Monotonicity violation.");this.target.options.onData?.(i.data.subarray(t.start,t.end),i.start+t.start),h(this,H,i.start+t.end)}r(this,G).splice(e--,1)}}};var st,at,rt,nt,ht,ot,dt,lt,ut,ct,ft,wt,pt,mt,bt,gt,yt,kt,vt,Mt,Et,Wt,Tt,St,Ut,Ct,At,Lt,zt,It,Bt,xt,Nt,Vt,jt,Ft,Rt,$t,Ot,Dt,Ht,Pt,qt,_t,Gt,Jt,Kt,Qt,Xt,Yt,Zt,te,ee,ie,se,ae,re,ne,he,oe,de,le,ue,ce,fe,we,pe,me,be,ge,ye,ke=class extends it{constructor(t,e){super(new B({onData:(e,i)=>t.stream.write({type:"write",data:e,position:i}),chunked:!0,chunkSize:t.options?.chunkSize}),e)}},ve=8192,Me="https://github.com/Vanilagy/webm-muxer",Ee=["strict","offset","permissive"],We=class{constructor(t){n(this,Ct),n(this,Lt),n(this,It),n(this,xt),n(this,Vt),n(this,Ft),n(this,$t),n(this,Dt),n(this,Pt),n(this,_t),n(this,Jt),n(this,Qt),n(this,Yt),n(this,te),n(this,ie),n(this,ae),n(this,ne),n(this,oe),n(this,le),n(this,ce),n(this,we),n(this,me),n(this,ge),n(this,st,void 0),n(this,at,void 0),n(this,rt,void 0),n(this,nt,void 0),n(this,ht,void 0),n(this,ot,void 0),n(this,dt,void 0),n(this,lt,void 0),n(this,ut,void 0),n(this,ct,void 0),n(this,ft,void 0),n(this,wt,void 0),n(this,pt,void 0),n(this,mt,void 0),n(this,bt,0),n(this,gt,[]),n(this,yt,[]),n(this,kt,[]),n(this,vt,void 0),n(this,Mt,void 0),n(this,Et,-1),n(this,Wt,-1),n(this,Tt,-1),n(this,St,void 0),n(this,Ut,!1),o(this,Ct,At).call(this,t),h(this,st,{type:"webm",firstTimestampBehavior:"strict",...t}),this.target=t.target;let e=!!r(this,st).streaming;if(t.target instanceof I)h(this,at,new $(t.target));else if(t.target instanceof B)h(this,at,new it(t.target,e));else{if(!(t.target instanceof x))throw new Error(`Invalid target: ${t.target}`);h(this,at,new ke(t.target,e))}o(this,Lt,zt).call(this)}addVideoChunk(t,e,i){if(!(t instanceof EncodedVideoChunk))throw new TypeError("addVideoChunk's first argument (chunk) must be of type EncodedVideoChunk.");if(e&&"object"!=typeof e)throw new TypeError("addVideoChunk's second argument (meta), when provided, must be an object.");if(void 0!==i&&(!Number.isFinite(i)||i<0))throw new TypeError("addVideoChunk's third argument (timestamp), when provided, must be a non-negative real number.");let s=new Uint8Array(t.byteLength);t.copyTo(s),this.addVideoChunkRaw(s,t.type,i??t.timestamp,e)}addVideoChunkRaw(t,e,i,s){if(!(t instanceof Uint8Array))throw new TypeError("addVideoChunkRaw's first argument (data) must be an instance of Uint8Array.");if("key"!==e&&"delta"!==e)throw new TypeError("addVideoChunkRaw's second argument (type) must be either 'key' or 'delta'.");if(!Number.isFinite(i)||i<0)throw new TypeError("addVideoChunkRaw's third argument (timestamp) must be a non-negative real number.");if(s&&"object"!=typeof s)throw new TypeError("addVideoChunkRaw's fourth argument (meta), when provided, must be an object.");if(o(this,ge,ye).call(this),!r(this,st).video)throw new Error("No video track declared.");void 0===r(this,vt)&&h(this,vt,i),s&&o(this,Yt,Zt).call(this,s);let a=o(this,ae,re).call(this,t,e,i,1);for("V_VP9"===r(this,st).video.codec&&o(this,te,ee).call(this,a),h(this,Et,a.timestamp);r(this,yt).length>0&&r(this,yt)[0].timestamp<=a.timestamp;){let t=r(this,yt).shift();o(this,oe,de).call(this,t,!1)}!r(this,st).audio||a.timestamp<=r(this,Wt)?o(this,oe,de).call(this,a,!0):r(this,gt).push(a),o(this,ie,se).call(this),o(this,Jt,Kt).call(this)}addAudioChunk(t,e,i){if(!(t instanceof EncodedAudioChunk))throw new TypeError("addAudioChunk's first argument (chunk) must be of type EncodedAudioChunk.");if(e&&"object"!=typeof e)throw new TypeError("addAudioChunk's second argument (meta), when provided, must be an object.");if(void 0!==i&&(!Number.isFinite(i)||i<0))throw new TypeError("addAudioChunk's third argument (timestamp), when provided, must be a non-negative real number.");let s=new Uint8Array(t.byteLength);t.copyTo(s),this.addAudioChunkRaw(s,t.type,i??t.timestamp,e)}addAudioChunkRaw(t,e,i,s){if(!(t instanceof Uint8Array))throw new TypeError("addAudioChunkRaw's first argument (data) must be an instance of Uint8Array.");if("key"!==e&&"delta"!==e)throw new TypeError("addAudioChunkRaw's second argument (type) must be either 'key' or 'delta'.");if(!Number.isFinite(i)||i<0)throw new TypeError("addAudioChunkRaw's third argument (timestamp) must be a non-negative real number.");if(s&&"object"!=typeof s)throw new TypeError("addAudioChunkRaw's fourth argument (meta), when provided, must be an object.");if(o(this,ge,ye).call(this),!r(this,st).audio)throw new Error("No audio track declared.");void 0===r(this,Mt)&&h(this,Mt,i),s?.decoderConfig&&(r(this,st).streaming?h(this,ct,o(this,le,ue).call(this,s.decoderConfig.description)):o(this,ce,fe).call(this,r(this,ct),s.decoderConfig.description));let a=o(this,ae,re).call(this,t,e,i,2);for(h(this,Wt,a.timestamp);r(this,gt).length>0&&r(this,gt)[0].timestamp<=a.timestamp;){let t=r(this,gt).shift();o(this,oe,de).call(this,t,!0)}!r(this,st).video||a.timestamp<=r(this,Et)?o(this,oe,de).call(this,a,!r(this,st).video):r(this,yt).push(a),o(this,ie,se).call(this),o(this,Jt,Kt).call(this)}addSubtitleChunk(t,e,i){if("object"!=typeof t||!t)throw new TypeError("addSubtitleChunk's first argument (chunk) must be an object.");if(!(t.body instanceof Uint8Array))throw new TypeError("body must be an instance of Uint8Array.");if(!Number.isFinite(t.timestamp)||t.timestamp<0)throw new TypeError("timestamp must be a non-negative real number.");if(!Number.isFinite(t.duration)||t.duration<0)throw new TypeError("duration must be a non-negative real number.");if(t.additions&&!(t.additions instanceof Uint8Array))throw new TypeError("additions, when present, must be an instance of Uint8Array.");if("object"!=typeof e)throw new TypeError("addSubtitleChunk's second argument (meta) must be an object.");if(o(this,ge,ye).call(this),!r(this,st).subtitles)throw new Error("No subtitle track declared.");e?.decoderConfig&&(r(this,st).streaming?h(this,ft,o(this,le,ue).call(this,e.decoderConfig.description)):o(this,ce,fe).call(this,r(this,ft),e.decoderConfig.description));let s=o(this,ae,re).call(this,t.body,"key",i??t.timestamp,3,t.duration,t.additions);h(this,Tt,s.timestamp),r(this,kt).push(s),o(this,ie,se).call(this),o(this,Jt,Kt).call(this)}finalize(){if(r(this,Ut))throw new Error("Cannot finalize a muxer more than once.");for(;r(this,gt).length>0;)o(this,oe,de).call(this,r(this,gt).shift(),!0);for(;r(this,yt).length>0;)o(this,oe,de).call(this,r(this,yt).shift(),!0);for(;r(this,kt).length>0&&r(this,kt)[0].timestamp<=r(this,bt);)o(this,oe,de).call(this,r(this,kt).shift(),!1);if(r(this,pt)&&o(this,me,be).call(this),r(this,at).writeEBML(r(this,wt)),!r(this,st).streaming){let t=r(this,at).pos,e=r(this,at).pos-r(this,Qt,Xt);r(this,at).seek(r(this,at).offsets.get(r(this,rt))+4),r(this,at).writeEBMLVarInt(e,6),r(this,dt).data=new C(r(this,bt)),r(this,at).seek(r(this,at).offsets.get(r(this,dt))),r(this,at).writeEBML(r(this,dt)),r(this,ht).data[0].data[1].data=r(this,at).offsets.get(r(this,wt))-r(this,Qt,Xt),r(this,ht).data[1].data[1].data=r(this,at).offsets.get(r(this,nt))-r(this,Qt,Xt),r(this,ht).data[2].data[1].data=r(this,at).offsets.get(r(this,ot))-r(this,Qt,Xt),r(this,at).seek(r(this,at).offsets.get(r(this,ht))),r(this,at).writeEBML(r(this,ht)),r(this,at).seek(t)}o(this,Jt,Kt).call(this),r(this,at).finalize(),h(this,Ut,!0)}};st=new WeakMap,at=new WeakMap,rt=new WeakMap,nt=new WeakMap,ht=new WeakMap,ot=new WeakMap,dt=new WeakMap,lt=new WeakMap,ut=new WeakMap,ct=new WeakMap,ft=new WeakMap,wt=new WeakMap,pt=new WeakMap,mt=new WeakMap,bt=new WeakMap,gt=new WeakMap,yt=new WeakMap,kt=new WeakMap,vt=new WeakMap,Mt=new WeakMap,Et=new WeakMap,Wt=new WeakMap,Tt=new WeakMap,St=new WeakMap,Ut=new WeakMap,Ct=new WeakSet,At=function(t){if("object"!=typeof t)throw new TypeError("The muxer requires an options object to be passed to its constructor.");if(!(t.target instanceof z))throw new TypeError("The target must be provided and an instance of Target.");if(t.video){if("string"!=typeof t.video.codec)throw new TypeError(`Invalid video codec: ${t.video.codec}. Must be a string.`);if(!Number.isInteger(t.video.width)||t.video.width<=0)throw new TypeError(`Invalid video width: ${t.video.width}. Must be a positive integer.`);if(!Number.isInteger(t.video.height)||t.video.height<=0)throw new TypeError(`Invalid video height: ${t.video.height}. Must be a positive integer.`);if(void 0!==t.video.frameRate&&(!Number.isFinite(t.video.frameRate)||t.video.frameRate<=0))throw new TypeError(`Invalid video frame rate: ${t.video.frameRate}. Must be a positive number.`);if(void 0!==t.video.alpha&&"boolean"!=typeof t.video.alpha)throw new TypeError(`Invalid video alpha: ${t.video.alpha}. Must be a boolean.`)}if(t.audio){if("string"!=typeof t.audio.codec)throw new TypeError(`Invalid audio codec: ${t.audio.codec}. Must be a string.`);if(!Number.isInteger(t.audio.numberOfChannels)||t.audio.numberOfChannels<=0)throw new TypeError(`Invalid number of audio channels: ${t.audio.numberOfChannels}. Must be a positive integer.`);if(!Number.isInteger(t.audio.sampleRate)||t.audio.sampleRate<=0)throw new TypeError(`Invalid audio sample rate: ${t.audio.sampleRate}. Must be a positive integer.`);if(void 0!==t.audio.bitDepth&&(!Number.isInteger(t.audio.bitDepth)||t.audio.bitDepth<=0))throw new TypeError(`Invalid audio bit depth: ${t.audio.bitDepth}. Must be a positive integer.`)}if(t.subtitles&&"string"!=typeof t.subtitles.codec)throw new TypeError(`Invalid subtitles codec: ${t.subtitles.codec}. Must be a string.`);if(void 0!==t.type&&!["webm","matroska"].includes(t.type))throw new TypeError(`Invalid type: ${t.type}. Must be 'webm' or 'matroska'.`);if(t.firstTimestampBehavior&&!Ee.includes(t.firstTimestampBehavior))throw new TypeError(`Invalid first timestamp behavior: ${t.firstTimestampBehavior}`);if(void 0!==t.streaming&&"boolean"!=typeof t.streaming)throw new TypeError(`Invalid streaming option: ${t.streaming}. Must be a boolean.`)},Lt=new WeakSet,zt=function(){r(this,at)instanceof O&&r(this,at).target.options.onHeader&&r(this,at).startTrackingWrites(),o(this,It,Bt).call(this),r(this,st).streaming||o(this,Ft,Rt).call(this),o(this,$t,Ot).call(this),o(this,xt,Nt).call(this),o(this,Vt,jt).call(this),r(this,st).streaming||(o(this,Dt,Ht).call(this),o(this,Pt,qt).call(this)),o(this,_t,Gt).call(this),o(this,Jt,Kt).call(this)},It=new WeakSet,Bt=function(){let t={id:440786851,data:[{id:17030,data:1},{id:17143,data:1},{id:17138,data:4},{id:17139,data:8},{id:17026,data:r(this,st).type??"webm"},{id:17031,data:2},{id:17029,data:2}]};r(this,at).writeEBML(t)},xt=new WeakSet,Nt=function(){h(this,ut,{id:236,size:4,data:new Uint8Array(ve)}),h(this,ct,{id:236,size:4,data:new Uint8Array(ve)}),h(this,ft,{id:236,size:4,data:new Uint8Array(ve)})},Vt=new WeakSet,jt=function(){h(this,lt,{id:21936,data:[{id:21937,data:2},{id:21946,data:2},{id:21947,data:2},{id:21945,data:0}]})},Ft=new WeakSet,Rt=function(){const t=new Uint8Array([28,83,187,107]),e=new Uint8Array([21,73,169,102]),i=new Uint8Array([22,84,174,107]);h(this,ht,{id:290298740,data:[{id:19899,data:[{id:21419,data:t},{id:21420,size:5,data:0}]},{id:19899,data:[{id:21419,data:e},{id:21420,size:5,data:0}]},{id:19899,data:[{id:21419,data:i},{id:21420,size:5,data:0}]}]})},$t=new WeakSet,Ot=function(){let t={id:17545,data:new C(0)};h(this,dt,t);let e={id:357149030,data:[{id:2807729,data:1e6},{id:19840,data:Me},{id:22337,data:Me},r(this,st).streaming?null:t]};h(this,nt,e)},Dt=new WeakSet,Ht=function(){let t={id:374648427,data:[]};h(this,ot,t),r(this,st).video&&t.data.push({id:174,data:[{id:215,data:1},{id:29637,data:1},{id:131,data:1},{id:134,data:r(this,st).video.codec},r(this,ut),r(this,st).video.frameRate?{id:2352003,data:1e9/r(this,st).video.frameRate}:null,{id:224,data:[{id:176,data:r(this,st).video.width},{id:186,data:r(this,st).video.height},r(this,st).video.alpha?{id:21440,data:1}:null,r(this,lt)]}]}),r(this,st).audio&&(h(this,ct,r(this,st).streaming?r(this,ct)||null:{id:236,size:4,data:new Uint8Array(ve)}),t.data.push({id:174,data:[{id:215,data:2},{id:29637,data:2},{id:131,data:2},{id:134,data:r(this,st).audio.codec},r(this,ct),{id:225,data:[{id:181,data:new U(r(this,st).audio.sampleRate)},{id:159,data:r(this,st).audio.numberOfChannels},r(this,st).audio.bitDepth?{id:25188,data:r(this,st).audio.bitDepth}:null]}]})),r(this,st).subtitles&&t.data.push({id:174,data:[{id:215,data:3},{id:29637,data:3},{id:131,data:17},{id:134,data:r(this,st).subtitles.codec},r(this,ft)]})},Pt=new WeakSet,qt=function(){let t={id:408125543,size:r(this,st).streaming?-1:6,data:[r(this,st).streaming?null:r(this,ht),r(this,nt),r(this,ot)]};if(h(this,rt,t),r(this,at).writeEBML(t),r(this,at)instanceof O&&r(this,at).target.options.onHeader){let{data:t,start:e}=r(this,at).getTrackedWrites();r(this,at).target.options.onHeader(t,e)}},_t=new WeakSet,Gt=function(){h(this,wt,{id:475249515,data:[]})},Jt=new WeakSet,Kt=function(){r(this,at)instanceof it&&r(this,at).flush()},Qt=new WeakSet,Xt=function(){return r(this,at).dataOffsets.get(r(this,rt))},Yt=new WeakSet,Zt=function(t){if(t.decoderConfig){if(t.decoderConfig.colorSpace){let e=t.decoderConfig.colorSpace;if(h(this,St,e),r(this,lt).data=[{id:21937,data:{rgb:1,bt709:1,bt470bg:5,smpte170m:6}[e.matrix]},{id:21946,data:{bt709:1,smpte170m:6,"iec61966-2-1":13}[e.transfer]},{id:21947,data:{bt709:1,bt470bg:5,smpte170m:6}[e.primaries]},{id:21945,data:[1,2][Number(e.fullRange)]}],!r(this,st).streaming){let t=r(this,at).pos;r(this,at).seek(r(this,at).offsets.get(r(this,lt))),r(this,at).writeEBML(r(this,lt)),r(this,at).seek(t)}}t.decoderConfig.description&&(r(this,st).streaming?h(this,ut,o(this,le,ue).call(this,t.decoderConfig.description)):o(this,ce,fe).call(this,r(this,ut),t.decoderConfig.description))}},te=new WeakSet,ee=function(t){if("key"!==t.type)return;if(!r(this,St))return;let e=0;if(2!==L(t.data,0,2))return;e+=2;let i=(L(t.data,e+1,e+2)<<1)+L(t.data,e+0,e+1);e+=2,3===i&&e++;let s=L(t.data,e+0,e+1);if(e++,s)return;let a=L(t.data,e+0,e+1);if(e++,0!==a)return;e+=2;let n=L(t.data,e+0,e+24);if(e+=24,4817730!==n)return;i>=2&&e++;let h={rgb:7,bt709:2,bt470bg:1,smpte170m:3}[r(this,St).matrix];((t,e,i,s)=>{for(let a=e;a<i;a++){let e=Math.floor(a/8),r=t[e],n=7-(7&a);r&=~(1<<n),r|=(s&1<<i-a-1)>>i-a-1<<n,t[e]=r}})(t.data,e+0,e+3,h)},ie=new WeakSet,se=function(){let t=Math.min(r(this,st).video?r(this,Et):1/0,r(this,st).audio?r(this,Wt):1/0),e=r(this,kt);for(;e.length>0&&e[0].timestamp<=t;)o(this,oe,de).call(this,e.shift(),!r(this,st).video&&!r(this,st).audio)},ae=new WeakSet,re=function(t,e,i,s,a,r){return{data:t,additions:r,type:e,timestamp:o(this,ne,he).call(this,i,s),duration:a,trackNumber:s}},ne=new WeakSet,he=function(t,e){let i=r(this,1===e?Et:2===e?Wt:Tt);if(3!==e){let s=r(this,1===e?vt:Mt);if("strict"===r(this,st).firstTimestampBehavior&&-1===i&&0!==t)throw new Error(`The first chunk for your media track must have a timestamp of 0 (received ${t}). Non-zero first timestamps are often caused by directly piping frames or audio data from a MediaStreamTrack into the encoder. Their timestamps are typically relative to the age of the document, which is probably what you want.\n\nIf you want to offset all timestamps of a track such that the first one is zero, set firstTimestampBehavior: 'offset' in the options.\nIf you want to allow non-zero first timestamps, set firstTimestampBehavior: 'permissive'.\n`);"offset"===r(this,st).firstTimestampBehavior&&(t-=s)}if(t<i)throw new Error(`Timestamps must be monotonically increasing (went from ${i} to ${t}).`);if(t<0)throw new Error(`Timestamps must be non-negative (received ${t}).`);return t},oe=new WeakSet,de=function(t,e){r(this,st).streaming&&!r(this,ot)&&(o(this,Dt,Ht).call(this),o(this,Pt,qt).call(this));let i=Math.floor(t.timestamp/1e3),s=i-r(this,mt),a=e&&"key"===t.type&&s>=1e3,n=s>=32768;if((!r(this,pt)||a||n)&&(o(this,we,pe).call(this,i),s=0),s<0)return;let d=new Uint8Array(4),l=new DataView(d.buffer);if(l.setUint8(0,128|t.trackNumber),l.setInt16(1,s,!1),void 0!==t.duration||t.additions){let e=Math.floor(t.duration/1e3),i={id:160,data:[{id:161,data:[d,t.data]},void 0!==t.duration?{id:155,data:e}:null,t.additions?{id:30113,data:t.additions}:null]};r(this,at).writeEBML(i)}else{l.setUint8(3,Number("key"===t.type)<<7);let e={id:163,data:[d,t.data]};r(this,at).writeEBML(e)}h(this,bt,Math.max(r(this,bt),i))},le=new WeakSet,ue=function(t){return{id:25506,size:4,data:new Uint8Array(t)}},ce=new WeakSet,fe=function(t,e){let i=r(this,at).pos;r(this,at).seek(r(this,at).offsets.get(t));let s=6+e.byteLength,a=ve-s;if(a<0){let t=e.byteLength+a;e=e instanceof ArrayBuffer?e.slice(0,t):e.buffer.slice(0,t),a=0}t=[o(this,le,ue).call(this,e),{id:236,size:4,data:new Uint8Array(a)}],r(this,at).writeEBML(t),r(this,at).seek(i)},we=new WeakSet,pe=function(t){r(this,pt)&&o(this,me,be).call(this),r(this,at)instanceof O&&r(this,at).target.options.onCluster&&r(this,at).startTrackingWrites(),h(this,pt,{id:524531317,size:r(this,st).streaming?-1:5,data:[{id:231,data:t}]}),r(this,at).writeEBML(r(this,pt)),h(this,mt,t);let e=r(this,at).offsets.get(r(this,pt))-r(this,Qt,Xt);r(this,wt).data.push({id:187,data:[{id:179,data:t},r(this,st).video?{id:183,data:[{id:247,data:1},{id:241,data:e}]}:null,r(this,st).audio?{id:183,data:[{id:247,data:2},{id:241,data:e}]}:null]})},me=new WeakSet,be=function(){if(!r(this,st).streaming){let t=r(this,at).pos-r(this,at).dataOffsets.get(r(this,pt)),e=r(this,at).pos;r(this,at).seek(r(this,at).offsets.get(r(this,pt))+4),r(this,at).writeEBMLVarInt(t,5),r(this,at).seek(e)}if(r(this,at)instanceof O&&r(this,at).target.options.onCluster){let{data:t,start:e}=r(this,at).getTrackedWrites();r(this,at).target.options.onCluster(t,e,r(this,mt))}},ge=new WeakSet,ye=function(){if(r(this,Ut))throw new Error("Cannot add new video or audio chunks after the file has been finalized.")};var Te,Se,Ue,Ce,Ae,Le,ze,Ie,Be,xe,Ne=/(?:(.+?)\n)?((?:\d{2}:)?\d{2}:\d{2}.\d{3})\s+-->\s+((?:\d{2}:)?\d{2}:\d{2}.\d{3})/g,Ve=/^WEBVTT.*?\n{2}/,je=/(?:(\d{2}):)?(\d{2}):(\d{2}).(\d{3})/,Fe=/<(?:(\d{2}):)?(\d{2}):(\d{2}).(\d{3})>/g,Re=new TextEncoder,$e=class{constructor(t){n(this,Le),n(this,Ie),n(this,Te,void 0),n(this,Se,void 0),n(this,Ue,!1),n(this,Ce,void 0),n(this,Ae,!1),h(this,Te,t)}configure(t){if("webvtt"!==t.codec)throw new Error("Codec must be 'webvtt'.");h(this,Se,t)}encode(t){if(!r(this,Se))throw new Error("Encoder not configured.");let e;if(t=t.replace("\r\n","\n").replace("\r","\n"),Ne.lastIndex=0,!r(this,Ue)){if(!Ve.test(t)){let t=new Error("WebVTT preamble incorrect.");throw r(this,Te).error(t),t}e=Ne.exec(t);let i=t.slice(0,e?.index??t.length).trimEnd();if(!i){let t=new Error("No WebVTT preamble provided.");throw r(this,Te).error(t),t}h(this,Ce,Re.encode(i)),h(this,Ue,!0),e&&(t=t.slice(e.index),Ne.lastIndex=0)}for(;e=Ne.exec(t);){let i=t.slice(0,e.index),s=e[1]||"",a=e.index+e[0].length,n=t.indexOf("\n",a)+1,d=t.slice(a,n).trim(),l=t.indexOf("\n\n",a);-1===l&&(l=t.length);let u=o(this,Le,ze).call(this,e[2]),c=o(this,Le,ze).call(this,e[3])-u,f=t.slice(n,l),w=`${d}\n${s}\n${i}`;Fe.lastIndex=0,f=f.replace(Fe,t=>{let e=o(this,Le,ze).call(this,t.slice(1,-1))-u;return`<${o(this,Ie,Be).call(this,e)}>`}),t=t.slice(l).trimStart(),Ne.lastIndex=0;let p={body:Re.encode(f),additions:""===w.trim()?void 0:Re.encode(w),timestamp:1e3*u,duration:1e3*c},m={};r(this,Ae)||(m.decoderConfig={description:r(this,Ce)},h(this,Ae,!0)),r(this,Te).output(p,m)}}};return Te=new WeakMap,Se=new WeakMap,Ue=new WeakMap,Ce=new WeakMap,Ae=new WeakMap,Le=new WeakSet,ze=function(t){let e=je.exec(t);if(!e)throw new Error("Expected match.");return 36e5*Number(e[1]||"0")+6e4*Number(e[2])+1e3*Number(e[3])+Number(e[4])},Ie=new WeakSet,Be=function(t){let e=Math.floor(t/36e5),i=Math.floor(t%36e5/6e4),s=Math.floor(t%6e4/1e3),a=t%1e3;return e.toString().padStart(2,"0")+":"+i.toString().padStart(2,"0")+":"+s.toString().padStart(2,"0")+"."+a.toString().padStart(3,"0")},xe=d,((a,r,n,h)=>{if(r&&"object"==typeof r||"function"==typeof r)for(let o of i(r))s.call(a,o)||o===n||t(a,o,{get:()=>r[o],enumerable:!(h=e(r,o))||h.enumerable});return a})(t({},"__esModule",{value:!0}),xe)})();"object"==typeof module&&"object"==typeof module.exports&&Object.assign(module.exports,WebMMuxer);

// Keep existing voices on installations without the optional local pack.
async function addEnglishVoices(){
 const response=await fetch('/english-pack',{cache:'no-store'})
 if(!response.ok)return
 const pack=await response.json()
 if(!pack.ready)return
 if(pack.nativeProsody)document.querySelector('header small').textContent='● Offline · Kokoro'
 const groups=[
  ['English · Men',[['am_michael','Michael · US'],['am_fenrir','Fenrir · US'],['bm_george','George · UK'],['am_puck','Puck · US'],['am_echo','Echo · US']]],
  ['English · Women',[['af_heart','Heart · US'],['af_bella','Bella · US'],['bf_emma','Emma · UK'],['af_sky','Sky · US'],['af_nicole','Nicole · US']]],
  ['English · Youthful cartoons',[['leo','Leo'],['kit','Kit'],['mia','Mia'],['pip','Pip']]]
 ]
 for(const key of ['engine','Bengine']){
  const select=$(key)
  const useDefault=!select.disabled&&select.value===(key==='engine'?'neural':'warm')
  select.querySelector('option[value="warm"]')?.closest('optgroup')?.remove()
  for(const [title,entries] of [...groups].reverse()){
   const group=document.createElement('optgroup')
   group.label=title
   for(const [id,name] of entries)group.append(new Option(name,'kokoro-'+id))
   select.prepend(group)
  }
  if(useDefault)select.value=key==='engine'?'kokoro-af_heart':'kokoro-am_michael'
 }
}
let editedDuringStartup=false
document.addEventListener('input',()=>editedDuringStartup=true,{once:true})
const voicesLoaded=addEnglishVoices().catch(console.warn)

// Editable projects contain source controls and original artwork. Audio is rebuilt on play.
const projectBar=document.createElement('div')
projectBar.id='projects'
projectBar.innerHTML=`<style>
aside,#movementTrack,#moves,#moves>div,#moves span{min-width:0}
aside span{position:static;padding:0;background:none}
#projects{padding:14px 16px;background:white;border:1px solid #dedceb;border-radius:15px;margin-bottom:16px}
#projects .projectRow{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
#projects :is(button,select,input){margin:0;font:600 14px system-ui;padding:9px 12px;border-radius:9px;width:auto;max-width:100%}
#projects :is(input,select){flex:1 1 150px;min-width:0;border:1px solid #ccc8e1;color:#292244;background:white}
#projects button:not(#saveProject){color:#5139be;background:#eeeaff}
#projects button:hover{filter:brightness(.94)}
#projects small{display:block;margin-top:9px;color:#56536b}
</style><div class="projectRow"><input id="projectName" maxlength="80" aria-label="Project name" placeholder="Project name">
<button id="saveProject">Save project</button><select id="projectList" aria-label="Saved projects"></select><button id="openProject">Open</button>
<button id="downloadProject">Download copy</button><button id="importProject">Open file</button>
<input hidden id="projectFile" type="file" accept=".chatter,.json"></div>
<small id="projectStatus" role="status">Save in this browser or download a .chatter file with your uploaded images. Change the name to save a new version.</small>`
document.querySelector('h1').after(projectBar)
const fields=[...document.querySelectorAll('aside input[id]:not([type=file]),aside select[id],aside textarea[id]')].filter(e=>e.id!=='duo'&&e.id!=='scriptText')
const titleInput=$('projectName'),library=$('projectList')
let baseline='',activeName='',busy=false
function message(text,error=false){
 $('projectStatus').textContent=text
 $('projectStatus').style.color=error?'#9a4116':'#206651'
}
function snapshot(){
 return {format:'Chatter Studio',version:1,hookLayout:1,name:titleInput.value.trim(),
  scripts:{...scripts,[mode]:$('scriptText').value},
  settings:Object.fromEntries(fields.map(e=>[e.id,e.type==='checkbox'?e.checked:e.value])),
  positions:[...spots,single].map(p=>({x:p.x,y:p.y,manual:!!p.manual})),
  front:nodes[0].style.zIndex==='2'?0:1,
  mouths:artwork.map(a=>a.point()),scene:background?previousScene:scenery.value,
  images:[$('art').href.baseVal||null,$('Bart').href.baseVal||null,background||null]}
}
function fingerprint(){
 const p=snapshot()
 p.positions=p.positions.map(v=>v.manual?v:null)
 return JSON.stringify(p)
}
function dirty(){return baseline&&baseline!==fingerprint()}
window.addEventListener('beforeunload',e=>{if(dirty()){e.preventDefault();e.returnValue=''}})
function storage(method,key){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('chatter-projects',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('scenes',{keyPath:'name'})
  req.onerror=()=>reject(req.error)
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('scenes',method==='put'?'readwrite':'readonly')
   const store=tx.objectStore('scenes')
   const r=method==='getAllKeys'?store.getAllKeys():store[method](key)
   tx.oncomplete=()=>{db.close();resolve(r.result)}
   tx.onabort=()=>{db.close();reject(tx.error)}
  }
 })
}
async function listProjects(name){
 const keys=await storage('getAllKeys')
 library.replaceChildren(new Option(keys.length?'Saved projects':'No saved projects',''),...keys.map(k=>new Option(k,k)))
 if(keys.includes(name))library.value=name;else if(keys.length===1)library.value=keys[0]
}
async function embed(url){
 if(!url)return null
 const blob=await (await fetch(url)).blob()
 return new Promise((resolve,reject)=>{
  const r=new FileReader()
  r.onload=()=>resolve(r.result)
  r.onerror=()=>reject(r.error)
  r.readAsDataURL(blob)
 })
}
async function saveProject(download){
 if(!titleInput.value.trim()){setTimeout(()=>titleInput.focus());return message('Enter a project name first.',true)}
 const p=snapshot()
 p.images=await Promise.all(p.images.map(embed))
 if(download){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(p)],{type:'application/json'}))
  link.download=p.name.replace(/[^\p{L}\p{N} ._-]/gu,'_')+'.chatter'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
  message('Download requested. Keep the .chatter file and use Open file to edit it later.')
 }else{
  if(activeName!==p.name&&(await storage('getAllKeys')).includes(p.name)&&!confirm('Replace the saved project “'+p.name+'”?'))return
  await storage('put',p)
  activeName=p.name
  await listProjects(activeName)
  message('Saved “'+p.name+'” in this browser. Download copy creates a portable backup.')
 }
 baseline=fingerprint()
}
const check=ok=>{if(!ok)throw Error('Invalid or incompatible project. Choose a Chatter Studio .chatter file.')}
async function restore(p,local){
 check(p?.format==='Chatter Studio'&&p.version===1&&typeof p.name==='string'&&p.name.trim()&&p.name.length<=80)
 const v={...hookDefaults,...p.settings}
 // Earlier 4.3 projects saved unused hooks as checked. Preserve all populated rows.
 if(!p.hookLayout)for(let i=2;i<=5;i++)if(!String(v['hookText'+i]).trim())v['hookOn'+i]=false
 check(v&&['solo','duet'].every(k=>typeof p.scripts?.[k]==='string'&&p.scripts[k].length<=4000))
 check(Array.isArray(p.images)&&p.images.length===3&&['0','1','2','3','4','5','6','7','8','9','10'].includes(p.scene))
 check(Array.isArray(p.positions)&&p.positions.length===3)
 for(const [i,a] of p.positions.entries()){
  if(a?.manual===false&&(a.x===null||a.y===null))Object.assign(a,{x:[.25,.75,.5][i],y:.5})
 }
 check(p.positions.every(a=>typeof a?.manual==='boolean'&&[a.x,a.y].every(x=>Number.isFinite(x)&&x>=0&&x<=1)))
 check(Array.isArray(p.mouths)&&p.mouths.length===2&&p.mouths.every(a=>[a?.x,a?.y].every(x=>Number.isFinite(x)&&x>=0&&x<=600)))
 check([0,1].includes(p.front)&&v.scenery===(p.images[2]?'upload':p.scene))
 const missing=[]
 for(const el of fields){
  const id=el.id,value=v[id]
  if(el.type==='checkbox'){check(typeof value==='boolean');continue}
  check(typeof value==='string')
  if(el.tagName==='SELECT'){
   if(id==='scenery')continue
   if((id==='avatar'||id==='Bavatar')&&value==='custom'){check(p.images[id==='avatar'?0:1]);continue}
   if(![...el.options].some(o=>o.value===value)){
    check(id==='engine'||id==='Bengine')
    missing.push(id==='engine'?'A':'B')
    v[id]=el.value
   }
  }else{
   const copy=el.cloneNode()
   copy.value=value
   check(copy.value===value&&(el.maxLength<0||value.length<=el.maxLength))
  }
 }
 const images=[]
 try{
  for(const data of p.images){
   if(data===null){images.push(null);continue}
   check(typeof data==='string'&&data.length<16800000&&/^data:image\/(png|jpeg|webp);base64,/.test(data))
   const blob=await (await fetch(data)).blob()
   check(blob.size<=12582912)
   const img=new Image()
   img.src=URL.createObjectURL(blob)
   images.push(img)
   await img.decode()
  }
  if(dirty()&&!confirm('Open “'+p.name+'” and discard unsaved changes?'))return
  cancelPreview();reset();clearWarnings()
  if(background)$('clear').onclick()
  for(const el of fields){
   if(el.id==='scenery')continue
   if(el.type==='checkbox')el.checked=v[el.id]
   else el.value=v[el.id]
  }
  scenery.value=p.scene
  if(images[2])setBackground(images[2])
  artwork.forEach((a,i)=>a.restore(images[i],p.mouths[i]))
  $('mode').onchange()
  scripts.duet=p.scripts.duet;scripts.solo=p.scripts.solo
  $('scriptText').value=scripts[mode]
  syncDuo();$('subtitles').onchange();$('showHook').onchange()
  refreshStyle.sub();refreshStyle.title()
  $('strength').oninput();$('Bstrength').oninput()
  setFormat()
  ;[...spots,single].forEach((point,i)=>Object.assign(point,p.positions[i]))
  nodes.forEach((el,i)=>el.style.zIndex=i===p.front?2:1)
  layout();drawTrail();reset()
  if(saveMovie.href)URL.revokeObjectURL(saveMovie.href)
  saveMovie.removeAttribute('href');saveMovie.hidden=true;note.textContent=''
  titleInput.value=p.name
  activeName=local?p.name:''
  library.value=activeName
  baseline=fingerprint()
  images.length=0
  message('Opened “'+p.name+'”. Edit and choose Generate & play.'+(missing.length?' Voice unavailable for '+missing.join(', ')+'. Check the replacement before saving.':''),!!missing.length)
 }finally{for(const img of images)if(img)URL.revokeObjectURL(img.src)}
}
async function projectTask(fn){
 if(busy)return
 if(loading||take||pendingUploads)return message('Wait for speech, recording or image loading to finish.',true)
 busy=true
 const main=document.querySelector('main')
 main.inert=true
 try{await voicesLoaded;await fn()}
 catch(err){message('Project operation failed. '+err.message+' Use Download copy if browser storage is unavailable.',true)}
 finally{main.inert=false;busy=false}
}
$('saveProject').onclick=()=>projectTask(()=>saveProject(false))
$('downloadProject').onclick=()=>projectTask(()=>saveProject(true))
$('openProject').onclick=()=>projectTask(async()=>library.value?restore(await storage('get',library.value),true):message('Choose a saved project or use Open file.',true))
$('importProject').onclick=()=>$('projectFile').click()
$('projectFile').onchange=e=>{
 const file=e.target.files[0]
 e.target.value=''
 if(file)projectTask(async()=>{check(file.size<53*1024*1024);await restore(JSON.parse(await file.text()),false)})
}
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){
  e.preventDefault()
  if(!titleInput.value.trim()){titleInput.focus();message('Enter a project name first.',true);return}
  projectTask(()=>saveProject(e.shiftKey))
 }
})
baseline=fingerprint()
voicesLoaded.then(()=>{if(!editedDuringStartup)baseline=fingerprint()})
listProjects('').catch(()=>message('Browser storage unavailable. Use Download copy and Open file.',true))
// Include drag, keyboard, timeline, and image edits that do not emit an input event.
let wasDirty=false
setInterval(()=>{
 if(busy||loading||take||document.hidden)return
 const changed=!!dirty()
 if(changed!==wasDirty){
  if(changed)message('Unsaved changes · Save project or press Ctrl+S. Change the name to keep a separate version.',true)
  else if($('projectStatus').textContent.startsWith('Unsaved changes'))message('No unsaved changes.')
  wasDirty=changed
 }
},750)

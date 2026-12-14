const $=id=>document.getElementById(id)
const ctx=new AudioContext(), canvas=document.querySelector('canvas'),g=canvas.getContext('2d')
let buffer,events=[],source,start,pos=0,loading=false
const poses={Rest:[31,0],Closed:[28,0],Teeth:[32,7],Tongue:[29,14],Round:[15,24],Wide:[40,17],Open:[35,38],Hush:[21,13],Neutral:[28,19]}
function shape(p){
 if(!p)return 'Rest'
 if(/^[pbm]/.test(p))return 'Closed'
 if(/[fvszʋ]/.test(p))return 'Teeth'
 if(/[ʃʒ]/.test(p))return 'Hush'
 if(/[ʃʒ]/.test(p))return 'Hush'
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
 for(const id of ['engine','Bengine','mode','scriptText','rate'])$(id).disabled=true;if(!buffer)$('play').textContent='Generating speech…';loading=true;$('play').disabled=true
 try{
 await ctx.resume()
 if(!buffer){
  const text=$('scriptText').value.trim()
  if(!text)throw Error('Enter some text first.')
  const pcm=await renderDialogue(text)
  buffer=ctx.createBuffer(1,pcm.length,22050)
  buffer.copyToChannel(Float32Array.from(pcm,x=>x/32768),0)
  $('seek').max=buffer.duration;$('seek').disabled=false
  g.fillStyle='#876dea'
  for(let x=0;x<1800;x+=6){
   let peak=1
   for(let i=Math.floor(x*pcm.length/1800);i<(x+6)*pcm.length/1800;i++)peak=Math.max(peak,Math.abs(pcm[i])/600)
   g.fillRect(x,45-peak,4,peak*2)
  }
 }
 if(record)await beginTake()
 play()
 }catch(e){finishTake();stop();$('notice').textContent=e.message;$('status').textContent=e.message}
 finally{for(const id of ['engine','Bengine','mode','scriptText','rate'])$(id).disabled=false;loading=false;$('play').disabled=!!take;$('record').disabled=false;if(take)lock(true)}
}
$('seek').oninput=e=>{pos=+e.target.value;if(source){stop();play()}}
function reset(){
 turns=[];buffer=null;stop();pos=0;events=[];g.clearRect(0,0,1800,90)
 $('seek').disabled=true;$('seek').value=0
 $('speed').value=$('rate').value+' wpm'
 $('status').textContent='Generate speech to inspect the mouth poses.'
}
$('rate').oninput=$('scriptText').oninput=reset
let turns=[]
reset()
function frame(now){
 const t=now/1000, m=+$('motion').checked
 if(source)pos=Math.min(buffer.duration,ctx.currentTime-start)
 $('leadValue').value=$('lead').value+' ms'
 const ms=pos*1000+Number($('lead').value)
 const active=turns.find(v=>v.start<=ms&&ms<v.end)?.who
 gait=measureGait()
 drawTrail()
 actors.forEach((draw,i)=>draw(t+i*1.2,m,active===i?ms:-1))
 if(buffer&&active===undefined)$('status').textContent='Rest'
 $('seek').value=pos
 $('clock').value=pos.toFixed(2)+' / '+(buffer?.duration||0).toFixed(2)+' s'
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)


function duplicate(from,to){
 const copy=$(from).innerHTML.replaceAll('id="','id="B').replaceAll('url(#cut)','url(#Bcut)')
 $(to).innerHTML=copy
}
duplicate('left','right')
duplicate('cast','second')
$('second').querySelector('h3').textContent='B　Character'
$('Bavatar').value='riff'
$('Bengine').value='warm'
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
 for(const name of ['pogo','riff','fox','pickle','blob','toast','custom'])$(name).style.display=name===id?'block':'none'
 $('options').hidden=id!=='custom'
 $(({pogo:'pogoLips',riff:'riffLips',fox:'foxLips',pickle:'pickleLips',blob:'blobLips',toast:'toastLips',custom:'overlay'})[id]).append($('animated'))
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
 try{await img.decode()}catch{URL.revokeObjectURL(img.src);return alert('Could not read this image.')}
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
 $('avatar').value='custom'
 switchAvatar();place()
}
function position(e){
 const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform($('picture').getScreenCTM().inverse())
 x=Math.min(300+iw/2,Math.max(300-iw/2,pt.x))
 y=Math.min(215+ih/2,Math.max(215-ih/2,pt.y))
 place()
}
$('custom').onpointerdown=e=>{if(!$('editMouth').checked)return;e.stopPropagation();$('custom').setPointerCapture(e.pointerId);position(e)}
$('custom').onpointermove=e=>{if($('custom').hasPointerCapture(e.pointerId))position(e)}
function animateAvatar(t,m,source){
 const sway=m*1.35*Math.sin(t*1.35)
 const rig=$($('avatar').value)
 if(rig.querySelector('.bounce')){
  const beat=source?Math.abs(Math.sin(pos*6)):0
  const lean=sway*(source?2:1)
  rig.querySelector('.bounce').setAttribute('transform','translate(0 '+(-m*(beat*6+2*Math.sin(t*2)))+') rotate('+lean+' 170 260)')
  if(rig.querySelector('.stride'))stride(rig,index)
  rig.querySelector('.hat').setAttribute('transform','rotate('+(m*(beat*9+Math.sin(3*t)*4))+' 170 75)')
  rig.querySelector('.features').setAttribute('transform','translate('+(170+26*yaw)+' 0) scale('+(1-.17*yaw*yaw)+' 1) translate(-170 0)')
  rig.querySelector('.blink').setAttribute('transform','translate(0 145) scale(1 '+Math.min(1,.08+Math.abs(t%3.8-2)*11)+') translate(0 -145)')
  for(const eyes of rig.querySelectorAll('.pupils'))eyes.setAttribute('transform','translate('+7*yaw+' 0)')
 }
 $('picture').setAttribute('transform','rotate('+sway+' 300 390)')
}

function pose(ms){
 let i=events.findLastIndex(e=>e.t<=ms)
 const a=events[i]||{name:'Rest',t:-200},b=events[i+1]
 let [w,h]=poses[a.name],tongue=+(a.name==='Tongue')
 if(b){
  const mix=Math.max(0,1-(b.t-ms)/Math.min(85,(b.t-a.t)*.75))
  const f=mix*mix*(3-2*mix),[x,y]=poses[b.name]
  w+=(x-w)*f;h+=(y-h)*f;tongue+=(+(b.name==='Tongue')-tongue)*f
 }
 const top=-h*.28+5-h*.15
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
let yaw=0,last=0
return (t,m,ms)=>{
 const direction=Math.sign(spots[1-index].x-spots[index].x)
 const setting=document.getElementById('look').value
 const clock=buffer?pos:t
 const phase=(clock+(index?0:3.4))%8
 const glance=setting==='auto'&&phase>5.3&&phase<7.1
 const goal=mode==='solo'||setting==='front'||glance?0:direction
 yaw+=(goal-yaw)*(1-Math.exp(-9*Math.min(.1,t-last)))
 last=t
 const width=1-.17*yaw*yaw
 fox.setAttribute('transform','translate('+(300+59*yaw)+' 0) scale('+width+' 1) translate(-300 0)')
 $('head').children[4].setAttribute('d','M147 262Q209 193 '+(300+54*yaw)+' 249Q391 193 453 262Q408 331 300 339Q192 331 147 262')
 $('custom').style.transform='perspective(650px) rotateY('+(yaw*25)+'deg)'

 const source=ms>=0
 pose(ms)
 $('eyes').setAttribute('transform','translate(0 203) scale(1 '+Math.min(1,.08+Math.abs(t%3.8-2)*11)+') translate(0 -203)')
 $('bodyRig').setAttribute('transform','translate(0 '+m*3*Math.sin(t*1.8)+') rotate('+m*1.5*Math.sin(t)+' 300 430)')
 $('head').setAttribute('transform','rotate('+m*(2*Math.sin(t*1.6)+(source?2.2*Math.sin(pos*6):0))+' 300 330)')
 animateAvatar(t,m,source)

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
 layout()
 $('right').hidden=$('second').hidden=mode==='solo'
 $('hint').textContent=mode==='solo'?'Script':'Dialogue · Start each line with A or B and a colon'
 reset()
}
$('engine').onchange=$('Bengine').onchange=reset
async function renderDialogue(text){
 const lines=mode==='solo'?[text]:text.split(/\n/).filter(l=>l.trim())
 const parts=[]
 let total=0
 events=[];turns=[]
 for(const [i,line] of lines.entries()){
  const match=mode==='solo'?['','A',line]:line.match(/^\s*([AB])\s*[:：]\s*(.+)/i)
  if(!match||!match[2].trim()||match[2].length>450)throw Error('Check line '+(i+1)+' · Use A: or B: and up to 450 characters.')
  const who=Number(match[1].toUpperCase()==='B')
  const choice=$(who?'Bengine':'engine').value
  const language=choice.match(/^(bn|hi)/)?.[0]||'en'
  const engine=language==='en'?choice:choice.endsWith('Classic')?'classic':'neural'
  $('play').textContent='Generating '+(i+1)+' of '+lines.length+'…'
  const response=await fetch('/speech',{method:'POST',body:JSON.stringify({text:match[2],language,engine,rate:+$('rate').value})})
  if(!response.ok)throw Error('Speech failed on line '+(i+1))
  const data=await response.json()
  const raw=new Int16Array(Uint8Array.from(atob(data.pcm),c=>c.charCodeAt(0)).buffer)
  if(!raw.length)throw Error('No speech on line '+(i+1))
  const samples=new Int16Array(Math.round(raw.length*22050/data.rate))
  for(let j=0;j<samples.length;j++){
   const k=j*data.rate/22050,n=Math.floor(k)
   samples[j]=raw[n]+((raw[n+1]??raw[n])-raw[n])*(k-n)
  }
  const start=total/22.05,end=(total+samples.length)/22.05
  turns.push({who,start,end})
  events.push({t:start,p:'',name:'Rest'})
  for(const {p,t} of data.events)if(t<=end-start)events.push({p,t:start+t,name:shape(p.replace(/[ˈˌː]/g,''))})
  events.push({t:end,p:'',name:'Rest'})
  parts.push(samples)
  total+=samples.length+(i<lines.length-1?5512:0)
 }
 const result=new Int16Array(total)
 parts.forEach((part,i)=>result.set(part,Math.round(turns[i].start*22.05)))
 return result
}
const stage=document.querySelector('article')
let background
$('bg').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 e.target.value=''
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12582912)return alert('Choose a PNG, JPEG or WebP up to 12 MB.')
 const img=new Image()
 img.src=URL.createObjectURL(file)
 try{await img.decode()}catch{URL.revokeObjectURL(img.src);return alert('Invalid image')}
 if(background)URL.revokeObjectURL(background)
 background=img.src
 stage.style.backgroundImage='url('+background+')'
 $('clear').hidden=false
}
$('clear').onclick=()=>{
 stage.style.backgroundImage=''
 URL.revokeObjectURL(background)
 background=null
 $('clear').hidden=true
}

const nodes=[$('left'),$('right')]
const spots=[{x:.26,y:.51},{x:.74,y:.51}]
const single={x:.5,y:.5}
const spot=i=>mode==='solo'?single:spots[i]
function layout(){
 nodes.forEach((el,i)=>{
  if(mode==='solo'&&i)return
  const key=i?'Bsize':'size'
  const percent=+$(key).value
  const svg=el.querySelector('svg:not([style*="display: none"]):not([style*="display:none"])')
  const box=svg?.viewBox.baseVal
  const limit=box?98*stage.clientHeight*box.width/(stage.clientWidth*box.height):98
  el.style.width=Math.min(98,limit,(mode==='solo'?74:48)*percent/100)+'%'
  $(key+'Value').value=percent+'%'+(parseFloat(el.style.width)+.1<(mode==='solo'?74:48)*percent/100?' · fitted':'')
  const point=spot(i)
  const w=el.offsetWidth/(2*stage.clientWidth),h=el.offsetHeight/(2*stage.clientHeight)
  point.x=Math.max(w,Math.min(1-w,point.x))
  point.y=Math.max(h,Math.min(1-h,point.y))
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
  spot(i).y=drag.startY+(e.clientY-drag.y)/stage.clientHeight
  layout()
 }
 el.onlostpointercapture=()=>drag=null
 el.onkeydown=e=>{
  if(!e.key.startsWith('Arrow'))return
  e.preventDefault()
  spot(i).x+=.015*((e.key==='ArrowRight')-(e.key==='ArrowLeft'))
  spot(i).y+=.015*((e.key==='ArrowDown')-(e.key==='ArrowUp'))
  layout()
 }
})
$('home').onclick=()=>{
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
 for(const el of document.querySelectorAll('aside select,aside input,aside textarea,#play,#seek,#clear'))el.disabled=value
}
function imageFrom(url){
 return new Promise((resolve,reject)=>{
  const img=new Image()
  img.onload=()=>resolve(img);img.onerror=reject;img.src=url
 })
}
async function inlineImage(url){
 const blob=await (await fetch(url)).blob()
 return new Promise((resolve,reject)=>{
  const reader=new FileReader()
  reader.onload=()=>resolve(reader.result)
  reader.onerror=reject
  reader.readAsDataURL(blob)
 })
}
async function paint(r){
 if(!trail.hidden)r.terrain.getContext('2d').drawImage(trail,0,0)
 const bg=r.bg,c=r.c,w=c.canvas.width,h=c.canvas.height
 const actors=await Promise.all(nodes.filter(n=>!n.hidden).sort((a,b)=>Number(a.style.zIndex)-Number(b.style.zIndex)).map(async n=>{
  const svg=Array.from(n.children).find(s=>s.style.display!=='none')
  const copy=svg.cloneNode(true)
  const box=svg.getBoundingClientRect(),bounds=stage.getBoundingClientRect()
  const width=box.width*w/stage.clientWidth,height=box.height*h/stage.clientHeight
  copy.setAttribute('width',Math.round(width))
  copy.setAttribute('height',Math.round(height))
  copy.removeAttribute('style')
  const art=copy.querySelector('image')
  if(art)art.setAttribute('href',r.images.get(art.getAttribute('href')))
  const mouth=copy.querySelector('[id$="animated"]')
  if(mouth)mouth.setAttribute('stroke',svg.id.endsWith('fox')?'#27233e':'#452333')
  const xml=new XMLSerializer().serializeToString(copy)
  const img=await imageFrom('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml))
  return {img,width,height,x:(box.left-bounds.left-stage.clientLeft)*w/stage.clientWidth,y:(box.top-bounds.top-stage.clientTop)*h/stage.clientHeight}
 }))
 c.fillStyle=r.gradient;c.fillRect(0,0,w,h)
 if(bg){
  const k=Math.max(w/bg.width,h/bg.height)
  c.drawImage(bg,(w-bg.width*k)/2,(h-bg.height*k)/2,bg.width*k,bg.height*k)
 }
 if(!trail.hidden)c.drawImage(r.terrain,0,0,w,h)
 for(const a of actors)c.drawImage(a.img,a.x,a.y,a.width,a.height)
}
function finishTake(){
 if(!take||take.done)return
 take.done=true
 $('record').disabled=true
 take.rec.stop()
}
async function beginTake(){
 if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)throw Error('Use a recent Chrome or Edge browser to record.')
 note.textContent='Preparing video…'
 const surface=document.createElement('canvas')
 surface.width=1160;surface.height=800
 const c=surface.getContext('2d'),gradient=c.createLinearGradient(0,0,980,980)
 gradient.addColorStop(0,'#c1f1e7');gradient.addColorStop(1,'#76cecc')
 const r={c,gradient,terrain:trail.cloneNode(false),images:new Map(),bg:background?await imageFrom(background):null}
 for(const el of stage.querySelectorAll('image[href]')){
  const url=el.getAttribute('href')
  r.images.set(url,await inlineImage(url))
 }
 await paint(r)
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
  if(saveMovie.href)URL.revokeObjectURL(saveMovie.href)
  const blob=new Blob(chunks,{type:rec.mimeType})
  const ext=mimeType.includes('mp4')?'mp4':'webm'
  saveMovie.href=URL.createObjectURL(blob)
  saveMovie.download='Chatter-'+Date.now()+'.'+ext
  saveMovie.textContent='↓ Download '+ext.toUpperCase()+' · '+(blob.size/1e6).toFixed(2)+' MB'
  saveMovie.hidden=false
  note.textContent='Recording ready. Save it before recording again or leaving this page.'
 }
 rec.start(1000)
 take=Object.assign(r,{rec,sound})
 saveMovie.hidden=true
 $('record').classList.add('live')
 $('record').textContent='■　Stop recording'
 async function capture(){
  if(r.done)return
  try{
   await paint(r)
   if(r.done)return
   note.textContent='Recording · '+pos.toFixed(1)+' / '+buffer.duration.toFixed(1)+' s'
   requestAnimationFrame(capture)
  }catch{r.failed=true;stop();finishTake()}
 }
 requestAnimationFrame(capture)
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
   const choice=$(prefix+'engine').value
   const language=choice.match(/^(bn|hi)/)?.[0]||'en'
   const engine=language==='en'?choice:choice.endsWith('Classic')?'classic':'neural'
   const text={en:'Hey there! Are you ready for an adventure?',hi:'नमस्ते! आप कैसे हैं?',bn:'নমস্কার! আপনি কেমন আছেন?'}[language]
   const response=await fetch('/speech',{method:'POST',body:JSON.stringify({text,engine,language,rate:+$('rate').value})})
   if(!response.ok)throw Error()
   const clip=await response.json()
   if(token!==previewId)return
   const data=new Int16Array(Uint8Array.from(atob(clip.pcm),c=>c.charCodeAt(0)).buffer)
   const audio=ctx.createBuffer(1,data.length,clip.rate)
   audio.copyToChannel(Float32Array.from(data,x=>x/32768),0)
   previewSource=ctx.createBufferSource()
   previewSource.buffer=audio
   previewSource.connect(ctx.destination)
   previewSource.onended=()=>{if(token===previewId){previewSource=null;button.textContent='▷ Preview voice'}}
   previewSource.start()
   button.textContent='■ Stop preview'
  }catch{if(token===previewId)button.textContent='Preview failed · Retry'}
 }
}

const trail=document.createElement('canvas')
trail.width=1160;trail.height=800
trail.style.cssText='position:absolute;inset:0;width:100%;height:100%;margin:0;pointer-events:none'
stage.prepend(trail)
const walking=()=>$('walk').checked&&$('motion').checked
const parkSpeed=337
let gait=null
function measureGait(){
 if(!walking()||!buffer)return null
 const scales=nodes.map(node=>{
  if(node.hidden)return 0
  const svg=Array.from(node.children).find(s=>s.style.display==='block'&&s.querySelector('.stride'))
  return svg?svg.getBoundingClientRect().width/stage.clientWidth*trail.width/340:0
 })
 const visible=scales.filter(Boolean)
 if(!visible.length)return null
 const duration=buffer.duration
 const cadence=Math.max(2.08,parkSpeed/(112*Math.min(...visible)))
 const intervals=Math.max(1,Math.ceil(duration*cadence-.35))
 const period=duration/intervals
 const time=Math.min(intervals,pos/period)+.5
 const step=Math.floor(time)
 const first=step===0,last=step===intervals
 const fraction=first?(time-.5)*2:last?(time-step)*2:time-step
 const u=Math.max(0,Math.min(1,fraction))
 const partial=first||last
 const progress=u*u*(3-2*u)
 return {scales,step,intervals,first,last,u,partial,progress,
  length:parkSpeed*period,scroll:parkSpeed*pos}
}
function stride(rig,index){
 const g=gait
 const active=g&&g.scales[index]&&pos>0&&pos<buffer.duration
 const u=active?g.u:0
 const lift=Math.sin(Math.PI*u)**2
 const weight=!active?0:g.first?g.progress:g.last?1-g.progress:1
 const bob=-6*lift*(active&&g.partial ? .55:1)
 const lean=active?2.5*Math.cos(Math.PI*(g.step+u))*weight:0
 if(active)rig.querySelector('.bounce').setAttribute('transform','translate(0 '+bob+') rotate('+lean+' 170 254)')
 rig.querySelector('.tail')?.setAttribute('transform','rotate('+(-4*lean)+' 134 257)')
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
  const x=hip+dx+side*16*spread,y=322+side*6-up*30
  const knee=(hip+x)*.5+6+up*23
  leg.querySelector('.leg').setAttribute('d','M'+hip+' '+(248+bob)+' L'+knee+' '+((y+248+bob)/2)+' L'+x+' '+y)
  leg.querySelector('.leg').setAttribute('stroke',i?'#28233c':'#544e70')
  leg.querySelector('.boot').setAttribute('transform','translate('+x+' '+y+') rotate('+(up*(26-48*u))+') scale(.88 1)')
  rig.querySelectorAll('.arm')[i].setAttribute('transform','rotate('+(-12*side+dx*.81)+' '+(i?225:115)+' 202)')
 })
}
function drawTrail(){
 trail.hidden=!!background||!walking()||!nodes.some(n=>!n.hidden&&Array.from(n.children).some(s=>s.style.display==='block'&&s.querySelector('.stride')))
 if(trail.hidden)return
 const scroll=gait?.scroll||0
 const c=trail.getContext('2d')
 const sky=c.createLinearGradient(0,0,0,600)
 sky.addColorStop(0,'#90d9ff');sky.addColorStop(1,'#fff8ca')
 c.fillStyle=sky;c.fillRect(0,0,1160,800)
 function oval(x,y,w,h,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill()
 }
 oval(940,127,68,68,'#ffdf74')
 for(let x=-300-scroll*25/parkSpeed%440;x<1500;x+=440)oval(x,540,340,210,'#82ccb5')
 c.fillStyle='#a8d878';c.fillRect(0,510,1160,290)
 for(let x=90-scroll*78/parkSpeed%390;x<1360;x+=390){
  c.fillStyle='#906044';c.fillRect(x-12,330,24,218)
  oval(x,305,95,122,'#399d80');oval(x-31,262,70,86,'#60bc78')
  oval(x+28,324,12,12,'#ff9777');oval(x-25,273,12,12,'#ff9777')
 }
 c.fillStyle='#f8ce92';c.fillRect(0,585,1160,171)
 for(let x=-scroll%192;x<1350;x+=192){
  oval(x,695,32,6,'#eab47b');oval(x+95,622,22,4,'#ffedbb')
  oval(x+72,776,9,7,'#fffdf1');oval(x,562,7,6,'#fff6a2')
 }
}

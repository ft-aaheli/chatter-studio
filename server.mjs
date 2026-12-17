import {englishReady,englishSpeech} from './english.mjs'
import {neural} from './neural.mjs'
import {execFileSync} from 'node:child_process'
import http from 'node:http'
import {readFileSync} from 'node:fs'
import init from '@echogarden/espeak-ng-emscripten'
const voice=new (await init()).eSpeakNGWorker()
voice.set_voice('en-us')
// [vocal tract speed, additional pitch ratio, cadence, presence gain]
const styles=new Map([
 ['warm',[.855,.89,.97,1]],['deep',[.805,.85,.94,2]],
 ['leo',[1.075,1.04,1.02,-1]],['kit',[1.13,1.07,1.09,-2]],
 ['mia',[1.16,1.11,1.03,1]],['pip',[1.22,1.14,1.1,2]]
])
function styledSpeech(text,rate,style){
 const [speed,pitch,cadence,gain]=styles.get(style)
 const clip=JSON.parse(neural(text,Math.round(rate*cadence/speed),voice))
 const raw=Buffer.from(clip.pcm,'base64')
 const hz=Math.round(clip.rate*speed)
 const filter='asetrate='+hz+',aresample=22050,rubberband=pitch='+pitch+':formant=preserved:pitchq=quality,equalizer=f=2800:t=q:w=1:g='+gain+',alimiter=limit=0.94:level=false:latency=true'
 const pcm=execFileSync('ffmpeg',['-loglevel','error','-f','s16le','-ar','22050','-ac','1','-i','pipe:0','-af',filter,'-f','s16le','pipe:1'],{input:raw,maxBuffer:32000000,timeout:30000})
 if(!pcm.length)throw Error('Empty speech')
 for(const e of clip.events)e.t=Math.round(e.t*pcm.length/raw.length)
 return JSON.stringify({...clip,pcm:pcm.toString('base64')})
}
http.createServer(async(req,res)=>{
 try{
  if(req.url==='/hindi.woff2'){res.setHeader('Content-Type','font/woff2');res.end(readFileSync(new URL('./src/hindi.woff2',import.meta.url)));return}
  if(req.url==='/english-pack'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({ready:englishReady,nativeProsody:true}));return}
  if(req.url==='/speech' && req.method==='POST'){
   let body=''
   for await(const data of req){body+=data.toString('latin1');if(body.length>4000)throw Error()}
   const {text,rate,engine,language='en',mood='neutral',strength=0}=JSON.parse(Buffer.from(body,'latin1').toString())
   if(typeof text!=='string'||!text.trim()||text.length>450||!(rate>=100&&rate<=220))throw Error()
   res.setHeader('Content-Type','application/json')
   if(language!=='en'||!(engine==='neural'||styles.has(engine)||/^kokoro-(?:[ab][fm]_[a-z]+|leo|kit|mia|pip)$/.test(engine))){res.writeHead(400).end(JSON.stringify({error:'Choose an available English neural voice'}));return}
   if(voice.set_voice('en-us')!==0)throw Error()
   if(typeof engine==='string'&&engine.startsWith('kokoro-')){
    try{res.end(await englishSpeech(text,Number(rate),engine.slice(7),voice,mood,strength))}
    catch(error){console.error(error.message);res.writeHead(503).end()}
    return
   }
   if(styles.has(engine)){res.end(styledSpeech(text,rate,engine));return}
   res.end(neural(text,Math.round(rate),voice))
  }else{
   const file={'/':'index.html','/app.js':'app.js','/style.css':'style.css'}[req.url]
   if(typeof file!=='string'){res.writeHead(404).end();return}
   res.setHeader('Content-Type',file.endsWith('js')?'text/javascript':file.endsWith('css')?'text/css':'text/html')
   res.end(readFileSync(new URL('./src/'+file,import.meta.url)))
  }
 }catch{res.writeHead(400).end()}
}).listen(Number(process.env.PORT||3000),'127.0.0.1')

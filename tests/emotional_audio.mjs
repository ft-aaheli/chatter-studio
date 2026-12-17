import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const src=readFileSync('src/app.js','utf8')
const root=process.env.STUDIO_URL||'http://127.0.0.1:3000'
const {direction,speakLine}=Function('fetch','$',src.slice(src.indexOf('const delivery='),src.indexOf('for(const prefix',src.indexOf('function express(')))+';return {direction,speakLine}')( (url,opts)=>fetch(root+url,opts),id=>({value:id==='rate'?155:85}))
const engines=process.argv.slice(2)
const clips=[]
for(const engine of engines.length?engines:['classic']){
 for(const mood of ['neutral','angry','excited','sad','happy']){
  const style=direction('['+mood+'] '+'You did it again!','',1)
  const clip=await speakLine(style,engine,'en',1)
  const {samples,rate,events,lead}=clip
  const ms=samples.length*1000/rate
  console.log(engine,mood,Math.round(ms),lead,events.length)
  assert(events.every(({t},i)=>t>=0&&t<=ms+1&&(!i||events[i-1].t<=t)))
  assert(samples.some(x=>Math.abs(x)>1000))
  clips.push(Buffer.from(samples.buffer,samples.byteOffset,samples.byteLength),Buffer.alloc(Math.round(rate*.42)*2))
 }
}
if(process.env.PCM)writeFileSync(process.env.PCM,Buffer.concat(clips))

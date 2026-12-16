import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const src=readFileSync('src/app.js','utf8')
const {express,delivery}=Function(src.slice(src.indexOf('const delivery='),src.indexOf('for(const prefix',src.indexOf('function express(')))+';return {express,delivery}')()
const clip=await (await fetch('http://127.0.0.1:3000/speech',{method:'POST',body:JSON.stringify({text:'We made it all the way home.',engine:'classic',rate:155})})).json()
for(const [mood,[,curve,gain]] of Object.entries(delivery)){
 const input=structuredClone(clip)
 const result=express(input,{strength:mood==='neutral'?0:1,curve,gain})
 const duration=result.length*1000/input.rate
 assert(input.events.every(({t},i)=>t>=0&&t<=duration&&(!i||t>=input.events[i-1].t)))
 assert(result.some(x=>x!==0))
 assert.equal(Buffer.from(result.buffer,0,result.byteLength).toString('base64')===clip.pcm,mood==='neutral')
 console.log(mood,Math.round(duration),'ms',result.filter(v=>Math.abs(v)>=32767).length,'clipped')
}

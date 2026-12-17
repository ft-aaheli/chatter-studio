import assert from 'node:assert/strict'
import {cloud} from '../cloud-voices.mjs'
process.env.ELEVENLABS_API_KEY='test-only'
process.env.ELEVENLABS_VOICE_A='example_voice'
let calls=0
global.fetch=async(url,opts)=>{
 calls++
 const input=JSON.parse(opts.body)
 assert.equal(input.model_id,'eleven_v3')
 assert.equal(input.text,'[excited] Hi!')
 return {ok:true,json:async()=>({audio_base64:'AAAA',alignment:{characters:['H','i','!'],character_start_times_seconds:[0,.1,.2]}})}
}
const headers={host:'localhost:3000',origin:'http://localhost:3000','x-studio':'speech'}
const req={method:'POST',headers,setEncoding(){},async *[Symbol.asyncIterator](){yield JSON.stringify({slot:0,text:'Hi!',mood:'excited',rate:155})}}
const res={writeHead(code){this.code=code},end(body){this.data=JSON.parse(body)}}
await cloud(req,res)
assert.equal(res.code,200)
assert.equal(res.data.events[1].t,100)
headers.origin='https://unrelated.example'
await cloud(req,res)
assert.equal(res.code,403)
assert.equal(calls,1)
console.log('Mock provider timing and origin checks passed')

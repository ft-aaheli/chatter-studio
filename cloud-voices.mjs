// Personal localhost use only. Secrets stay on the server.
import {readFileSync} from 'node:fs'
function credentials(){
 try{return JSON.parse(readFileSync('/dev/shm/chatter-eleven.json','utf8'))}catch{}
 const env=process.env
 return {key:env.ELEVENLABS_API_KEY,voices:[env.ELEVENLABS_VOICE_A,env.ELEVENLABS_VOICE_B]}
}
const cues={neutral:'',happy:'[happily]',sad:'[sad]',angry:'[angry]',excited:'[excited]',calm:'[calmly]',surprised:'[surprised]',curious:'[curious]'}
export async function cloud(req,res){
 const send=(code,obj)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
 const {key,voices}=credentials()
 const available=voices.map(v=>!!key&&typeof v==='string'&&/^[a-zA-Z0-9_-]{8,80}$/.test(v))
 if(req.method==='GET')return send(200,{available})
 const host=req.headers.host
 if(req.method!=='POST'||! /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)||req.headers.origin!=='http://'+host||req.headers['x-studio']!=='speech')return send(403,{error:'Use the local studio address.'})
 try{
  let body=''
  req.setEncoding('utf8')
  for await(const chunk of req){body+=chunk;if(body.length>3000)return send(413,{error:'Line too long'})}
  const {text,slot,mood,rate}=JSON.parse(body)
  if(![0,1].includes(slot)||!available[slot]||typeof text!=='string'||!text.trim()||text.length>450||!Object.hasOwn(cues,mood)||!Number.isFinite(rate))return send(400,{error:'Check voice settings or dialogue.'})
  const response=await fetch('https://api.elevenlabs.io/v1/text-to-speech/'+voices[slot]+'/with-timestamps?output_format=pcm_22050',{
   method:'POST',redirect:'error',signal:AbortSignal.timeout(90000),
   headers:{'xi-api-key':key,'Content-Type':'application/json'},
   body:JSON.stringify({model_id:'eleven_v3',text:[cues[mood],text].filter(Boolean).join(' '),voice_settings:{stability:.5,speed:Math.max(.7,Math.min(1.2,rate/155))}})
  })
  if(!response.ok)return send(502,{error:'ElevenLabs returned '+response.status+'. Check your key, voice ID and quota.'})
  const data=await response.json()
  const alignment=data.normalized_alignment||data.alignment
  if(!data.audio_base64||!alignment?.characters?.length||!alignment.character_start_times_seconds)throw Error()
  const events=[]
  let tag=false
  alignment.characters.forEach((char,i)=>{
   if(char==='[')tag=true
   if(!tag)events.push({t:Math.round(alignment.character_start_times_seconds[i]*1000),p:/[\p{L}\p{N}]/u.test(char)?char.toLowerCase():''})
   if(char===']')tag=false
  })
  send(200,{pcm:data.audio_base64,rate:22050,events})
 }catch{send(502,{error:'ElevenLabs audio or timing unavailable. Select a local voice to continue.'})}
}

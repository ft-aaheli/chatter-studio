import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const models=new URL('./models/english/',import.meta.url)
export const englishReady=['model_quantized.onnx','tokenizer.json',...['am_michael','am_fenrir','am_puck','am_echo','bm_george','af_heart','af_bella','af_sky','af_nicole','bf_emma'].map(n=>n+'.bin')].every(n=>existsSync(new URL(n,models)))
export const hindiProfiles=['hf_alpha','hf_beta','hm_omega','hm_psi'].filter(name=>englishReady&&existsSync(new URL(name+'.bin',models)))
let worker,queue=[]
function launch(){
 const child=spawn('python3',['-u',fileURLToPath(new URL('./english.py',import.meta.url))],{stdio:['pipe','pipe','inherit']})
 worker=child
 function abort(err){
  if(worker!==child)return
  worker=null
  child.kill()
  for(const item of queue.splice(0)){clearTimeout(item.timer);item.reject(err)}
 }
 child.on('error',abort)
 child.stdin.on('error',abort)
 child.on('exit',()=>abort(Error('English voice worker stopped')))
 createInterface({input:child.stdout}).on('line',line=>{
  if(worker!==child)return
  const item=queue.shift()
  if(!item)return
  clearTimeout(item.timer)
  if(line.startsWith('ERROR'))item.reject(Error(line))
  else item.resolve(line)
 })
 child.abort=abort
 return child
}
// Keep a single model in RAM. Each sentence retains its own punctuation.
export function englishSpeech(text,rate,engine,voice,mood='neutral',strength=0){
 if(!englishReady)throw Error('Install the English voice pack first')
 const hindi=hindiProfiles.includes(engine)
 if(hindi)text=text.normalize('NFC').replace(/[।॥]+/g,'. ').replace(/[०-९]/g,d=>String(d.charCodeAt(0)-0x966))
 const british=['bm_george','bf_emma'].includes(engine)
 if(voice.set_voice(hindi?'hi':british?'en':'en-us')!==0)throw Error('Speech phonemizer unavailable')
 const lines=[]
 let phones=[]
 function flush(mark){
  if(phones.length)lines.push([...phones,mark])
  phones=[]
 }
 for(const {segment} of new Intl.Segmenter(hindi?'hi':'en',{granularity:'sentence'}).segment(text)){
  const sentence=segment.trim().replace(/[’‘]/g,"'").replace(/(?<=\d),(?=\d{3}\b)/g,'').replace(/[–—]/g,', ')
  for(const part of sentence.split(/([,;:]\s+)/)){
   if(/^[,;:]/.test(part)){if(phones.length)phones.push(part[0]);continue}
   if(!part.trim())continue
   voice.synthesize(part,(_,marks)=>{
    for(const e of marks){
     if(e.type==='word'){
      if(phones.length>145)flush(',')
      if(phones.length&&phones.at(-1)!==' ')phones.push(' ')
     }else if(e.type==='phoneme'&&e.id)phones.push(e.id)
    }
   })
  }
  flush(sentence.match(/[!?](?=["”']*$)/)?.[0]||'.')
 }
 if(!lines.length||queue.length>=12)throw Error('Empty speech or voice queue full')
 const child=worker||launch()
 return new Promise((resolve,reject)=>{
  queue.push({resolve,reject,timer:setTimeout(()=>child.abort(Error('Voice timeout')),180000)})
  child.stdin.write(JSON.stringify({lines,rate,engine,mood,strength})+'\n')
 })
}

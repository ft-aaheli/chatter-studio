import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
export function neural(text,rate,voice){
 const lines=[]
 for(const {segment} of new Intl.Segmenter('en',{granularity:'sentence'}).segment(text)){
  let phones=[],space=false
  function flush(end){
   if(phones.length)lines.push([...phones,end])
   phones=[];space=false
  }
  for(const piece of segment.trim().split(/([,;:])/)){
   if(!piece.trim())continue
   if(/^[,;:]$/.test(piece)){phones.push(piece);space=true;continue}
   voice.synthesize(piece,(_,events)=>{
    for(const e of events){
     if(e.type==='word'){
      if(phones.length>95)flush(',')
      space=!!phones.length
     }else if(e.type==='phoneme'&&e.id){
      if(space)phones.push(' ')
      space=false
      phones.push(e.id)
     }
    }
   })
  }
  flush(segment.trim().match(/[!?]$/)?.[0]||'.')
 }
 if(!lines.length)throw Error('Empty script')
 return execFileSync('python3',[fileURLToPath(new URL('neural.py',import.meta.url)),String(rate)],{input:JSON.stringify(lines),maxBuffer:24000000,timeout:90000,stdio:['pipe','pipe','pipe']})
}

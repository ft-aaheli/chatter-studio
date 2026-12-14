import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
export function neural(text,rate,voice,language='en'){
 const lines=[]
 for(const {segment} of new Intl.Segmenter(language,{granularity:'sentence'}).segment(text)){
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
      // Approximate phones missing in the US training set while keeping one timing mark per sound.
      const adapted=e.id.replace(/[ʈ]/g,'t').replace(/ɖ/g,'d').replace(/[ɳɲ]/g,'n')
       .replace(/[ɾɽr]/g,'ɹ').replace(/ʋ/g,'v').replace(/ʂ/g,'ʃ').replace(/[ɦʰ]/g,'h')
       .replace(/[̪̃]/g,'').replace(/a/g,'ɑ').replace(/g/g,'ɡ')
      phones.push(language==='en'?e.id:adapted)
     }
    }
   })
  }
  flush(segment.trim().match(/[!?]$/)?.[0]||'.')
 }
 if(!lines.length)throw Error('Empty script')
 return execFileSync('python3',[fileURLToPath(new URL('neural.py',import.meta.url)),String(rate)],{input:JSON.stringify(lines),maxBuffer:24000000,timeout:90000,stdio:['pipe','pipe','pipe']})
}

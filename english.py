"""Local Kokoro inference. Keep the same duration units for lip sync and audio."""
import base64, json, sys, traceback
from pathlib import Path
import numpy as np
import onnxruntime as ort

root = Path(__file__).resolve().parent/'models'/'english'
vocab = json.loads((root/'tokenizer.json').read_text(encoding='utf8'))['model']['vocab']
profiles = {p.stem: np.fromfile(p, '<f4').reshape(-1,256) for p in root.glob('*.bin')}
for name, a, b, mix in [('leo','am_puck','am_echo',.25), ('kit','am_puck','af_sky',.3),
                        ('mia','af_bella','af_sky',.4), ('pip','af_sky','af_heart',.25)]:
    profiles[name] = profiles[a]*(1-mix) + profiles[b]*mix

def symbols(phone, uk):
    for a,b in [('aɪ','I'),('aʊ','W'),('eɪ','A'),('ɔɪ','Y'),('oʊ','O'),('əʊ','Q'),
                ('dʒ','ʤ'),('tʃ','ʧ'),('ɚ','əɹ'),('ɐ','ə'),('əl','ᵊl'),('r','ɹ'),('g','ɡ')]:
        phone=phone.replace(a,b)
    if not uk:
        phone=phone.replace('ɜːɹ','ɜɹ').replace('ɜː','ɜɹ').replace('ː','')
    return phone

def synth(lines, engine, rate):
    speed=np.array([max(.72,min(1.36,rate/155))],np.float32)
    chunks, events, offset = [], [], 0
    for line in lines:
        ids,marks=[],[]
        for phone in line:
            tokens=[vocab[s] for s in symbols(phone,engine.startswith('b')) if s in vocab]
            if tokens:
                if phone!=' ':
                    marks.append((len(ids)+1,'' if phone in '.,!?;:' else phone))
                ids.extend(tokens)
        if not 1<=len(ids)<=510:
            raise ValueError('Please split this sentence')
        style=profiles[engine][len(ids)-1:len(ids)]
        audio,ticks=session.run(outputs,dict(input_ids=np.array([[0,*ids,0]],np.int64),style=style,speed=speed))
        audio=audio.ravel()
        ticks=ticks.ravel()
        if len(ticks)!=len(ids)+2 or not np.isfinite(audio).all():
            raise ValueError('Invalid English audio or timing')
        starts=np.r_[0,np.cumsum(ticks)]*len(audio)/ticks.sum()
        # Keep quiet consonants and natural pauses, trimming model padding only.
        active=np.flatnonzero(np.abs(audio)>max(.0015,np.max(np.abs(audio))*.006))
        if not len(active):
            raise ValueError('Silent speech')
        lo=max(0,int(active[0])-2400)
        hi=min(len(audio),int(active[-1])+3360)
        starts=np.clip(starts-lo,0,hi-lo)
        audio=audio[lo:hi].copy()
        fade=min(120,len(audio)//2)
        if fade:
            audio[:fade]*=np.linspace(0,1,fade)
            audio[-fade:]*=np.linspace(1,0,fade)
        for i,phone in marks:
            events.append(dict(t=round(float(offset+starts[i])/24),p=phone))
        chunks.append(audio)
        offset+=len(audio)
    samples=np.concatenate(chunks)
    peak=max(.25,float(np.max(np.abs(samples))))
    pcm=(samples*(29000/peak)).astype('<i2')
    return dict(rate=24000,pcm=base64.b64encode(pcm).decode(),events=events)

def load():
    opts=ort.SessionOptions()
    opts.intra_op_num_threads=2
    opts.inter_op_num_threads=1
    opts.add_session_config_entry('session.intra_op.allow_spinning','0')
    # Expose the duration predictor of this pinned ONNX graph without an
    # extra onnx dependency or a second model file on the user's computer.
    raw=(root/'model_quantized.onnx').read_bytes()
    def varint(n):
        return bytes([n]) if n<128 else bytes([128+n%128])+varint(n>>7)
    def field(tag,data):
        return bytes([tag])+varint(len(data))+data
    if raw[24]!=58 or len(raw)!=92361116:
        raise ValueError('Unexpected Kokoro model version')
    size=sum((raw[25+i]&127)<<(7*i) for i in range(4))
    end=29+size
    tensor=b'\x08\x01'+field(18,field(10,b'')*2)
    extra=field(98,field(10,b'/encoder/Clip_output_0')+field(18,field(10,tensor)))
    graph=raw[:25]+varint(size+len(extra))+raw[29:end]+extra+raw[end:]
    return ort.InferenceSession(graph,opts,providers=['CPUExecutionProvider'])

if __name__=='__main__':
    session=load()
    outputs=[o.name for o in session.get_outputs()]
    for line in sys.stdin:
        try:
            print(json.dumps(synth(**json.loads(line))),flush=True)
        except Exception:
            traceback.print_exc()
            print('ERROR English synthesis failed',flush=True)

"""Local Kokoro inference. Keep the same duration units for lip sync and audio."""
import base64, json, sys, traceback
from pathlib import Path
import numpy as np
import onnxruntime as ort

root = Path(__file__).resolve().parent/'models'/'english'
vocab = json.loads((root/'tokenizer.json').read_text(encoding='utf8'))['model']['vocab']
profiles = {p.stem: np.fromfile(p, '<f4').reshape(-1,256) for p in root.glob('*.bin') if p.stem.startswith(('af_', 'am_', 'bf_', 'bm_'))}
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

# Pitch offsets in semitones. The model supplies its own base pitch and stress.
# Final values are stressed vowel length, punctuation duration, and loudness.
DELIVERY={
    'mysterious':([-0.45, -1.15, -1.65, -0.55, 0.65], 1.16, 1.36, 0.88),
    'stunned':([2.95, 1.9, 0.25, -1.25, 0.85], 1.26, 1.41, 1.04),
    'explaining':([0.15, 0.95, 0.15, 0.7, -0.2, -1.15], 1.09, 1.11, 1),
    'dreaming':([0.2, 1.6, 0.65, 1.95, 0.8, 0.15], 1.2, 1.25, 0.92),
    'laughing':([1.3, 2.15, 0.65, 1.45, 0.3, -0.1], 1.08, 0.95, 1.04),

    'confused':([0.35, -1, 0.85, -0.55, 1.65], 1.16, 1.32, 0.97),
    'nervous':([0.35, 1.6, 0.15, 1.8, 0.3], 1.03, 1.27, 0.93),
    'scared':([2.4, 0.65, 2.3, 1.2, 1.85], 1.1, 1.26, 0.98),
    'embarrassed':([1.4, 0.15, 0.75, -0.8, -1.5], 1.08, 1.28, 0.87),
    'disappointed':([0.3, -0.4, -1.45, -1.1, -2.4], 1.18, 1.34, 0.9),
    'proud':([0.2, 1.1, 1.65, 0.7, -1.1], 1.19, 1.08, 1.05),
    'playful':([0.6, 2.35, -0.15, 1.75, 0.55], 1.08, 0.9, 1.04),
    'sarcastic':([0.15, 1.85, 0.6, -1.75, -1.35], 1.27, 1.19, 0.96),

    'celebration':([1, 3.3, 1.4, 2.4, 0.2], 1.14, 0.87, 1.08),
    'amazement':([0.4, 3.2, 2.1, 0.2, 1.2], 1.22, 1.22, 1.04),
    'thinking':([-0.4, -1, 0.4, -0.4, 0.45], 1.2, 1.43, 0.94),
    'pain':([3.4, 1.4, -0.7, -1.3], 1.09, 1.35, 1.05),
    'mistake':([2.5, 0.25, -0.8, 0.3, -1], 1.04, 1.16, 0.97),
    'realization':([-0.4, 2.8, 1.3, 0.7, -0.6], 1.13, 1.1, 1.05),
    'relief':([1.55, 0.3, -0.9, -0.45, -1.3], 1.18, 1.28, 0.94),
    'disgust':([1.6, -1.4, -0.6, -1.9], 1.21, 1.2, 0.97),
    'annoyance':([-1, 0.6, -0.5, 0.1, -2], 1.1, 0.92, 1.04),
    'sympathy':([0.6, 1, 0.2, -0.2, -0.7], 1.15, 1.26, 0.88),

    'neutral':([0,0],1,1,1),
    'happy':([0,1.6,.6,1.3,.3],1.06,.95,1.02),
    'curious':([0,1,.2,-.3,1.9,3.1],1.1,1.08,1),
    'surprised':([.8,3.5,1.7,.5,1.5],1.15,1.2,1.06),
    'excited':([.5,2.6,1.2,2.8,.4],1.12,.82,1.08),
    'confident':([.2,1.3,.4,.8,-.25,-1.8],1.14,.92,1.06),
    'serious':([-.55,-.9,-.6,-1.1,-1.95],1.12,1.4,.98),
    'skeptical':([.5,-1.25,-.45,.3,2.15,.45],1.23,1.26,.96),
    'worried':([.7,1.9,.35,1.65,.8,-.2],1.05,1.19,.92),
    'sad':([0,-.4,-1.2,-.7,-2.3],1.17,1.38,.82),
    'calm':([0,-.5,.1,-.9],1.06,1.18,.92),
    'angry':([.3,1.7,-.1,1.1,-2.6],1.21,.83,1.12)
}
def controls(mood,strength,marks,count):
    contour,stretch,pause,gain=DELIVERY[mood]
    rhythm=np.ones(count+2,np.float32)
    x=np.linspace(0,1,160)
    offsets=np.interp(x,np.linspace(0,1,len(contour)),contour)
    for i,phone in marks:
        if not phone:
            rhythm[i]=1+strength*(pause-1)
        elif 'ˈ' in phone:
            rhythm[min(count,i+1)]=1+strength*(stretch-1)
            if mood in ('excited','happy','angry','surprised'):
                offsets+=.8*np.exp(-((x-i/count)/.045)**2)
    melody=np.exp2(np.clip(offsets,-3,4)*strength/12).astype(np.float32)
    return dict(melody=melody.reshape(1,1,-1),rhythm=rhythm),1+strength*(gain-1)

def synth(lines, engine, rate, mood='neutral', strength=0):
    strength=max(0,min(1,float(strength)))
    if not isinstance(mood,str) or mood not in DELIVERY:
        print('Unknown emotion, using neutral delivery',file=sys.stderr,flush=True)
        mood,strength='neutral',0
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
        params,gain=controls(mood,strength,marks,len(ids))
        audio,ticks=session.run(outputs,dict(input_ids=np.array([[0,*ids,0]],np.int64),style=style,speed=speed,**params))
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
    scaled=samples*(29000/peak)*gain
    pcm=np.clip(scaled,-32500,32500).astype('<i2')
    return dict(nativeProsody=True,rate=24000,pcm=base64.b64encode(pcm).decode(),events=events)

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
    # Install controls in memory only. The offsets below are verified against
    # this exact quantized release and never used with a different graph.
    import hashlib
    if hashlib.sha256(raw).hexdigest()!='fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478':
        raise ValueError('Unsupported English model checksum')
    def input_tensor(name, rank):
        spec=b'\x08\x01'+field(18,field(10,b'')*rank)
        return field(90,field(10,name)+field(18,field(10,spec)))
    def node(op,inputs,out,attrs=b''):
        return field(10,b''.join(field(10,k) for k in inputs)+field(18,out)+field(26,out+b'_op')+field(34,op)+attrs)
    def control(graph,begin,finish,key,addition):
        producer=graph[begin:finish]
        assert producer.count(key)==1
        return graph[:begin]+producer.replace(key,b'X'+key[1:])+addition+graph[finish:]
    body=raw[29:end]
    f0=b'/decoder/decoder/Unsqueeze_output_0'
    base=b'X'+f0[1:]
    linear=field(42,field(10,b'mode')+field(34,b'linear')+varint(20*8)+varint(3))
    pitch=node(b'Shape',[base],b'pitch_dims')+node(b'Resize',[b'melody',b'',b'',b'pitch_dims'],b'pitch_scale',linear)
    body=control(body,636512,636652,f0,pitch+node(b'Mul',[base,b'pitch_scale'],f0))
    duration=b'/encoder/Div_output_0'
    body=control(body,576904,576994,duration,node(b'Mul',[b'X'+duration[1:],b'rhythm'],duration))
    body+=extra+input_tensor(b'melody',3)+input_tensor(b'rhythm',1)
    graph=raw[:25]+varint(len(body))+body+raw[end:]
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

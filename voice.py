"""Flite 2.x, CMU US Kal diphone voice. One isolated process per clip."""
import ctypes as c, sys, json, tempfile, wave, base64
P,S,F=c.c_void_p,c.c_char_p,c.c_float
lib=c.CDLL('libflite.so.1',mode=c.RTLD_GLOBAL)
model=sys.argv[2] if len(sys.argv)>2 and sys.argv[2] in ('rms','slt','awb') else 'kal16'
kal=c.CDLL(f'libflite_cmu_us_{model}.so.1')
def bind(fn,result,*args):
    fn.restype=result
    fn.argtypes=args
    return fn
lib.flite_init()
voice=bind(getattr(kal,f'register_cmu_us_{model}'),P,S)(None)
# cst_voice starts with name and features.
features=c.cast(voice,c.POINTER(P))[1]
bind(lib.flite_feat_set_float,None,P,S,F)(features,b'duration_stretch',155/int(sys.argv[1]))
utt=bind(lib.flite_synth_text,P,S,P)(sys.stdin.buffer.read(),voice)
if not utt: sys.exit(1)
seg=bind(lib.utt_relation,P,P,S)(utt,b'Segment')
item=bind(lib.relation_head,P,P)(seg)
ipa=dict(zip('pau aa ae ah ao aw ax ay ch dh eh er ey hh ih iy jh ng ow oy r sh th uh uw y zh'.split(),
             ['',*'ɑ æ ʌ ɔ aʊ ə aɪ tʃ ð ɛ ɝ eɪ h ɪ i dʒ ŋ oʊ ɔɪ ɹ ʃ θ ʊ u j ʒ'.split()]))
events=[]
t=0
while item:
    name=bind(lib.item_feat_string,S,P,S)(item,b'name').decode()
    events.append(dict(t=round(t*1000),p=ipa.get(name,name)))
    t=bind(lib.item_feat_float,F,P,S)(item,b'end')
    item=bind(lib.item_next,P,P)(item)
audio=bind(lib.utt_wave,P,P)(utt)
with tempfile.NamedTemporaryFile() as tmp:
    bind(lib.cst_wave_save_riff,c.c_int,P,S)(audio,tmp.name.encode())
    with wave.open(tmp.name) as w:
        print(json.dumps(dict(events=events,rate=w.getframerate(),pcm=base64.b64encode(w.readframes(w.getnframes())).decode())))

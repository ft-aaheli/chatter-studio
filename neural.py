"""Lessac medium inference with the system ONNX Runtime 1.21 C API."""
import ctypes as c, json, base64, sys
from pathlib import Path
import numpy as np
P,S,I=c.c_void_p,c.c_char_p,c.c_int
folder=Path(__file__).parent/'models'
lib=c.CDLL('libonnxruntime.so.1.21')
lib.OrtGetApiBase.restype=c.POINTER(P)
api=c.CFUNCTYPE(c.POINTER(P),I)(lib.OrtGetApiBase()[0])(21)
def call(index,*args):
    status=c.CFUNCTYPE(P,*[type(a) for a in args])(api[index])(*args)
    if status: raise RuntimeError(c.CFUNCTYPE(S,P)(api[2])(status))
def create(index,*args):
    obj=P()
    call(index,*args,c.pointer(obj))
    return obj
env=create(3,I(3),S(b'milo'))
opts=create(10)
call(24,opts,I(3))
session=create(7,env,S(bytes(folder/'timed.onnx')),opts)
cpu=create(69,I(1),I(0))
def tensor(a):
    return create(49,cpu,P(a.ctypes.data),c.c_size_t(a.nbytes),(c.c_int64*a.ndim)(*a.shape),c.c_size_t(a.ndim),I(1 if a.dtype==np.float32 else 7))
def infer(ids,rate):
    arrays=[np.array([ids],np.int64),np.array([len(ids)],np.int64),np.array([.55,155/rate,.55],np.float32)]
    out=(P*2)()
    call(9,session,P(),(S*3)(b'input',b'input_lengths',b'scales'),(P*3)(*map(tensor,arrays)),c.c_size_t(3),(S*2)(b'output',b'/Ceil_output_0'),c.c_size_t(2),out)
    for addr in out:
        info=create(65,P(addr))
        size=c.c_size_t()
        call(64,info,c.pointer(size))
        yield np.ctypeslib.as_array((c.c_float*size.value).from_address(create(51,P(addr)).value)).copy()
if __name__=='__main__':
    mapping=json.loads((folder/'voice.onnx.json').read_text())['phoneme_id_map']
    events=[]
    chunks=[]
    offset=0
    for line in json.load(sys.stdin):
        ids=[1,0]
        marks=[]
        for phoneme in line:
            if phoneme==' ':
                ids.extend([3,0])
                continue
            marks.append((len(ids),phoneme if phoneme not in ' .,!?;:' else ''))
            for symbol in phoneme:
                if symbol in mapping:
                    ids.extend(mapping[symbol]+[0])
        ids.append(2)
        audio,durations=infer(ids,int(sys.argv[1]))
        assert len(durations)==len(ids) and int(durations.sum())*256==len(audio)
        starts=np.cumsum(durations)*256
        for i,p in marks:
            events.append(dict(t=round(float(offset+starts[i-1])*1000/22050),p=p))
        chunks.extend([audio,np.zeros(2600,np.float32)])
        offset+=len(audio)+2600
    samples=np.concatenate(chunks)
    pcm=(samples*(29000/max(.1,float(np.max(abs(samples)))))).astype('<i2')
    print(json.dumps(dict(events=events,rate=22050,pcm=base64.b64encode(pcm).decode())))

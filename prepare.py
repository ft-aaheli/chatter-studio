"""Expose the Lessac VITS duration tensor as an extra ONNX graph output."""
from pathlib import Path
folder=Path(__file__).parent/'models'
raw=(folder/'voice.onnx').read_bytes()
# Specific to the pinned PyTorch export. GraphProto is field 7.
assert raw[18]==58 and b'/Ceil_output_0' in raw
def varint(n):
    return bytes([n]) if n<128 else bytes([128+n%128])+varint(n>>7)
def field(tag,data):
    return bytes([tag])+varint(len(data))+data
size=sum((raw[19+i]&127)<<(7*i) for i in range(4))
assert raw[19:23]==varint(size) and len(raw)>=23+size
tensor=b'\x08\x01'+field(18,field(10,b'')*3)
output=field(98,field(10,b'/Ceil_output_0')+field(18,field(10,tensor)))
end=23+size
(folder/'timed.onnx').write_bytes(raw[:19]+varint(size+len(output))+raw[23:end]+output+raw[end:])

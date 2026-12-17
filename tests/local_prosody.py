"""Test the same sentence and speed across moods, independent of the player."""
import base64, json, os, urllib.request
from array import array
url=os.getenv("STUDIO_URL","http://127.0.0.1:3000")
def generate(mood, intensity):
    payload=dict(engine='kokoro-am_michael',rate=155,text='Wait, is that really you?',mood=mood,strength=intensity)
    clip=json.load(urllib.request.urlopen(url+'/speech',json.dumps(payload).encode(),timeout=180))
    samples=array('h',base64.b64decode(clip['pcm']))
    times=[e['t'] for e in clip['events']]
    assert clip['nativeProsody'] and clip['rate']==24000
    assert times==sorted(times) and times[-1]<=len(samples)/24+1
    assert 2000<max(samples)<=32500
    return len(samples),times
normal=generate('neutral',0)
zero=generate('sad',0)
sad=generate('sad',1)
assert abs(normal[0]-zero[0])<2400
assert sad[0]>normal[0] and sad[1]!=normal[1]
print('Local neural timing and intensity passed',normal[0],zero[0],sad[0])

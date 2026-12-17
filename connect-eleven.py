"""Optional ElevenLabs connection for the local Chatter Studio Docker container."""
import subprocess, urllib.request, getpass, json, hashlib, re, tempfile, sys, time
from pathlib import Path
def docker(*args,data=None):
    return subprocess.check_output(['docker',*args],input=data)
name='chatter-studio'
secret='/dev/shm/chatter-eleven.json'
if '--disconnect' in sys.argv:
    docker('exec',name,'python3','-c','from pathlib import Path;Path("/dev/shm/chatter-eleven.json").unlink(missing_ok=True)')
    raise SystemExit('Session cleared. Reload Chatter Studio.')
bindings=json.loads(docker('inspect','--format','{{json .NetworkSettings.Ports}}',name)).get('3000/tcp')
if not bindings or any(x['HostIp'] not in ['127.0.0.1','::1'] for x in bindings):
    raise SystemExit('This connector needs a localhost-only Docker port.')
old=docker('exec',name,'cat','/app/server.mjs')
marker=b'http.createServer(async(req,res)=>{'
if marker not in old:raise SystemExit('Unrecognized server version. No changes made.')
url='https://raw.githubusercontent.com/ft-aaheli/chatter-studio/42a78a8f11eea7ecac0652c94f3dd7b546395819/cloud-voices.mjs'
module=urllib.request.urlopen(url,timeout=45).read()
if hashlib.sha256(module).hexdigest()!='201087eab38ab2a67022c4bb2b8204415e306f73cf4662b811329fedaffde556':
    raise SystemExit('Connector download did not validate.')
if b"'/cloud-voices'" not in old:
    path=Path('server-before-eleven-'+str(int(time.time()))+'.mjs')
    path.write_bytes(old)
    print('Container server backup saved to',path)
    with tempfile.TemporaryDirectory() as tmp:
        folder=Path(tmp)
        (folder/'cloud-voices.mjs').write_bytes(module)
        (folder/'server.mjs').write_bytes(old.replace(marker,marker+b"\n if(req.url==='/cloud-voices')return (await import('./cloud-voices.mjs')).cloud(req,res)",1))
        try:
            for file in ['cloud-voices.mjs','server.mjs']:
                docker('cp',str(folder/file),name+':/app/'+file)
                docker('exec',name,'node','--check','/app/'+file)
            docker('restart',name)
            for _ in range(30):
                try:
                    json.load(urllib.request.urlopen('http://127.0.0.1:3000/cloud-voices',timeout=2))
                    break
                except Exception:time.sleep(1)
            else:raise RuntimeError('Server did not start')
        except Exception:
            docker('cp',str(path),name+':/app/server.mjs')
            docker('restart',name)
            raise
print('Cloud voice preview and generation send text to ElevenLabs and may consume credits.')
voices=[input('Voice ID A: ').strip(),input('Voice ID B (optional): ').strip()]
if not voices[0] or any(v and not re.fullmatch(r'[A-Za-z0-9_-]{8,80}',v) for v in voices):
    raise SystemExit('Check the voice IDs.')
key=getpass.getpass('ElevenLabs API key (hidden): ').strip()
if not key:raise SystemExit('Key missing.')
docker('exec','-i',name,'python3','-c','import os,sys,tempfile; f=tempfile.NamedTemporaryFile(dir="/dev/shm",delete=False); f.write(sys.stdin.buffer.read()); f.close(); os.replace(f.name,"/dev/shm/chatter-eleven.json")',data=json.dumps(dict(key=key,voices=voices)).encode())
print('Reload the studio and choose ElevenLabs v3 in Voice & language. Reconnect after a container restart.')

"""Run from an existing Chatter Studio English-pack project with Docker running."""
from pathlib import Path
import hashlib,json,shutil,subprocess,time,urllib.request
base='https://raw.githubusercontent.com/ft-aaheli/chatter-studio/5afc996c9aaf30a36703edd4abc662c3c7b19ae5/'
hub='https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231/voices/'
hashes={'src/app.js': '97b5e368a62a32c8338d7c7a2469b0da370900b9b2c1aff8cc5a347b24342aff',
 'english.mjs': '75055bc64114e68d9eb355115126714bac7d487a9d81edfa7647f95a7c28b6a2',
 'english.py': 'a0f200fa4157e3945b870cd0aab08dfd21dbed0eaec32d6b3e1f1ed82ed6be16',
 'src/hindi.woff2': '37afb78ada75e0658ba48911adfd683c8ac98a3d55b32cb399f31ee57e86eb39',
 'src/OFL-hindi.txt': 'a216f6f8d85c7228093e0ee5e258d9d377e6671f68acb4db1930b29583d0f331',
 'models/english/hf_alpha.bin': '040be6a4425411cc01fda5fd06693c76bfa78572632852bc8cda9c99232ffb56',
 'models/english/hf_beta.bin': 'cd83ae0bb9b2e4e4fb92b4973bd8d1822ca0036d3c498bf4fc89aa8e33917cc7',
 'models/english/hm_omega.bin': 'b02d9222d9ed00ce26b302173a862c2c93f96cc40b5c422b8d14910b9ff34137',
 'models/english/hm_psi.bin': '644daf88ba8aeb7bd08950bbdcd4453bb280864e49dc4df93fabc6be32e03f37'}
container='chatter-studio'
def docker(*args):
    return subprocess.check_output(['docker',*map(str,args)])
def patch(data):
    s=data.decode('utf-8-sig')
    if "from './english.mjs'" not in s:raise RuntimeError('Install the English voice pack first.')
    s=''.join(line for line in s.splitlines(True) if "if(req.url==='/cloud-voices')" not in line)
    s=s.replace("const {text,rate,engine,language='en'}","const {text,rate,engine,language='en',mood='neutral',strength=0}")
    s=s.replace('engine.slice(7),voice)','engine.slice(7),voice,mood,strength)')
    s=s.replace('{ready:englishReady}', '{ready:englishReady,nativeProsody:true}')
    s=s.replace('import {englishReady,englishSpeech}', 'import {englishReady,englishSpeech,hindiProfiles}')
    s=s.replace('{ready:englishReady,nativeProsody:true}', '{ready:englishReady,nativeProsody:true,hindiProfiles}')
    if "'/hindi.woff2'" not in s:
        s=s.replace("if(req.url==='/english-pack')","""if(req.url==='/hindi.woff2'){res.setHeader('Content-Type','font/woff2');res.end(readFileSync(new URL('./src/hindi.woff2',import.meta.url)));return}
  if(req.url==='/english-pack')""",1)
    if 'const hindiVoice=' not in s:
        s=s.replace("if(language!=='en'){","""const hindiVoice=typeof engine==='string'&&/^kokoro-h[fm]_/.test(engine)
   if(hindiVoice&&(language!=='hi'||!hindiProfiles.includes(engine.slice(7)))){res.writeHead(400).end();return}
   if(language!=='en'&&!hindiVoice){""",1)
    if not all(t in s for t in ['voice,mood,strength)',"mood='neutral'",'const hindiVoice=',"'/hindi.woff2'",'englishSpeech,hindiProfiles','nativeProsody:true,hindiProfiles']):
        raise RuntimeError('Unsupported server layout. No changes installed.')
    return s.encode()
def fetch(path,sha):
    if Path(path).is_file():
        data=Path(path).read_bytes()
        if hashlib.sha256(data).hexdigest()==sha:return data
    url=hub+Path(path).name if path.endswith('.bin') else base+path
    print('Downloading',path,flush=True)
    for i in range(3):
        try:
            with urllib.request.urlopen(url,timeout=90) as r:data=r.read()
            if hashlib.sha256(data).hexdigest()!=sha:raise ValueError('Checksum mismatch for '+path)
            return data
        except OSError:
            if i==2:raise
            time.sleep(2)
def update():
    paths=[*hashes,'server.mjs']
    if not all(Path(p).is_file() for p in ['server.mjs','english.py','english.mjs','src/app.js']):raise SystemExit('Run from the Chatter Studio folder with the English pack installed.')
    model=docker('exec',container,'sha256sum','/app/models/english/model_quantized.onnx').split()[0]
    if model!=b'fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478':raise SystemExit('Requires the original Kokoro model.')
    backup=Path('hindi-backup-'+time.strftime('%Y%m%d-%H%M%S'))
    backup.mkdir()
    print('Backup:',backup)
    for path in paths:
        for side in ('host','container','new'):
            (backup/side/path).parent.mkdir(exist_ok=True,parents=True)
        if Path(path).is_file():shutil.copyfile(path,backup/'host'/path)
        if subprocess.run(['docker','exec',container,'test','-f','/app/'+path]).returncode==0:
            docker('cp',container+':/app/'+path,backup/'container'/path)
    host=patch(Path('server.mjs').read_bytes())
    (backup/'new/server.mjs').write_bytes(patch((backup/'container/server.mjs').read_bytes()))
    for path,sha in hashes.items():(backup/'new'/path).write_bytes(fetch(path,sha))
    try:
        for path in paths:docker('cp',backup/'new'/path,container+':/app/'+path)
        docker('exec',container,'node','--check','/app/server.mjs')
        docker('restart',container)
        url='http://127.0.0.1:3000'
        for _ in range(45):
            try:
                with urllib.request.urlopen(url+'/english-pack',timeout=3) as r:
                    if len(json.load(r).get('hindiProfiles',[]))==4:break
            except OSError:pass
            time.sleep(1)
        else:raise RuntimeError('Hindi profiles not detected')
        for voice in ('hf_alpha','hm_omega'):
            print('Checking voice and lip timings for',voice,flush=True)
            data=json.dumps(dict(engine='kokoro-'+voice,language='hi',text='नमस्ते!',rate=155)).encode()
            with urllib.request.urlopen(url+'/speech',data,timeout=210) as r:
                clip=json.load(r)
                if not (clip.get('nativeProsody') and clip.get('pcm') and clip.get('events')):raise RuntimeError('Hindi speech check failed')
        for path in hashes:
            Path(path).parent.mkdir(parents=True,exist_ok=True)
            shutil.copyfile(backup/'new'/path,path)
        Path('server.mjs').write_bytes(host)
    except Exception:
        for path in paths:
            for side in ('container','host'):
                old=backup/side/path
                if side=='container':
                    if old.exists():docker('cp',old,container+':/app/'+path)
                    else:docker('exec',container,'rm','-f','/app/'+path)
                elif old.exists():shutil.copyfile(old,path)
                elif Path(path).exists() and Path(path).read_bytes()==(backup/'new'/path).read_bytes():Path(path).unlink()
        docker('restart',container)
        raise
    print('Offline 3.5 installed. Press Ctrl+F5, then select Hindi under Voice & language.')
if __name__=='__main__':update()

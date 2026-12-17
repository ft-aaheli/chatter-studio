"""Update an English-pack Docker project to Chatter Studio 3.4."""
from pathlib import Path
import hashlib,json,shutil,subprocess,time,urllib.request
base='https://raw.githubusercontent.com/ft-aaheli/chatter-studio/a55482ac7ba1e417fc425ff93991dc026aa3f5fa/'
hashes={
 'src/app.js':'e88cd4a1132da2dffe92c6f72c08c38e26c958ac2a04e0aac5a7090ebb320f27',
 'english.mjs':'f9c114c3d255f545b62412154964fe65d20058c541d0ee94e222cd0a88a75ea8',
 'english.py':'59876f455531a9f39b9d89c15d0696959ff8d39da91f2371ab5f2d962913394c'}
container='chatter-studio'
def docker(*args):
    return subprocess.check_output(['docker',*map(str,args)])
def patch(data):
    s=data.decode('utf-8-sig')
    if "from './english.mjs'" not in s:raise RuntimeError('Install the free English pack first.')
    s=''.join(line for line in s.splitlines(True) if "if(req.url==='/cloud-voices')" not in line)
    s=s.replace("const {text,rate,engine,language='en'}","const {text,rate,engine,language='en',mood='neutral',strength=0}")
    s=s.replace('engine.slice(7),voice)','engine.slice(7),voice,mood,strength)')
    s=s.replace('{ready:englishReady}', '{ready:englishReady,nativeProsody:true}')
    if 'voice,mood,strength)' not in s or "mood='neutral'" not in s or 'cloud-voices' in s:
        raise RuntimeError('Unsupported server layout. Nothing installed.')
    return s.encode()
def update():
    paths=[*hashes,'server.mjs']
    if not all(Path(p).is_file() for p in paths):raise SystemExit('Run from the Chatter Studio folder with the English voice pack installed.')
    model=docker('exec',container,'sha256sum','/app/models/english/model_quantized.onnx').split()[0]
    if model!=b'fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478':
        raise SystemExit('This update needs the original Kokoro English voice pack.')
    backup=Path('offline-backup-'+time.strftime('%Y%m%d-%H%M%S'))
    backup.mkdir()
    print('Backup:',backup)
    for path in paths:
        for side in ('host','container','new'):
            (backup/side/path).parent.mkdir(exist_ok=True,parents=True)
        shutil.copyfile(path,backup/'host'/path)
        docker('cp',container+':/app/'+path,backup/'container'/path)
    host=patch(Path('server.mjs').read_bytes())
    (backup/'new/server.mjs').write_bytes(patch((backup/'container/server.mjs').read_bytes()))
    for path,expected in hashes.items():
        data=Path(path).read_bytes()
        if hashlib.sha256(data).hexdigest()!=expected:
            data=urllib.request.urlopen(base+path,timeout=60).read()
        if hashlib.sha256(data).hexdigest()!=expected:raise RuntimeError('Checksum mismatch for '+path)
        (backup/'new'/path).write_bytes(data)
    try:
        for path in paths:docker('cp',backup/'new'/path,container+':/app/'+path)
        docker('exec',container,'node','--check','/app/server.mjs')
        docker('restart',container)
        url='http://127.0.0.1:3000'
        for _ in range(45):
            try:
                with urllib.request.urlopen(url+'/english-pack',timeout=3) as r:
                    if json.load(r).get('nativeProsody'):break
            except OSError:pass
            time.sleep(1)
        else:raise RuntimeError('Local voice server unavailable')
        print('Checking local speech and mouth timings...')
        body=json.dumps(dict(engine='kokoro-am_michael',text='Ready?',rate=155,mood='curious',strength=.8)).encode()
        with urllib.request.urlopen(url+'/speech',body,timeout=180) as r:
            clip=json.load(r)
            if not (clip.get('nativeProsody') and clip.get('pcm') and clip.get('events')):raise RuntimeError('Local speech check failed')
        for path in hashes:shutil.copyfile(backup/'new'/path,path)
        Path('server.mjs').write_bytes(host)
    except Exception:
        for path in paths:
            docker('cp',backup/'container'/path,container+':/app/'+path)
            shutil.copyfile(backup/'host'/path,path)
        docker('restart',container)
        raise
    print('Offline 3.4 installed. Save your dialogue and press Ctrl+F5.')
if __name__=='__main__':update()

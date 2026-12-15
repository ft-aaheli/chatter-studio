"""Install the Chatter Studio 2.6 English voice pack into a running local Docker project."""
import hashlib, json, os, shutil, subprocess, time, urllib.request
from pathlib import Path

root = Path(__file__).resolve().parent
container = 'chatter-studio'
repo = 'https://raw.githubusercontent.com/ft-aaheli/chatter-studio/10f480a08240617eb7ad8a798b8d7166f58eb2b3/'
hub = 'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/'
hashes = {
    "src/app.js": "7016b3cb9095b6089526371315f9662a20c223403f28bb061acabd326ebd8b88",
    "english.mjs": "0937cdad135df04d3d18c3efe1786d47e87cfdd0a5b323b3106f5045045fa45b",
    "english.py": "2002464b63d8e9ee202d66c03be10d0a4b1538d4ae46aa0dd9e04f3aca7a7db7",
    "models/english/af_bella.bin": "f69d836209b78eb8c66e75e3cda491e26ea838a3674257e9d4e5703cbaf55c8b",
    "models/english/af_heart.bin": "d583ccff3cdca2f7fae535cb998ac07e9fcb90f09737b9a41fa2734ec44a8f0b",
    "models/english/af_nicole.bin": "cd2191ab31b914ed7b318416b0e4440fdf392ddad9106a060819aa600a64f59a",
    "models/english/af_sky.bin": "4435255c9744f3f31659e0d714ab7689bf65d9e77ec1cce060f083912614f0b9",
    "models/english/am_echo.bin": "3968b92c3c4cd1c4416dbded36c13eaa388a90d5788d02a13e4d781f5f8cf3c3",
    "models/english/am_fenrir.bin": "c27989f741f7ee34d273a39d8a595cc0837d35f5ced9a29b7cc162614616df43",
    "models/english/am_michael.bin": "1d1f21dd8da39c30705cd4c75d039d265e9bc4a2a93ed09bc9e1b1225eb95ba1",
    "models/english/am_puck.bin": "fcf73c989033e9233e0b98713eca600c8c74dcc1614b37009d5450ff4a2274a0",
    "models/english/bf_emma.bin": "669fe0647f9dd04fcab92f1439a40eeb4c8b4ab1f82e4996fe3d918ce4a63b73",
    "models/english/bm_george.bin": "c4b235a4c1f2cd3b939fed08b899ce9385638b763f7b73a59616c4fc9bd6c9bc",
    "models/english/model_quantized.onnx": "fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478",
    "models/english/tokenizer.json": "77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34"
}

def digest(p):
    with p.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()

def fetch(dest,url,checksum):
    if dest.is_file() and digest(dest)==checksum:
        return
    dest.parent.mkdir(parents=True,exist_ok=True)
    tmp=dest.with_suffix(dest.suffix+'.part')
    print('Downloading',dest.name,flush=True)
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url,timeout=150) as source,tmp.open('wb') as out:
                shutil.copyfileobj(source,out)
            if digest(tmp)!=checksum:
                raise ValueError('Checksum mismatch for '+dest.name)
            tmp.replace(dest)
            return
        except Exception:
            if attempt==2: raise
            time.sleep(2)

def docker(*args):
    subprocess.run(['docker',*map(str,args)],check=True)

def patch_server(source):
    if "from './english.mjs'" in source:
        return source
    route="if(req.url==='/speech'"
    styles='if(styles.has(engine))'
    if route not in source or styles not in source:
        raise ValueError('Unrecognized server.mjs. Your server has not been modified.')
    source="import {englishReady,englishSpeech} from './english.mjs'\n"+source
    source=source.replace(route,"""if(req.url==='/english-pack'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({ready:englishReady}));return}
  """+route,1)
    return source.replace(styles,"""if(typeof engine==='string'&&engine.startsWith('kokoro-')){
    try{res.end(await englishSpeech(text,Number(rate),engine.slice(7),voice))}
    catch(error){console.error(error.message);res.writeHead(503).end()}
    return
   }
   """+styles,1)

def main():
    os.chdir(root)
    docker('exec',container,'python3','-c','import numpy,onnxruntime')
    if not (root/'src/app.js').is_file(): raise ValueError('Run from the Chatter Studio folder')
    backup=root/('backup-english-'+time.strftime('%Y%m%d-%H%M%S'))
    backup.mkdir()
    stage=backup/'new'
    for path in ['server.mjs','src/app.js','english.mjs','english.py']:
        if Path(path).exists():
            old=backup/'host'/path
            old.parent.mkdir(parents=True,exist_ok=True)
            shutil.copy2(path,old)
    for path in ['server.mjs','src/app.js']:
        out=backup/'docker'/path
        out.parent.mkdir(parents=True,exist_ok=True)
        docker('cp',container+':/app/'+path,out)
    host=patch_server(Path('server.mjs').read_text(encoding='utf-8-sig'))
    live=patch_server((backup/'docker/server.mjs').read_text(encoding='utf-8-sig'))
    for path,checksum in hashes.items():
        if path.startswith('models/'):
            name=Path(path).name
            remote=('voices/' if name.endswith('.bin') else 'onnx/' if name.endswith('.onnx') else '')+name
            fetch(root/path,hub+remote,checksum)
        else:
            if Path(path).is_file() and digest(Path(path))==checksum:
                (stage/path).parent.mkdir(parents=True,exist_ok=True)
                shutil.copyfile(path,stage/path)
            else:
                try:
                    fetch(stage/path,repo+path,checksum)
                except OSError:
                    fetch(stage/path,repo.replace('10f480a08240617eb7ad8a798b8d7166f58eb2b3','walk-and-talk')+path,checksum)
    (stage/'server.mjs').write_text(live,encoding='utf8')
    docker('exec',container,'mkdir','-p','/app/models/english')
    docker('cp',str(root/'models/english')+os.sep+'.',container+':/app/models/english/')
    print('Testing model, please wait...',flush=True)
    try:
        for path in ['english.py','english.mjs','src/app.js','server.mjs']:
            docker('cp',stage/path,container+':/app/'+path)
        docker('exec',container,'node','--check','/app/server.mjs')
        docker('restart',container)
        for attempt in range(30):
            try:
                with urllib.request.urlopen('http://127.0.0.1:3000/english-pack',timeout=3) as r:
                    if json.load(r)['ready']: break
            except OSError: pass
            time.sleep(1)
        else: raise RuntimeError('Voice pack unavailable')
        test=json.dumps(dict(text='Ready?',engine='kokoro-am_michael',rate=155)).encode()
        with urllib.request.urlopen('http://127.0.0.1:3000/speech',test,timeout=180) as r:
            data=json.load(r)
            if data.get('rate')!=24000 or not data.get('events') or not data.get('pcm'):
                raise RuntimeError('English speech check failed')
        for path in ['english.py','english.mjs','src/app.js']:
            shutil.copyfile(stage/path,root/path)
        Path('server.mjs').write_text(host,encoding='utf8')
    except Exception:
        print('Restoring the previous server and player. Backup:',backup)
        for path in ['server.mjs','src/app.js']:
            docker('cp',backup/'docker'/path,container+':/app/'+path)
            shutil.copyfile(backup/'host'/path,root/path)
        docker('restart',container)
        raise
    print('SUCCESS - Chatter 2.6. Michael audio and lip timings verified. Backup:',backup)

if __name__=='__main__':
    main()

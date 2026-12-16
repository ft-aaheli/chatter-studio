"""Update the local player and running Docker copy without touching voice models."""
from pathlib import Path
import hashlib, subprocess, urllib.request, datetime

target = Path('src/app.js')
if not target.is_file():
    raise SystemExit('Run from the Chatter Studio project folder.')
def docker(*args):
    return subprocess.check_output(['docker', *args])
def digest(data):
    return hashlib.sha256(data).hexdigest()

remote = 'https://raw.githubusercontent.com/ft-aaheli/chatter-studio/e8f52863bc6a8f079b6762d89aec326d049af746/src/app.js'
expected = '344ca7091b871d8f96e2e8c66cfc120a163c97dc3ef3cfb876c3476579b14c34'
container = 'chatter-studio'
dest = container+':/app/src/app.js'
old = docker('exec',container,'cat','/app/src/app.js')
local = target.read_bytes()
if not all(b'addEnglishVoices' in data and b'renderDialogue' in data for data in (old,local)):
    raise SystemExit('This installer needs the English-pack compatible player. No changes made.')
with urllib.request.urlopen(remote,timeout=60) as response:
    player = response.read()
if digest(player)!=expected:
    raise SystemExit('Download verification failed. No changes made.')
if old==player and local==player:
    raise SystemExit('Already updated. Press Ctrl+F5 in Chatter Studio.')
backup=Path('player-backup-'+datetime.datetime.now().strftime('%Y%m%d-%H%M%S'))
backup.mkdir()
(backup/'local.js').write_bytes(local)
(backup/'container.js').write_bytes(old)
print('Backup saved in',backup)
try:
    target.write_bytes(player)
    docker('cp',str(target),dest)
    with urllib.request.urlopen('http://127.0.0.1:3000/app.js',timeout=15) as response:
        if digest(response.read())!=expected:
            raise RuntimeError('Server returned a different player.')
except Exception:
    target.write_bytes(local)
    docker('cp',str(backup/'container.js'),dest)
    raise
print('Voice emotion installed. Save your script and press Ctrl+F5 in Chatter Studio.')

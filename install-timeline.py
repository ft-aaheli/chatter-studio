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

remote = 'https://raw.githubusercontent.com/ft-aaheli/chatter-studio/42a78a8f11eea7ecac0652c94f3dd7b546395819/src/app.js'
expected = '019b3822247d51a023e21db850c0f8ca961281310c6259b1669b672f8ad217c6'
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
print('Timeline 3.3 installed. Save your script and press Ctrl+F5 in Chatter Studio.')

"""Re-voice the lesson videos with a natural Saudi narrator (ElevenLabs), from the original recordings.

Each caption of a lesson is spoken at its own cue; where the speech runs past the next cue the picture is held, and the
captions are retimed to the speech. The originals come from git (ORIG below), so running it again never stacks edits.
Results go to site/videos_voice/ (not tracked by git): the build uses them in place of site/videos, so `git pull` stays clean.

  python3 tools/video/revoice.py --sample          one lesson (ohmlaw) to listen to first, about 600 characters
  python3 tools/video/revoice.py --all             all lessons, about 20,000 characters
needs: ffmpeg, python3-numpy, python3-num2words; ELEVEN_API_KEY in the environment. The voice: ELEVEN_VOICE_ID if set,
else an instant clone of tools/video/voice_sample.mp3 (the narrator the owners chose), made once and kept in the account."""
import json, os, re, subprocess, sys, tempfile, time, urllib.error, urllib.parse, urllib.request
import numpy as np
from num2words import num2words

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ORIG = '7d95c9c4a7a28a5accb14007863952a98645eff1'      # the lesson videos before any re-voicing
OUT = os.path.join(ROOT, 'site', 'videos_voice')
SAMPLE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'voice_sample.mp3')   # the owners' chosen narrator (Orion, male)
FIXES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fixes.json'), encoding='utf-8'))
API = 'https://api.elevenlabs.io/v1'
SR = 44100
LETTERS = dict(A='إيه', B='بي', C='سي', D='دي', E='إي', F='إف', G='جي', H='إتش', I='آي', J='جيه', K='كيه', L='إل', M='إم', N='إن',
               O='أو', P='بي', Q='كيو', R='آر', S='إس', T='تي', U='يو', V='في', W='دبليو', X='إكس', Y='واي', Z='زد')
WORDS = {'MEASURE': 'ميجر', 'AUTOSET': 'أوتو سِت', 'Time/Div': 'تايم ديف', 'Volts/Div': 'فولتس ديف', 'True RMS': 'ترو آر إم إس',
         'AC Coupling': 'إيه سي كَبلِنغ', 'Coupling': 'كَبلِنغ', 'kHz': 'كيلوهيرتز', 'TDS': 'تي دي إس', 'COM': 'كوم', 'OL': 'أو إل', 'V': 'فولت'}

def num(s):
    if '.' in s:
        a, b = s.split('.')
        return f"{num2words(int(a), lang='ar')} فاصلة {' '.join(num2words(int(c), lang='ar') for c in b) if b.startswith('0') else num2words(int(b), lang='ar')}"
    return num2words(int(s), lang='ar')

def code(tok):   # 1N4007, BC140, M1: letters by name; short digit groups as a number, long ones digit by digit
    return ' '.join(LETTERS[g.upper()] if g.isalpha() else num2words(int(g), lang='ar') if len(g) <= 3 and g[0] != '0'
                    else ' '.join(num2words(int(c), lang='ar') for c in g) for g in re.findall(r'[A-Za-z]|\d+', tok))

def speech(text):   # what the narrator says; the captions keep the written form
    t = re.sub(r'\s*\((?=[^)]*[A-Za-z])[^)]*\)', '', text)
    for k in sorted(WORDS, key=len, reverse=True): t = re.sub(rf'(?<![A-Za-z]){re.escape(k)}(?![A-Za-z])', WORDS[k], t)
    t = re.sub(r'(?<![A-Za-z0-9])(?=[A-Za-z0-9]*[A-Za-z])(?=[A-Za-z0-9]*\d)[A-Za-z0-9]+(?![A-Za-z0-9])', lambda m: code(m[0]), t)
    t = re.sub(r'(?<![A-Za-z])[A-Z]{2,4}(?![A-Za-z])', lambda m: code(m[0]), t)
    t = re.sub(r'\d+(?:\.\d+)?', lambda m: num(m[0]), t)
    return re.sub(r'\s+', ' ', t).strip()

def cues(vtt_text):
    t = vtt_text.replace('\u200f', '')
    sec = lambda s: sum(float(x) * k for x, k in zip(s.split(':'), (3600, 60, 1)))
    return [(sec(a), sec(b), x.strip()) for a, b, x in re.findall(r'(\d\d:\d\d:\d\d\.\d+) --> (\d\d:\d\d:\d\d\.\d+)\n(.*?)(?:\n\n|\Z)', t, re.S)]

def stamp(s): return f'{int(s // 3600):02d}:{int(s % 3600 // 60):02d}:{s % 60:06.3f}'

def call(path, body=None, method=None):
    req = urllib.request.Request(API + path, data=json.dumps(body).encode() if body is not None else None, method=method or ('POST' if body is not None else 'GET'),
                                 headers={'xi-api-key': os.environ['ELEVEN_API_KEY'], 'content-type': 'application/json'})
    for k in range(4):
        try:
            with urllib.request.urlopen(req, timeout=120) as r: return r.read()
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors='replace')[:300]
            if e.code in (429, 500, 502, 503) and k < 3: time.sleep(5 * (k + 1)); continue
            sys.exit(f'ElevenLabs {e.code}: {msg}')

def voice_id():
    if os.environ.get('ELEVEN_VOICE_ID'): return os.environ['ELEVEN_VOICE_ID']
    mine = [v for v in json.loads(call('/voices')).get('voices', []) if v.get('name') == 'معلّق المعمل']   # added on an earlier run
    if mine: return mine[0]['voice_id']
    if os.path.exists(SAMPLE):                           # the narrator the owners chose: an instant clone from their sample
        bnd = 'vlab' + os.urandom(8).hex(); data = open(SAMPLE, 'rb').read()
        body = (f'--{bnd}\r\nContent-Disposition: form-data; name="name"\r\n\r\nمعلّق المعمل\r\n'
                f'--{bnd}\r\nContent-Disposition: form-data; name="files"; filename="voice_sample.mp3"\r\nContent-Type: audio/mpeg\r\n\r\n').encode() + data + f'\r\n--{bnd}--\r\n'.encode()
        req = urllib.request.Request(API + '/voices/add', data=body, method='POST', headers={'xi-api-key': os.environ['ELEVEN_API_KEY'], 'content-type': f'multipart/form-data; boundary={bnd}'})
        try:
            with urllib.request.urlopen(req, timeout=120) as r: v = json.loads(r.read())
        except urllib.error.HTTPError as e: sys.exit(f'ElevenLabs {e.code}: {e.read().decode(errors="replace")[:300]}')
        print('voice: معلّق المعمل (from tools/video/voice_sample.mp3)'); return v['voice_id']
    q = urllib.parse.urlencode({'language': 'ar', 'gender': 'male', 'accent': 'saudi', 'use_cases': 'narrative_story', 'page_size': 20, 'sort': 'usage_character_count_1y'})
    vs = json.loads(call('/shared-voices?' + q)).get('voices', []) or json.loads(call('/shared-voices?' + q.replace('&use_cases=narrative_story', ''))).get('voices', [])
    if not vs: sys.exit('No Saudi male voice found in the ElevenLabs library: set ELEVEN_VOICE_ID')
    v = vs[0]; print(f"voice: {v['name']} ({v.get('accent')}, {v.get('descriptive', '')})")
    return json.loads(call(f"/voices/add/{v['public_owner_id']}/{v['voice_id']}", {'new_name': 'معلّق المعمل'})).get('voice_id', v['voice_id'])

def tts(vid, text, prev, nxt):   # → mono float samples at SR; calm lesson pace
    mp3 = call(f'/text-to-speech/{vid}?output_format=mp3_44100_128', {'text': text, 'model_id': 'eleven_multilingual_v2', 'previous_text': prev, 'next_text': nxt,
               'voice_settings': {'stability': 0.5, 'similarity_boost': 0.8, 'style': 0.25, 'use_speaker_boost': True, 'speed': 0.9}})
    pcm = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', '-', '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'], input=mp3, capture_output=True, check=True).stdout
    return np.frombuffer(pcm, np.int16).astype(np.float32) / 32768

def lesson(name, vid):
    git = lambda p: subprocess.run(['git', '-C', ROOT, 'show', f'{ORIG}:site/videos/{p}'], capture_output=True, check=True).stdout
    C = cues(git(name + '.vtt').decode('utf-8')); fx = FIXES.get(name, {})
    C = [(a, b, fx.get(str(i), x)) for i, (a, b, x) in enumerate(C)]
    with tempfile.TemporaryDirectory() as tmp:
        src = os.path.join(tmp, 'in.mp4'); open(src, 'wb').write(git(name + '.mp4'))
        dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src], capture_output=True, text=True).stdout)
        said = [speech(x.replace('\n', ' ')) for _, _, x in C]
        clips = [tts(vid, s, said[i - 1] if i else '', said[i + 1] if i + 1 < len(said) else '') for i, s in enumerate(said)]
        bounds = [c[0] for c in C] + [dur]
        segs, audio, caps, t = [(0.0, bounds[0], bounds[0])], [], [], bounds[0]
        for i, (a, b, x) in enumerate(C):
            s0, s1, L = bounds[i], bounds[i + 1], len(clips[i]) / SR
            out_len = max(s1 - s0, L + 0.6)              # a breath between sentences
            segs.append((s0, s1, out_len)); audio.append((t, clips[i])); caps.append((t, t + L + 0.2, x)); t += out_len
        parts, maps = [], []
        for k, (s0, s1, L) in enumerate(segs):
            if s1 - s0 < 0.04: continue
            extra = max(0.0, L - (s1 - s0))
            parts.append(f'[0:v]trim={s0:.3f}:{s1:.3f},setpts=PTS-STARTPTS' + (f',tpad=stop_mode=clone:stop_duration={extra:.3f}' if extra > 0.01 else '') + f'[v{k}]'); maps.append(f'[v{k}]')
        track = np.zeros(int(t * SR) + SR, np.float32)
        for at, pcm in audio: i = int(at * SR); track[i:i + len(pcm)] += pcm
        raw = os.path.join(tmp, 'a.pcm'); (np.clip(track, -1, 1) * 32767).astype(np.int16).tofile(raw)
        os.makedirs(OUT, exist_ok=True)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', src, '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', raw,
                        '-filter_complex', ';'.join(parts) + ';' + ''.join(maps) + f'concat=n={len(maps)}:v=1:a=0,format=yuv420p[v];[1:a]loudnorm=I=-16:TP=-1.5:LRA=9[a]',
                        '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-shortest',
                        os.path.join(OUT, name + '.mp4')], check=True)
    with open(os.path.join(OUT, name + '.vtt'), 'w', encoding='utf-8') as f:
        f.write('WEBVTT\n\n' + ''.join(f'{n}\n{stamp(a)} --> {stamp(b)}\n' + '\n'.join(f'\u200f{l}\u200f' for l in x.split('\n')) + '\n\n' for n, (a, b, x) in enumerate(caps, 1)))
    print(f'{name}: {dur:.0f}s → {t:.0f}s, {sum(map(len, said))} characters')

if __name__ == '__main__':
    if 'ELEVEN_API_KEY' not in os.environ or len(sys.argv) < 2 or sys.argv[1] not in ('--sample', '--all'): sys.exit(__doc__)
    names = ['ohmlaw'] if sys.argv[1] == '--sample' else sorted(re.findall(r'site/videos/(\w+)\.mp4', subprocess.run(['git', '-C', ROOT, 'ls-tree', '-r', '--name-only', ORIG, 'site/videos/'], capture_output=True, text=True).stdout))
    vid = voice_id()
    for n in names: lesson(n, vid)
    print('done → site/videos_voice/. Now: sudo ./tools/oracle/install.sh  (press Enter at the address)')

"""Re-voice a lesson video: each caption is spoken by a Piper voice at its own cue, the picture is held (frozen) where
the speech runs past the next cue, and the captions are retimed to the new speech.
usage: python3 revoice.py <in.mp4> <in.vtt> <out.mp4> <out.vtt> [texts.json]
texts.json: {"<cue index>": "new caption text"} for that lesson (tools/video/fixes.json holds them per lesson).
needs: pip install piper-tts num2words; ffmpeg; the voice from the sherpa-onnx GitHub release (tts-models):
  vits-piper-ar_JO-kareem-medium.tar.bz2, unpacked so that VOICE below points at its .onnx"""
import json, re, subprocess, sys, numpy as np
from num2words import num2words
from piper_tts import PiperVoice, SynthesisConfig

VOICE = '/tmp/tts/vits-piper-ar_JO-kareem-medium/ar_JO-kareem-medium.onnx'
SR_OUT = 44100
LETTERS = dict(A='إيه', B='بي', C='سي', D='دي', E='إي', F='إف', G='جي', H='إتش', I='آي', J='جيه', K='كيه', L='إل', M='إم', N='إن',
               O='أو', P='بي', Q='كيو', R='آر', S='إس', T='تي', U='يو', V='في', W='دبليو', X='إكس', Y='واي', Z='زد')
WORDS = {'MEASURE': 'ميجر', 'AUTOSET': 'أوتو سِت', 'Time/Div': 'تايم ديف', 'Volts/Div': 'فولتس ديف', 'True RMS': 'ترو آر إم إس',
         'AC Coupling': 'إيه سي كَبلِنغ', 'Coupling': 'كَبلِنغ', 'kHz': 'كيلوهيرتز', 'TDS': 'تي دي إس', 'COM': 'كوم', 'OL': 'أو إل', 'V': 'فولت'}

def num(s):
    if '.' in s:
        a, b = s.split('.')
        return f"{num2words(int(a), lang='ar')} فاصلة {num2words(int(b), lang='ar') if not b.startswith('0') else ' '.join(num2words(int(c), lang='ar') for c in b)}"
    return num2words(int(s), lang='ar')

def code(tok):   # 1N4007, BC140, UT139A, M1: letters by name, digits one by one
    out = []
    for g in re.findall(r'[A-Za-z]|\d+', tok):   # short digit groups read as a number (BC140), long ones digit by digit (4007)
        out.append(LETTERS[g.upper()] if g.isalpha() else num2words(int(g), lang='ar') if len(g) <= 3 and g[0] != '0' else ' '.join(num2words(int(c), lang='ar') for c in g))
    return ' '.join(out)

def speech(text):
    t = re.sub(r'\s*\((?=[^)]*[A-Za-z])[^)]*\)', '', text)          # English glosses in brackets stay in the captions only
    for k in sorted(WORDS, key=len, reverse=True): t = re.sub(rf'(?<![A-Za-z]){re.escape(k)}(?![A-Za-z])', WORDS[k], t)
    t = re.sub(r'(?<![A-Za-z0-9])(?=[A-Za-z0-9]*[A-Za-z])(?=[A-Za-z0-9]*\d)[A-Za-z0-9]+(?![A-Za-z0-9])', lambda m: code(m[0]), t)   # part numbers
    t = re.sub(r'(?<![A-Za-z])[A-Z]{2,4}(?![A-Za-z])', lambda m: code(m[0]), t)          # LED, NPN, RMS…
    t = re.sub(r'\d+(?:\.\d+)?', lambda m: num(m[0]), t)
    return re.sub(r'\s+', ' ', t).strip()

def cues(vtt):
    t = open(vtt, encoding='utf-8').read().replace('\u200f', '')
    sec = lambda s: sum(float(x) * k for x, k in zip(s.split(':'), (3600, 60, 1)))
    return [(sec(a), sec(b), x.strip()) for a, b, x in re.findall(r'(\d\d:\d\d:\d\d\.\d+) --> (\d\d:\d\d:\d\d\.\d+)\n(.*?)(?:\n\n|\Z)', t, re.S)]

def stamp(s): return f'{int(s // 3600):02d}:{int(s % 3600 // 60):02d}:{s % 60:06.3f}'

def main(src, vtt, out, out_vtt, texts=None):
    C = cues(vtt)
    if texts: C = [(a, b, texts.get(str(i), x)) for i, (a, b, x) in enumerate(C)]
    voice = PiperVoice.load(VOICE); sr = voice.config.sample_rate
    cfg = SynthesisConfig(length_scale=1.08, noise_scale=0.6, noise_w_scale=0.8)   # a little slower than default: lesson pace
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src], capture_output=True, text=True).stdout)
    clips = []
    for a, b, x in C:
        pcm = np.concatenate([c.audio_float_array for c in voice.synthesize(speech(x.replace('\n', ' ')), cfg)])
        clips.append(pcm)
    # segments: [0, s0), [s0, s1), … [s_last, dur); each spoken segment lasts at least its speech + 0.5 s
    bounds = [0.0] + [c[0] for c in C] + [dur]
    segs, audio, caps, t = [], [], [], 0.0
    lead = bounds[1]
    segs.append((0.0, lead, lead)); t = lead
    for i, (a, b, x) in enumerate(C):
        s0, s1 = bounds[i + 1], bounds[i + 2]
        L = len(clips[i]) / sr
        out_len = max(s1 - s0, L + 0.5)
        segs.append((s0, s1, out_len)); audio.append((t, clips[i])); caps.append((t, t + L + 0.2, x)); t += out_len
    total = t
    # picture: trim each segment and hold its last frame for the extra time
    parts, maps = [], []
    for k, (s0, s1, L) in enumerate(segs):
        if s1 - s0 < 0.04: continue
        extra = max(0.0, L - (s1 - s0))
        parts.append(f'[0:v]trim={s0:.3f}:{s1:.3f},setpts=PTS-STARTPTS' + (f',tpad=stop_mode=clone:stop_duration={extra:.3f}' if extra > 0.01 else '') + f'[v{k}]')
        maps.append(f'[v{k}]')
    fc = ';'.join(parts) + ';' + ''.join(maps) + f'concat=n={len(maps)}:v=1:a=0,format=yuv420p[v]'
    track = np.zeros(int(total * sr) + sr)
    for at, pcm in audio: i = int(at * sr); track[i:i + len(pcm)] += pcm
    track = (np.clip(track, -1, 1) * 32767).astype(np.int16)
    raw = out + '.pcm'; track.tofile(raw)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', src, '-f', 's16le', '-ar', str(sr), '-ac', '1', '-i', raw,
                    '-filter_complex', fc + f';[1:a]highpass=f=70,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120,loudnorm=I=-16:TP=-1.5:LRA=7,aresample={SR_OUT}[a]',
                    '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', '-shortest', out], check=True)
    subprocess.run(['rm', '-f', raw])
    with open(out_vtt, 'w', encoding='utf-8') as f:
        f.write('WEBVTT\n\n')
        for n, (a, b, x) in enumerate(caps, 1):
            f.write(f'{n}\n{stamp(a)} --> {stamp(b)}\n' + '\n'.join(f'\u200f{l}\u200f' for l in x.split('\n')) + '\n\n')
    print(out, f'{dur:.0f}s → {total:.0f}s')

if __name__ == '__main__':
    tx = json.load(open(sys.argv[5])) if len(sys.argv) > 5 else None
    main(*sys.argv[1:5], tx)

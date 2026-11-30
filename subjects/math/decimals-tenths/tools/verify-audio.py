# Checks every recording says exactly its words: speech-to-text (ivrit-ai Whisper, local CPU) vs phrase(t).
# Needs: pip install faster-whisper numpy, ffmpeg on PATH. Usage (from this folder): python tools/verify-audio.py
import io, json, os, re, subprocess
import numpy as np
from faster_whisper import WhisperModel

UNIT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = ("import('./js/engine/words.js').then(m=>{const o={};for(let t=1;t<=59;t++){if(t%10)o[t]=m.phrase(t)}"
      "process.stdout.write(JSON.stringify(o))})")
want = {int(k): v for k, v in json.loads(subprocess.run(['node', '--input-type=module', '-e', JS], cwd=UNIT,
                                                         capture_output=True, check=True).stdout.decode('utf-8')).items()}


def load(f):
    raw = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def norm(s):
    return re.sub(r'\s+', ' ', re.sub(r'[^\u05d0-\u05ea0-9]', ' ', s)).strip()


model = WhisperModel('ivrit-ai/whisper-large-v3-turbo-ct2', device='cpu', compute_type='int8', cpu_threads=os.cpu_count())
bad = []
out = io.open(os.path.join(os.environ.get('TEMP', '.'), 'verify-audio.jsonl'), 'w', encoding='utf-8')
for t, phrase in sorted(want.items()):
    audio = load(os.path.join(UNIT, 'audio', 'w%02d.mp3' % t))
    segs, info = model.transcribe(audio, language='he', beam_size=1, vad_filter=False,
                                  without_timestamps=True, condition_on_previous_text=False)
    heard = norm(' '.join(s.text for s in segs))
    out.write(json.dumps({'t': t, 'ok': heard == norm(phrase), 'want': phrase, 'heard': heard,
                          'sec': round(len(audio) / 16000, 2)}, ensure_ascii=False) + '\n')
    out.flush()
    if heard != norm(phrase):
        bad.append(t)
        print('DIFF', t, phrase, '|', heard)
print('recordings that match their words: %d of %d' % (len(want) - len(bad), len(want)))
raise SystemExit(1 if bad else 0)

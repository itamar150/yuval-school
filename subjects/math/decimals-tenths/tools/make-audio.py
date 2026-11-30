# Makes the "listen" recordings of the words station: audio/wNN.mp3 for every number 0.1 .. 5.9 (NN = tenths).
# Voice: he-IL-AvriNeural (user's choice, 30.11.2026). The text is the engine's phrase(t), so the recording
# always says exactly the words shown on screen. Needs: pip install edge-tts, node.
# Usage (from this folder): python tools/make-audio.py          -> makes missing or empty files only
#                           python tools/make-audio.py --all    -> remakes every file
import asyncio, json, os, subprocess, sys, time
import edge_tts

HERE = os.path.dirname(os.path.abspath(__file__))
UNIT = os.path.dirname(HERE)
OUT = os.path.join(UNIT, 'audio')
VOICE = 'he-IL-AvriNeural'

def phrases():
    js = ("import('./js/engine/words.js').then(m=>{const o={};for(let t=1;t<=59;t++){if(t%10)o[t]=m.phrase(t)}"
          "process.stdout.write(JSON.stringify(o))})")
    raw = subprocess.run(['node', '--input-type=module', '-e', js], cwd=UNIT, capture_output=True, check=True).stdout
    return {int(k): v for k, v in json.loads(raw.decode('utf-8')).items()}

async def one(t, text):
    path = os.path.join(OUT, 'w%02d.mp3' % t)
    for attempt in range(5):
        try:
            # the service sometimes refuses a text at the default rate; -1% sounds the same and gets through
            await edge_tts.Communicate(text, VOICE, rate='+0%' if attempt % 2 == 0 else '-1%').save(path)
            if os.path.getsize(path) > 2000:
                return True
        except Exception as e:  # the service sometimes refuses fast repeated calls
            print('retry', t, e)
        time.sleep(3 * (attempt + 1))
    return False

async def main():
    os.makedirs(OUT, exist_ok=True)
    every = '--all' in sys.argv
    bad = []
    for t, text in phrases().items():
        path = os.path.join(OUT, 'w%02d.mp3' % t)
        if not every and os.path.exists(path) and os.path.getsize(path) > 2000:
            continue
        if not await one(t, text):
            bad.append(t)
        time.sleep(1)
    print('failed:', bad) if bad else print('all recordings ok')
    sys.exit(1 if bad else 0)

asyncio.run(main())

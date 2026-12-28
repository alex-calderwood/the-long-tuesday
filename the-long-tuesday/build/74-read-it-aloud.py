# Reads passages into sound files with Kokoro, a free speech model that runs on this computer. build/72 starts it and hands it the work on stdin:
#   { "out": folder, "voice": "am_michael", "lines": [{ "name", "text", "end": seconds of quiet after it }] }
# --sounds: record nothing, and print how each line would be pronounced.
import json, os, re, subprocess, sys, tempfile
import numpy as np
import soundfile as sf
from kokoro import KModel, KPipeline

REPO, RATE, SPEED = 'hexgrad/Kokoro-82M', 24000, 0.95
LOUD = 0.05  # every voice is brought to this level, so that the two are equally loud
# Said wrong when left alone: (what is written, the word in it, American sounds, British sounds).
SAY = [
    (r'\bTeo\b', 'Teo', 'tˈAO', 'tˈAQ'),
    (r'\bInes\b', 'Ines', 'inˈɛs', 'inˈɛs'),
    (r'\bLuis\b', 'Luis', 'luˈis', 'luˈis'),
    (r'\bAlvarez\b', 'Alvarez', 'ˈælvəɹˌɛz', 'ˈalvəɹˌɛz'),
    (r'\bShhhhh\b', 'Shhhhh', 'ʃːː', 'ʃːː'),
    (r'\btear in the map\b', 'tear', 'tˈɛɹ', 'tˈɛː'),
    (r'\bwound with\b', 'wound', 'wˈWnd', 'wˈWnd'),
    (r'\bYou read it the way\b', 'read', 'ɹˈid', 'ɹˈiːd'),
]

def marked(text, british):
    for where, word, us, uk in SAY:
        text = re.sub(where, lambda m: m[0].replace(word, f'[{word}](/{uk if british else us}/)', 1), text)
    return text

def level(a):
    w = a[:len(a) // 480 * 480].reshape(-1, 480)
    e = np.sqrt((w ** 2).mean(1))
    a = a * (LOUD / e[e > 0.004].mean())
    return np.tanh(a / 0.95) * 0.95 if np.abs(a).max() > 0.95 else a

job = json.load(sys.stdin)
voice, british = job['voice'], job['voice'][0] == 'b'
sounds = '--sounds' in sys.argv
pipe = KPipeline(lang_code=voice[0], repo_id=REPO, model=False if sounds else KModel(repo_id=REPO).eval())
for line in job['lines']:
    parts = list(pipe(marked(line['text'], british), voice=None if sounds else voice, speed=SPEED))
    if sounds:
        print(line['text'], '=>', ' '.join(p.phonemes for p in parts), flush=True)
        continue
    a = np.concatenate([p.audio.numpy() for p in parts])
    heard = np.where(np.abs(a) > 0.005)[0]
    a = level(a[max(0, heard[0] - 600):heard[-1] + 1800])
    a = np.concatenate([a, np.zeros(int(RATE * line['end']), dtype=a.dtype)])
    with tempfile.TemporaryDirectory() as tmp:
        wav, m4a = os.path.join(tmp, 'a.wav'), os.path.join(tmp, 'a.m4a')
        sf.write(wav, a, RATE)
        subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '48000', wav, m4a], check=True)
        # Only a finished recording gets its name, so stopping half way leaves nothing broken.
        done = os.path.join(job['out'], line['name'])
        with open(m4a, 'rb') as f, open(done + '.part', 'wb') as t:
            t.write(f.read())
        os.replace(done + '.part', done + '.m4a')
    print('ok', len(a) / RATE, flush=True)

"""Build pilot-fx.wav and its millisecond cue sheet from Footstep_Boots_01..07.
Usage: python3 scripts/pilot-foley.py /path/to/wav/folder   (requires NumPy)
"""
import argparse
import json
from pathlib import Path
import wave

import numpy as np


ROOT = Path(__file__).resolve().parents[1]
RATE = 24000
MS = RATE // 1000


def read_boot(path):
    with wave.open(str(path)) as f:
        if f.getsampwidth() != 2 or f.getframerate() != 44100:
            raise ValueError(f"Expected 44.1 kHz PCM16 in {path}")
        frames = np.frombuffer(f.readframes(f.getnframes()), "<i2")
        mono = frames.reshape(-1, f.getnchannels()).mean(1) / 32768
    # Leave silence on both sides for the anti-alias filter. The longest
    # recording ends at 190 ms. Keep the full decay and drop only zeroes.
    if np.any(mono[8820:]):
        raise ValueError(f"Unexpected audio past 200 ms in {path}")
    padded = np.pad(mono[:8820], 2205)
    bins = np.fft.rfft(padded)[:150 * MS + 1]
    bins *= np.clip((12000 - np.fft.rfftfreq(300 * MS, 1 / RATE)) / 2000, 0, 1)
    audio = np.fft.irfft(bins, 300 * MS)[50 * MS:250 * MS]
    return audio / np.sqrt(np.mean(audio ** 2))


def band(x, low, high):
    # Smooth spectral slopes for separating the boot's weight from its scuff.
    padded = np.pad(x, 50 * MS)
    freq = np.fft.rfftfreq(len(padded), 1 / RATE)
    hp = freq ** 2 / (freq ** 2 + low ** 2)
    lp = 1 / (1 + (freq / high) ** 4)
    return np.fft.irfft(np.fft.rfft(padded) * hp * lp, len(padded))[50 * MS:-50 * MS]


def envelope(x, *points):
    time, level = zip(*points)
    return x * np.interp(np.arange(len(x)) / MS, time, level)


def strike(x, rate, low=55, high=4400):
    pitched = np.interp(np.arange(0, len(x), rate), np.arange(len(x)), x)
    y = band(pitched, low, high)
    y[:12] *= np.linspace(0, 1, 12)
    return y / abs(y).max()


def layers(ms, *parts):
    out = np.zeros(ms * MS)
    for start, level, sound in parts:
        dst = out[start * MS:]
        n = min(len(dst), len(sound))
        dst[:n] += level * sound[:n]
    return out


def build(folder):
    boots = {i: read_boot(folder / f"Footstep_Boots_{i:02}.wav") for i in range(1, 8)}
    rng = np.random.default_rng(7102)
    bank = bytearray()
    cues = {}

    def add(name, y, *loop, step=False):
        # Smooth the cut at the very start of the supplied recordings.
        y = envelope(y, (0, 0), (.25 if step else .45, 1),
                     (len(y) / MS - 14, 1), (len(y) / MS - 1 / MS, 0))
        gain = .65 / abs(y).max()
        if step:
            gain = min(gain, .105)
        else:
            y = np.tanh(y * gain * 1.75)
            gain = .65 / abs(y).max()
        cues[name] = [len(bank) // (2 * MS), len(y) // MS, *loop]
        bank.extend(np.rint(y * gain * 32767).astype("<i2").tobytes())

    def rub(ms, speed=1, low=520, high=3800):
        # Overlap short sections of the leather and grit after heel contact.
        # Vary the read position and speed, never mix in synthetic noise.
        out = np.zeros((ms + 120) * MS)
        for t in range(0, ms + 60, 4):
            boot = boots[rng.integers(1, 8)]
            width = rng.integers(28, 57) * MS
            pos = rng.uniform(21, 67) * MS
            src = pos + np.arange(width) * rng.uniform(.66, 1.14) * speed
            grain = np.interp(src, np.arange(len(boot)), boot)
            # Level each scuff in its audible band so an isolated thump in
            # the source can't come back as a pulse in a continuous slide.
            g = band(grain * np.hanning(width), low, high) * np.hanning(width)
            out[t * MS:t * MS + width] += g / max(.002, np.sqrt(np.mean(g * g)))
        y = band(out, low, high)[60 * MS:-60 * MS]
        return y / np.sqrt(np.mean(y * y))

    for i, x in boots.items():
        add(f"pilotStep{i-1}", x, step=True)

    # Palm, then forearm. Shorter, drier and lighter than shoe contact.
    for name, a, b in [('pilotGrip', 6, 1), ('pilotBrace', 4, 7)]:
        add(name, layers(205, (0, 1, strike(boots[a], 1.28, 215, 3400)),
                         (32, .34, strike(boots[b], .91, 125, 2300)),
                         (15, .054, envelope(rub(170, .8, 390, 2850), (0, 0), (30, 1), (170, 0)))))
    # A broad first plant followed by shorter, more glancing contacts.
    add('pilotPlant', layers(245, (0, 1, strike(boots[5], .83)),
                             (21, .46, strike(boots[4], 1.04, 190, 2700)),
                             (5, .057, envelope(rub(180, .84), (0, 0), (22, 1), (180, 0)))))
    for i, j in enumerate([3, 7, 1, 6]):
        add(f"pilotWall{i}", layers(175, (0, 1, strike(boots[j], 1.08, 115)),
                                    (4, .05, envelope(rub(135), (0, 0), (18, 1), (131, 0)))))

    # Push-off, recoil and a two-foot landing. Print the layers together so
    # even overlapping contacts need only one Web Audio source per event.
    add('pilotJump', layers(290, (0, .95, strike(boots[2], .93)),
                            (19, .099, envelope(rub(270, .94, 480), (0, 0), (46, 1), (126, .37), (270, 0)))))
    add('pilotKick', layers(305, (0, 1, strike(boots[1], .76)),
                            (25, .43, strike(boots[6], 1.09, 225)),
                            (10, .091, envelope(rub(290, .76, 320), (0, 0), (39, 1), (128, .46), (290, 0)))))
    add('pilotLand', layers(340, (0, 1, strike(boots[3], .81)),
                            (35, .88, strike(boots[2], .68, 40, 2100)),
                            (76, .31, strike(boots[4], .91, 165)),
                            (20, .064, envelope(rub(290, .72), (0, 0), (55, 1), (290, 0)))))
    add('pilotJet', layers(410, (0, .75, strike(boots[7], .64)),
                           (0, .143, envelope(rub(410, .79, 390, 2450),
                                              (0, 0), (65, 1), (175, .7), (410, 0)))))

    # Crossfade into a matching section of continuous sole drag. The start
    # impact and tail stay outside the loop, including after resampling.
    drag = rub(600, 1.04, 595, 3050)
    fade = np.linspace(0, np.pi / 2, 75 * MS)
    drag[480 * MS:555 * MS] = (drag[480 * MS:555 * MS] * np.cos(fade)
                                + drag[40 * MS:115 * MS] * np.sin(fade))
    slide = layers(600, (0, 1, envelope(strike(boots[4], .76), (70, 1), (95, 0))),
                   (0, .083, envelope(drag, (0, 0), (31, 1))))
    slide[555 * MS:] = slide[115 * MS:160 * MS]
    add('pilotSlide', slide, 120, 560)

    # Slowed heel impacts give the speed crossing a short pressure front.
    # The air tail recedes before the 750 ms edge light disappears.
    add('pilotBoom', layers(750, (0, .91, strike(boots[2], .67, 53, 590)),
                            (42, .65, strike(boots[5], .54, 51, 460)),
                            (11, .46, strike(boots[1], 1.03, 162, 730)),
                            (0, .132, envelope(rub(750, .62, 180, 1250),
                                               (0, 0), (45, 1), (180, .69), (390, .28), (750, 0)))))

    with wave.open(str(ROOT / 'assets/pilot-fx.wav'), 'wb') as f:
        f.setparams((1, 2, RATE, 0, 'NONE', 'not compressed'))
        f.writeframes(bank)
    lines = [f'  "{k}": {v}' for k, v in cues.items()]
    (ROOT / 'src/pilot-clips.json').write_text("{\n" + ",\n".join(lines) + "\n}\n")


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    build(parser.parse_args().folder)

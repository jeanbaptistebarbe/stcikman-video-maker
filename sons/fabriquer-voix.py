"""Fabrique bourdon, murmures et cri sans aucune source extérieure : python3 sons/fabriquer-voix.py"""
import math, random, struct, subprocess, sys, wave
from pathlib import Path
R, ICI = 24000, Path(__file__).parent
random.seed(4)

def resonateur(f, bande):
    a1 = a2 = 0.0
    def pas(x, f=f):
        nonlocal a1, a2
        r = math.exp(-math.pi * bande / R)
        y = x * (1 - r) + 2 * r * math.cos(2 * math.pi * f / R) * a1 - r * r * a2
        a2, a1 = a1, y
        return y
    return pas

def ecrire(nom, s, filtre):
    m = max(map(abs, s)) or 1
    tmp = ICI / f"{nom}.tmp.wav"
    with wave.open(str(tmp), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(R)
        w.writeframes(b"".join(struct.pack("<h", int(v / m * 26000)) for v in s))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(tmp), "-af", filtre, "-ar", "44100", "-b:a", "128k", str(ICI / f"{nom}.mp3")], check=True)
    tmp.unlink()

def bourdon(d=6.0):
    s, ph = [], 0.0
    for i in range(int(d * R)):
        t = i / R  # tours entiers : la boucle ne s'entend pas
        f = 178 + 16 * math.sin(2 * math.pi * t * 2 / d) + 9 * math.sin(2 * math.pi * t * 7 / d) + 4 * math.sin(2 * math.pi * t * 31 / d)
        ph += f / R
        x = 2 * (ph % 1) - 1
        s.append((x * 0.6 + math.sin(4 * math.pi * ph) * 0.5) * (0.6 + 0.4 * math.sin(2 * math.pi * t * 3 / d)))
    return s

def murmures(d=8.0, voix=9):
    n = int(d * R); s = [0.0] * n
    for _ in range(voix):
        f1, f2, f3 = (resonateur(500, 130), resonateur(1500, 190), resonateur(2600, 260))
        i, vol = int(random.random() * R * 0.4), random.uniform(0.4, 1)
        while i < n:
            dur = int(R * random.uniform(0.09, 0.24)); a, b, k = random.uniform(300, 800), random.uniform(900, 2100), random.uniform(0.4, 1)
            for j in range(min(dur, n - i)):
                e = math.sin(math.pi * j / dur) ** 1.4 * k * vol; x = random.uniform(-1, 1) * e
                s[i + j] += f1(x, a) * 1.2 + f2(x, b) + f3(x, b + 1100) * 0.6
            i += dur + int(R * (random.uniform(0.01, 0.06) if random.random() < 0.8 else random.uniform(0.25, 0.6)))
    return s

def cri(d=1.7):
    f = [resonateur(720, 110), resonateur(1180, 140), resonateur(2700, 220)]; s, ph = [], 0.0
    for i in range(int(d * R)):
        t = i / R; h = 250 + 210 * min(1, t / 0.18) - 120 * max(0, t - 0.7); h *= 1 + 0.02 * math.sin(2 * math.pi * 6.5 * t) + random.uniform(-0.03, 0.03)
        ph += h / R; x = (2 * (ph % 1) - 1) + random.uniform(-0.35, 0.35); e = min(1, t / 0.06) * max(0, 1 - max(0, t - 0.8) / (d - 0.8)) ** 1.3
        s.append((f[0](x) + f[1](x) * 0.8 + f[2](x) * 0.35) * e)
    return s

ecrire("bourdon", bourdon(), "lowpass=f=3200")
ecrire("murmures", murmures(), "aecho=0.7:0.5:70|130:0.35|0.22,highpass=f=180,lowpass=f=5200")
ecrire("cri", cri(), "lowpass=f=950,aecho=0.8:0.6:60|140:0.4|0.25,volume=1.6")

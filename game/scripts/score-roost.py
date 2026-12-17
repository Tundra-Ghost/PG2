"""Rule the Roost • The Winter Crown

Run python3 game/scripts/score-roost.py [park subway ...] to render the music.
Requires NumPy, SciPy and FFmpeg with libmp3lame. Original notes, instruments
and percussion. No external samples or soundfonts. Times are sixteenths.
"""

from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
import subprocess
import sys

import numpy as np
from numpy import exp, pi, sin
from scipy.signal import butter, sosfilt, fftconvolve

RATE = 32000
OUT = Path(__file__).resolve().parents[1] / "public" / "sounds"
MINOR = (0, 2, 3, 5, 7, 8, 10)


def time(seconds):
    return np.arange(round(seconds * RATE)) / RATE


def filter_sound(x, kind, cutoff):
    return sosfilt(butter(2, cutoff, btype=kind, fs=RATE, output="sos"), x)


@lru_cache(maxsize=768)
def sample(voice, midi, seconds):
    """Single tuned, mono voice with a finite release. Cache recurring notes."""
    f = 440 * 2 ** ((midi - 69) / 12)
    release = {"bell": 1.22, "keys": .46, "choir": .35, "bow": .22, "organ": .2}.get(voice, .045)
    t = time(seconds + release)
    p = 2 * pi * f * t
    attack = .004
    if voice == "bell":
        x = sum(g * sin(p * ratio) * exp(-speed * t) for g, ratio, speed in (
            (1, 1, 2.9), (.32, 2.003, 3.3), (.15, 2.72, 6), (.24, 4.009, 5), (.09, 6.2, 8)))
    elif voice == "crystal":
        # Bowed crystal rim, upper partials travel slightly faster than the fundamental.
        attack = .047
        x = (sin(p) + .41*sin(p*1.004) + .24*sin(p*2.68)*exp(-4*t) + .18*sin(p*4.005))*exp(-.7*t)
    elif voice == "horn":
        attack = .087
        p += sin(t*16)*.14
        x = np.tanh(1.35*sin(p) + .5*sin(2*p) + .26*sin(p*3.006)) + .23*sin(.995*p)
    elif voice == "flute":
        attack = .038
        p += sin(t*35)*.12
        x = sin(p) + .22*sin(2*p) + .08*sin(3*p) + .08*sin(4.012*p)*exp(-14*t)
    elif voice == "keys":
        x = (sin(p + 1.13 * exp(-8*t) * sin(2.003*p)) + .42*sin(1.003*p) +
             .31*sin(2*p)*exp(-4*t) + .16*sin(4.014*p)*exp(-12*t)) * exp(-2.4*t)
    elif voice == "organ":
        attack = .025
        x = sin(p) + .9*sin(2*p) + .32*sin(3.01*p) + .21*sin(4.004*p) + .17*sin(6*p)
    elif voice in ("bow", "choir", "spiccato"):
        # Ensemble detune and a vibrato that grows after the bow attack.
        short, choir = voice == "spiccato", voice == "choir"
        attack = .015 if short else .22 if choir else .116
        phase = p + .0011 * f * sin(32*t) * np.minimum(1, t*4)
        x = np.zeros(len(t))
        for i in range(1, min(16, int(8600/f))):
            hz = f*i
            if choir:
                # Sung 'oh' formants
                gain = .13/i + exp(-((hz-490)/125)**2) + .44*exp(-((hz-920)/156)**2)
            else:
                gain = (1 + .56*exp(-((hz-830)/400)**2))/i
            x += gain * (sin(i*phase) + .46*sin(i*(.996*p+.19)) + .32*sin(i*(1.005*p-.3)))
        if short:
            x *= exp(-7*t)
    elif voice == "bass":
        x = sin(p + .25*sin(p)*exp(-6*t)) + .42*sin(2*p)*exp(-2*t) + .23*sin(3*p)*exp(-8*t)
    elif voice == "grind":
        x = np.tanh(1.75*sin(p) + .67*sin(2.011*p) + .5*sin(1.5*p) + .25*sin(p*5)*exp(-12*t))
    elif voice == "pulse":
        x = (sin(p) + .6*sin(2*p) + .44*sin(3*p) + .35*sin(4*p)) * exp(-8*t)
    elif voice == "lead":
        attack = .026
        p += .16*sin(35*t)
        x = sin(p) + .32*sin(3*p) + .46*sin(1.005*p) + .19*sin(5.01*p)
    else:
        raise ValueError(voice)
    x *= np.minimum(1, t / attack) * np.exp(-5 * np.maximum(0, t-seconds) / release)
    return (x / np.max(abs(x))).astype(np.float32)


@lru_cache(maxsize=32)
def drum(kind, take):
    rng = np.random.default_rng(112 + take)
    t = time(1.4)
    noise = rng.normal(size=len(t))
    high = filter_sound(noise, "highpass", 6300)
    if kind == "kick":
        x = sin(304*t + 15*(1-exp(-47*t))) * exp(-8*t) + .14*noise*exp(-210*t)
    elif kind == "snare":
        x = (sin(1192*t+3*(1-exp(-50*t))) + .32*sin(2170*t))*exp(-26*t)
        x += filter_sound(noise, "bandpass", (860, 9500))*exp(-18*t)*.72
    elif kind == "clap":
        burst = sum(exp(-((t-delay)/.006)**2) for delay in (.005,.017,.031))
        x = filter_sound(noise, "bandpass", (640, 4200)) * (burst + .75*exp(-15*t))
    elif kind == "tom":
        x = sin(530*t+9*(1-exp(-18*t)))*exp(-9*t) + .25*noise*exp(-60*t)
    elif kind == "tick":
        x = (sin(11200*t)+.48*sin(15940*t)+noise*.24)*exp(-115*t)
    elif kind == "rail":
        x = (sin(6420*t)+sin(8944*t)+sin(13190*t)+noise)*exp(-26*t)
    elif kind == "crash":
        x = filter_sound(noise, "highpass", 3900)*exp(-4*t)
    elif kind == "rise":
        x = filter_sound(noise, "bandpass", (1200, 7800))*(t/1.4)**3
        x += sin(1840*t*t+485*t)*(t/1.4)**4*.23
    else:
        x = high * exp(-t*(14 if kind=="open" else 76))
    x *= np.minimum(1,t*1500) * np.minimum(1,(t[-1]-t)*140)
    return (x / np.max(abs(x))).astype(np.float32)


@dataclass(frozen=True)
class Track:
    name: str
    bpm: int
    key: int
    beats: int
    roots: str
    # A pair of call/answer phrases, degrees starting on 1, dots hold, dashes rest.
    melody: tuple[str, str, str, str]
    lead: str
    pluck: str
    kicks: tuple[int, ...]
    backbeat: tuple[int, ...]


TRACKS = [
    # The Last Crumb • syncopated piano and plucked strings, D minor
    Track("park", 110, 38, 4, "16541524",
          ("5..3..2.1...-23.", "4...3...2...----", "8..7..5.6..5..3.", "4.3.2...1...----"),
          "keys", "spiccato", (0,6,10), (4,12)),
    # Under the Platform • rattling double-time broken beat, F# minor
    Track("subway", 166, 42, 4, "11646125",
          ("1...---15..4..3.", "2...1...----3.4.", "5...5..48...---7", "6..5..4.3...2..."),
          "lead", "pulse", (0,7,10), (4,12)),
    # Compound Interest • clockwork waltz over a walking bass, A minor
    Track("exchange", 138, 45, 3, "14632515",
          ("3..2.1..5...", "4.3.2...-1.2", "3..5.8..7...", "6.5.4.3.2..."),
          "bell", "keys", (0,7), (8,)),
    # Borrowed Light • gated neon pulse, C minor
    Track("neon", 126, 36, 4, "61376415",
          ("5..6..8...7..5..", "3..2..1...----12", "3..2..1...5..4..", "2.......---13.2."),
          "lead", "pulse", (0,4,8,12), (4,12)),
    # Evensong • processional 6/8, tolling organ and choir, E minor
    Track("cathedral", 87, 40, 3, "16471545",
          ("1.....2.3.5.", "4...3.2.....", "8....76..5..", "4..3..2....."),
          "organ", "bell", (0,9), (6,)),
    # No Ceiling • rapid alternating string figures, G minor
    Track("roofs", 154, 43, 4, "16374165",
          ("8.....7.5...-3.4", "5..4..3.2...----", "1.3.5.8.7..5..6.", "5.....3.4..3..2."),
          "bow", "spiccato", (0,3,6,10,14), (4,12)),
    # Under Glass • crystal rims and pizzicato vines, on a tresillo bass.
    Track("glasshouse", 116, 41, 4, "16374125",
          ("1..5..8....-7.5.", "6..5..3....-2.1.", "3..7..9.8..7..5.", "4...2..31...----"),
          "crystal", "spiccato", (0,3,6,10), (4,12)),
    # Eleven Forty • horn calls across the swell, lilting compound metre.
    Track("ferry", 105, 38, 3, "17456145",
          ("1..5..8..7..", "5....-2..3..", "4..5..4..2..", "1.....5..4.."),
          "horn", "keys", (0,5,9), (6,)),
    # Names in the Snow • a flute circles a children's song through a broken beat.
    Track("aviary", 132, 43, 4, "64137425",
          ("3.5.6...5..3..2.", "1...-13.4...3...", "5...3..28...7.6.", "5..4..3.2...----"),
          "flute", "bell", (0,6,9,11), (4,12)),
    # One Second Late • struck metal in a displaced waltz, B minor.
    Track("belfry", 176, 35, 3, "11566425",
          ("8.5.1..2.3..", "8.5.1..3.2..", "7.5.2..3.4..", "6.3.1..2.1.."),
          "bell", "pulse", (0,3,7,10), (4,8)),
    # Chamber cues • long sustains leave space for dialogue, no kit.
    Track("snow", 84, 38, 4, "16431545",
          ("5.....3...2.....", "1.......--------", "4...5.....8.....", "7...5...3......."),
          "keys", "crystal", (), ()),
    Track("siege", 108, 36, 4, "11561145",
          ("1......1..5.....", "4...3...2.......", "2......2..6.....", "5.......--------"),
          "horn", "spiccato", (), ()),
    Track("dawn", 92, 43, 4, "36473145",
          ("3...5...8.......", "9.....8...5.....", "5...3..24...3...", "2.......1......."),
          "flute", "keys", (), ()),
    # Enemies of the State • half-time battle drums and pipe organ, D minor
    Track("boss", 146, 38, 4, "16154165",
          ("1...1..15...4.3.", "2.3.2...1...----", "5...5..58...7.6.", "5..4..3.2...----"),
          "organ", "spiccato", (0,3,6,10,13), (8,)),
    # Flocking Mayhem • a short breakbeat reprise of the park theme
    Track("mayhem", 182, 38, 4, "16451675",
          ("5..3..2.1...-23.", "4...3...2...----", "8.7.6.5.6.5.4.3.", "4.3.2...1..2..3."),
          "lead", "pulse", (0,3,6,9,11,14), (4,12)),
]


CINEMA = ("snow", "siege", "dawn")


class Mix:
    def __init__(self, track):
        self.score = track
        self.step = 15/track.bpm
        self.width = track.beats*4
        self.bars = 12 if track.name == "mayhem" else 16 if track.name in CINEMA else 32
        self.size = round(RATE*self.step*self.width*self.bars)
        self.dry = np.zeros((self.size,2), dtype=np.float32)
        self.send = np.zeros(self.size, dtype=np.float32)
        self.rng = np.random.default_rng(793+track.key)
        self.root = 1

    def mix(self, when, wave, gain, pan=0, hall=0):
        # Wrap the entire release past the barline, including drum fills.
        start = round(when*RATE*self.step) % self.size
        end = min(self.size, start+len(wave))
        parts = ((start, wave[:end-start]), (0, wave[end-start:]))
        for offset, audio in parts:
            if len(audio):
                s = slice(offset, offset+len(audio))
                a = audio * gain
                self.dry[s,0] += a*(1-pan*.65)
                self.dry[s,1] += a*(1+pan*.65)
                self.send[s] += a*hall

    def note(self, at, degree, length, voice, volume, pan=0, octaves=0, hall=.2):
        octv, idx = divmod(degree-1, 7)
        raised = int(idx == 6 and self.root == 5)
        midi = self.score.key + 12*(octv+octaves) + MINOR[idx] + raised
        self.mix(at, sample(voice, midi, round(length*self.step, 4)), volume, pan, hall)

    def hit(self, at, kind, vol, pan=0, room=.08):
        take = self.rng.integers(4)
        self.mix(at, drum(kind, take), vol, pan, room)

    def compose(self):
        s, w = self.score, self.width
        heavy = s.name in ("subway", "boss", "mayhem")
        waltz = s.name in ("exchange", "belfry")
        church = s.name in ("cathedral", "ferry")
        dance = s.name == "neon"
        for bar in range(self.bars):
            at = bar*w
            phase, part = divmod(bar,8)
            bridge = phase == 2
            last = phase == 3 or s.name == "mayhem"
            root = self.root = int(s.roots[part if not bridge else (part+4)%8])
            bass = root-7 if root>4 else root
            hit = self.hit
            note = self.note
            if s.name in CINEMA:
                siege = s.name == "siege"
                note(at, bass, w-.3, "bass", .15, hall=.12)
                chord = sorted(5+(root+i-5)%7 for i in (0,2,4))
                for j,deg in enumerate(chord):
                    note(at, deg, w-.32, "choir" if j==1 else "bow", .105, (j-1)*.53, hall=.62)
                for j,step in enumerate((0,3,6,10,14) if siege else (0,6,10)):
                    note(at+step,chord[(j+part)%3],2.3,s.pluck,.107,.33,0 if siege else 1,.56)
                if siege:
                    for step in (0,7):
                        hit(at+step,"tom",.18,-.2,.55)
                if bar % 8 in (0,1,4,5,6,7):
                    phrase = s.melody[part%4]
                    for i,c in enumerate(phrase):
                        if not c.isdigit():
                            continue
                        j=i+1
                        while j<w and phrase[j]=='.':
                            j+=1
                        note(at+i,int(c),j-i-.2,s.lead if phase==0 else "keys",.156,-.25,1 if siege else 2,.66)
                continue
            if not part:
                hit(at, "crash", .17, -.18, .22)
                hit(at-1.4/self.step, "rise", .125, .27, .18)
            # Pull out drums and bass in the middle eight, then build to the reprise.
            if not bridge or part >= 4:
                for tick in s.kicks:
                    if part%4==3 and tick > w-4:
                        continue
                    hit(at+tick, "kick", .52 if tick==0 else .39)
                for tick in s.backbeat:
                    hit(at+tick, "clap" if waltz or dance else "tom" if church else "snare", .36, .08)
                    if heavy or last:
                        hit(at+tick+.09,"clap",.21,-.13,.19)
                if not church:
                    for tick in range(0, w, 1 if last and heavy else 2):
                        off = tick%4 == 2
                        hit(at+tick+(.14 if off and s.name=="park" else 0),
                            "tick" if waltz else "open" if off and (dance or tick==w-2) else "hat",
                            .115 if off else .066, -.46 if off else .25)
                if s.name=="belfry":
                    for tick in (0,3,6,9):
                        hit(at+tick,"rail",.095,.56 if tick%2 else -.46)
                if s.name=="subway":
                    for tick in (2,3,10,11):
                        hit(at+tick, "rail", .053, .54)
                if part in (3,7):
                    for i in range(3 if part==3 else 5):
                        hit(at+w-3+i*.56, "tom" if i%2 else "snare", .12+i*.029, .28-i*.13)
                if waltz:
                    line = ((0,4,0), (4,2,4), (8,3,7))
                elif church:
                    line = ((0,5,0), (6,4,4))
                elif dance:
                    line = tuple((i,1.7,7 if i%4==2 else 0) for i in range(0,16,2))
                elif s.name == "boss":
                    line = ((0,2,0), (3,2,0), (6,3,0), (10,2,4), (13,2,0))
                elif heavy:
                    line = ((0,5,0), (7,2,7), (10,3,0), (14,1.5,4))
                else:
                    line = ((0,4.5,0), (6,2,4), (10,3.5,0), (14,1.6,7))
                for start,duration,offset in line:
                    note(at+start,bass+offset,duration,"grind" if heavy else "bass",.2, hall=.022)
            else:
                hit(at,"tom",.18,0,.45)
                for tick in range(part*2):
                    hit(at+w-part*2+tick, "snare", .04+.024*tick)

            # Inverted upper triads keep the harmony below the hand-written melody.
            triad = sorted(5+(root+i-5)%7 for i in (0,2,4))
            for j,deg in enumerate(triad):
                inst = "choir" if church or bridge or s.name=="boss" else "bow"
                note(at, deg, w-.65, inst, .069 if not bridge else .105, (j-1)*.56, hall=.47)
                if waltz:
                    for tick in (4,8):
                        note(at+tick,deg,1.3,"spiccato",.12,-.25)
            arp = (0,1,2,1,3,2,1,2) if part%2==0 else (2,1,0,2,1,3,2,1)
            arp_degrees = triad+[triad[0]+7]
            if not bridge or part >= 2:
                step = 3 if church else 1 if last and s.name in ("roofs","boss") else 2
                for i in range(0,w,step):
                    if not last and (waltz or s.name=="park") and i%4 == 0:
                        continue
                    degree = arp_degrees[arp[(i//step+phase)%8]]
                    note(at+i, degree, 1.45, s.pluck, .111 if i%4==0 else .076, .36, int(dance or church), .25)
            # Alter the instrumentation, octave and order of the phrases on each return.
            phrase = s.melody[(part+2*int(bridge))%4]
            assert len(phrase)==w
            if part < 4 and phase == 0 or part >= 4 and phase == 1 or last or bridge and part in (0,2,5,6):
                for i,c in enumerate(phrase):
                    if not c.isdigit():
                        continue
                    j=i+1
                    while j<w and phrase[j]=='.':
                        j+=1
                    voice = "keys" if bridge else s.lead
                    pitch = int(c)
                    note(at+i,pitch,j-i-.18,voice,.155,-.12,1 if bridge else 2,.34)
                    if last:
                        note(at+i,pitch,j-i-.2,"bow",.082,.18,1,.4)
            else:
                for i,d in enumerate((2,0,1)):
                    note(at+i*(w//3),triad[d],w//3-.22,"keys" if not church else "organ",.122,-.24,1,.5)

    def render(self):
        # Diffuse stereo late tail, with a short tempo-locked early reflection.
        t = time(2.3)
        for ch in (0,1):
            ir = self.rng.standard_normal(len(t))*exp(-3.75*t)*np.minimum(t*33,1)
            ir[:round(RATE*.028)]=0
            ir = filter_sound(ir,"bandpass",(220,5800))
            ir *= .75/np.linalg.norm(ir)
            ir[round((3+ch*1.5)*self.step*RATE)] += .44
            wet = fftconvolve(self.send,ir.astype(np.float32))
            self.dry[:,ch] += wet[:self.size]
            self.dry[:len(wet)-self.size,ch] += wet[self.size:]
        self.dry -= self.dry.mean(axis=0)
        audio = .73*np.tanh(.27*self.dry / self.dry.std())
        # LAME gapless playback data needs a seekable output file.
        path = OUT/f"bgm-roost-{self.score.name}.mp3"
        subprocess.run(["ffmpeg","-v","error","-y","-f","f32le","-ar",str(RATE),"-ac","2",
                        "-i","pipe:0","-codec:a","libmp3lame","-b:a","64k",str(path)],
                       input=audio.astype("<f4").tobytes(),check=True)
        decoded = subprocess.check_output(["ffmpeg","-v","error","-i",str(path),"-f","f32le","pipe:1"])
        pcm = np.frombuffer(decoded,dtype="<f4").reshape((-1,2))
        assert len(pcm)==self.size, "Untrimmed MP3 encoder delay"
        assert np.max(abs(pcm))<1, "Clipped playback"
        assert np.max(abs(pcm[-1]-pcm[0])) < np.max(abs(np.diff(pcm,axis=0))), "Loop discontinuity"
        print(path.name, round(self.size/RATE,2),"s", round(path.stat().st_size/1024),"KiB",flush=True)


if __name__=="__main__":
    for track in TRACKS:
        if len(sys.argv)==1 or track.name in sys.argv[1:]:
            mix=Mix(track)
            mix.compose()
            mix.render()

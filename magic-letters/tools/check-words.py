"""Checks js/words.js: one sound per letter, pictures and sounds exist, and the
sounds really blend into the word (compared with the CMU Pronouncing Dictionary).

    pip install cmudict && python3 tools/check-words.py
"""
import json, os, re, subprocess, sys
import cmudict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = "global.window={};require(process.argv[1]);process.stdout.write(JSON.stringify(window.WORDS))"
words = json.loads(subprocess.check_output(["node", "-e", JS, os.path.join(ROOT, "js", "words.js")]))
CMU = cmudict.dict()

# Letters that spell one sound together. A run of the same sound inside one of
# these counts once; anywhere else each letter is its own sound.
TEAMS = ("TCH EAR SH CH TH NG CK QU EE EA OO OA OU AI OW OY OI EY IE AW OE ER IR OR UR "
         "BB CC DD FF GG LL MM NN PP RR SS TT ZZ").split()
ALSO = {  # everyday pronunciations that the dictionary lists differently or not at all
    "DINO": ["D AY N OW"], "SLOTH": ["S L AO TH"], "SUSHI": ["S UW SH IY"], "TACO": ["T AA K OW"],
}

def spoken(word, sounds):
    out, i = [], 0
    while i < len(word):
        n = 1
        for t in TEAMS:
            if word.startswith(t, i) and len(set(sounds[i:i + len(t)])) == 1 and len(t) > n:
                n = len(t)
        out.append(sounds[i]); i += n
    s = " ".join(out)
    return s.replace("KS", "K S").replace("KW", "K W").replace("TS", "T S")

def loose(p):  # sounds that are one sound to a learner's ear
    p = re.sub(r"\d", "", p)
    p = re.sub(r"\bIH R\b", "IY R", p)      # deer, ear
    p = re.sub(r"\bAO\b", "AA", p)          # dog / fox vowels merge for many speakers
    p = re.sub(r"\b(IH|AH)\b", "AH", p)     # weak vowels: tulip
    return p

bad, seen, sounds_used, pics = 0, set(), set(), set()
for level, rows in words.items():
    for word, snd, pic in rows:
        s = snd.split(); problems = []
        if len(word) != int(level): problems.append("wrong level")
        if len(s) != len(word): problems.append(f"{len(s)} sounds for {len(word)} letters")
        if word in seen: problems.append("duplicate")
        seen.add(word); sounds_used |= set(s); pics |= set(pic.split())
        said = spoken(word, s)
        known = ALSO.get(word) or [" ".join(p) for p in CMU.get(word.lower(), [])]
        if loose(said) not in [loose(k) for k in known]:
            problems.append(f"says '{said}', dictionary: {known or 'not listed'}")
        for p in pic.split():
            if os.path.isdir(ROOT + "/img") and not os.path.exists(f"{ROOT}/img/{p}.webp"):
                problems.append(f"no picture {p}")
        if problems: bad += 1; print(f"  {word}: " + "; ".join(problems))
print({k: len(v) for k, v in words.items()}, "words,", len(pics), "pictures,", len(sounds_used), "sounds:", " ".join(sorted(sounds_used)))
letters = {l: sorted(set("ABCDEFGHIJKLMNOPQRSTUVWXYZ") - set("".join(w[0] for w in r))) for l, r in words.items()}
print("letters never seen per level:", letters)
print("FAILED" if bad else "all words OK"); sys.exit(bool(bad))

"""Checks js/words.js: can every line be read, does every letter have a sound, are
the pictures there? Python is all it needs:

    python3 tools/check-words.py          (on Windows: py tools/check-words.py)

After "pip install cmudict" it also looks into the CMU Pronouncing Dictionary and
checks that the sounds really blend into the English word.
"""
import os, re, sys

try:
    import cmudict
    CMU = cmudict.dict()
except ImportError:
    CMU = None

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def read(name):
    with open(os.path.join(ROOT, "js", name), encoding="utf-8") as f:
        return f.read()

# ------------------------------------------------------------------ the word list
problems = 0
def complain(where, what):
    global problems
    problems += 1
    print(f"  {where}: {what}")

TEXT = r"""\s*(?:'([^']*)'|"([^"]*)")\s*"""
ROW = re.compile(rf"\s*\[{TEXT},{TEXT},{TEXT},?\s*\]\s*(,?)\s*$")

def rows():
    """gives (level, word, sounds, pictures) for every line and complains about lines with a typing mistake"""
    text = re.sub(r"/\*.*?\*/", lambda m: "\n" * m[0].count("\n"), read("words.js"), flags=re.S)
    level, no_comma = 0, 0
    for n, line in enumerate(text.split("\n"), 1):
        line = re.sub(r"\s//.*|^//.*", "", line).rstrip()
        if not line:
            continue
        if no_comma and not line.strip().startswith("]"):
            complain(f"line {no_comma}", "the comma at the end is missing")
        no_comma = 0
        new_level, row = re.fullmatch(r"\s*(\d+)\s*:\s*\[", line), ROW.match(line)
        if new_level:
            level = int(new_level[1])
        elif row:
            word, sounds, pics = (row[i] or row[i + 1] or "" for i in (1, 3, 5))
            no_comma = 0 if row[7] else n
            yield level, word, sounds.split(), pics.split()
        elif not re.fullmatch(r"window\.WORDS = \{|\s*\],?|\};?", line):
            complain(f"line {n}", f"does not look like the other lines: {line.strip()}")

# ------------------------------------------------------------------ the sounds
letters, words = read("sounds.js").split("words: {", 1)
KNOWN = set(re.findall(r"^\s*(\w+): '", letters, flags=re.M))
RECORDED = set(re.findall(r"^\s*(\w+): '", words, flags=re.M))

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

# ------------------------------------------------------------------ the check
levels, seen, used, shown, notes = {}, set(), set(), set(), []
for level, word, sounds, pics in rows():
    levels.setdefault(level, []).append(word)
    if not re.fullmatch("[A-Z]+", word):
        complain(word, "only the capital letters A to Z can be typed")
    if len(word) != level:
        complain(word, f"has {len(word)} letters but stands in the list for {level}")
    if word in seen:
        complain(word, "is there twice")
    for s in sounds:
        if s not in KNOWN:
            complain(word, f"there is no sound called {s}")
    if not pics:
        complain(word, "has no picture")
    for p in pics:
        file = p if re.search(r"\.\w+$", p) else p + ".webp"
        if not os.path.exists(os.path.join(ROOT, "img", file)):
            complain(word, f"there is no picture img/{file}")
    if len(sounds) != len(word):
        complain(word, f"has {len(word)} letters but {len(sounds)} sounds")
    elif CMU:
        known = ALSO.get(word) or [" ".join(p) for p in CMU.get(word.lower(), [])]
        if not known:
            notes.append(f"{word}: is not in the dictionary, please check its sounds yourself")
        elif loose(spoken(word, sounds)) not in [loose(k) for k in known]:
            complain(word, f"says '{spoken(word, sounds)}', but the dictionary says '{re.sub('[0-9]', '', known[0])}'")
    if word not in RECORDED:
        notes.append(f"{word}: has no recording, the computer's own voice will say it")
    seen.add(word); used |= set(sounds); shown |= set(pics)

for note in notes:
    print("  note:", note)
for level, list_ in levels.items():
    never = sorted(set("ABCDEFGHIJKLMNOPQRSTUVWXYZ") - set("".join(list_)))
    print(f"{level} letters: {len(list_)} words" + (f" (without {' '.join(never)})" if never else ""))
print(f"together: {len(seen)} words, {len(shown)} pictures, {len(used)} sounds" + ("" if CMU else " (not compared with a dictionary)"))
print(f"{problems} PROBLEMS" if problems else "all words OK")
sys.exit(bool(problems))

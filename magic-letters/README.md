# Magic letters

A word appears, for example **CAT**. One letter is big, bright and says its sound
again and again. The child finds that letter on the keyboard and presses it. Every
right letter makes one of 120 surprises. When the word is ready its pictures come
on stage in one of 15 big shows (a parade, a roller coaster, parachutes ...) and
the voice says the word, then its sounds one by one, then the word again.

There is nothing to read, so a child who knows no English can play alone.

## Play

Open `index.html` with a double click, in Chrome, Edge, Firefox or Safari. It
works without internet. Press the big round button (or any letter) to start.

| | |
| --- | --- |
| the glowing letter | the key to press now; it says its sound, not its name: C says "k" |
| the keyboard on the screen | after a moment the key lights up, later a hand points at it; on a tablet the child can tap it |
| a wrong key | nothing is lost: the letter says its sound again and the right key lights up |
| space bar | say the sound again; after the word: next word |
| any letter or a tap during the big show | even more surprises |
| three buttons at the start | words of 3, 4 or 5 letters |
| Esc | back to the start |

**On a tablet or phone** the game needs a web address. If you make this
repository public, so that everybody can see it, GitHub gives it one for free:
*Settings*, *Pages*, *Deploy from a branch*, `main` and `/ (root)`, *Save*. A
minute later the game is at
`https://sohrabsameny.github.io/daddybuildskidsgames/magic-letters/`.

Your keyboard can be set to another language (Persian, Arabic, Russian ...): the
game then uses the English letter printed at the same place.

The game begins with the easiest words and lets in a new one each time a word is
finished. What was played is kept in this browser only.

The surprises do not flash, but some are wild. If that is too much for your child,
set your computer or tablet to show less motion (Windows: *Animation effects* off,
Mac and iPad: *Reduce motion* on). The game then leaves out the big shows and the
wildest surprises.

## Change it

**Add a word** of 3, 4 or 5 letters (or the name of your child): put a square
picture into `img/` (`.webp`, `.png` or `.jpg`) and one line into `js/words.js`.
The top of that file explains how. A new word without a recording is read by the
voice of the computer. If you have [Python](https://www.python.org/), this finds
mistakes in your list:

```bash
python3 tools/check-words.py
```

On Windows it is `py tools/check-words.py`. After `pip install cmudict` it also
compares the sounds with a pronouncing dictionary.

**See every surprise:** open `effects.html`.

**Add a surprise:** put an `FX.add({ ... })` (for a letter) or an
`FX.addShow({ ... })` (for a finished word) into one of the files in
`js/effects/`. The top of `js/fx.js` shows how.

## Files

| | |
| --- | --- |
| `js/words.js` | the 160 words, their sounds and pictures |
| `js/game.js` | the game itself |
| `js/audio.js`, `js/sounds.js` | the voice and all noises |
| `js/fx.js`, `js/effects/` | the drawing kit, the surprises and the big shows |
| `js/stage.js`, `css/` | the little theatre, the letters and the keyboard |

## Made with

- Pictures: [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) by Microsoft, MIT licence (only the brick was drawn for this game)
- Letters: [Fredoka](https://github.com/hafontia/Fredoka-One) by the Fredoka project authors, SIL Open Font License
- Voice: made with [Kokoro-82M](https://github.com/hexgrad/kokoro), Apache licence 2.0

The licence texts of the pictures and the letters are in `licences/`.

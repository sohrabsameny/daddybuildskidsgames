/*
 * Puzzles about words, things and what belongs together. Nobody has to read anything.
 *   words    the voice says a word: which picture is it?      (like "Receptive Vocabulary")
 *   clues    what goes with it? as the nest goes with a bird  (like "Information" and "Comprehension")
 *   belong   three things belong together: which one, too?    (like "Similarities")
 *   pairs    one thing of every row: which belong together?   (like "Picture Concepts")
 *   story    what happens first, and what comes next?         (like "Picture Arrangement")
 *   missing  which part of the thing is gone?                 (like "Picture Completion")
 *
 * The answers come from tables in this file: what a word can mean, what lives where, what all things have in common,
 * which parts a thing has. check(p) looks everything up again and complains when a second answer would be right as well.
 */
(function (PW) {
  'use strict';
  const { s, g, range } = PW, FIELD = (...a) => PW.field(...a), HOLE = (...a) => PW.hole(...a);

  /* ------------------------------------------- pictures that the emoji do not have, drawn in the same way (32 x 32) */
  const OWN = {
    'x-lighthouse': '<path fill="#83cbff" d="M2 24h28v6H2z"/><path fill="#00a6ed" d="M2 26q3.5-2 7 0t7 0t7 0t7 0v4H2z"/><path fill="#636363" d="M7 25l3-3h12l3 3-1.5 3h-15z"/><path fill="#f4f4f4" d="M12.5 10h7l2.2 13H10.3z"/><path fill="#f92f60" d="M12.1 12.5h7.8l.6 3.6h-9zM11 19.2h10l.6 3.6H10.4z"/><path fill="#533566" d="M11 9h10v1.8H11z"/><path fill="#fcd53f" d="M13 4.8h6V9h-6z"/><path fill="#ca0b4a" d="M12 5l4-3.5L20 5z"/><path fill="#ffe89a" d="M11.5 5.6L2 3.5v6l9.5-2zM20.5 5.6L30 3.5v6l-9.5-2z"/>',
    'x-windmill': '<path fill="#86d72f" d="M2 27q14-3 28 0v3H2z"/><path fill="#f3ad61" d="M12.5 13h7l2.5 14.5H10z"/><path fill="#ca0b4a" d="M11.5 13.5q4.5-6 9 0z"/><path fill="#6d4534" d="M14.2 22.5a1.8 1.8 0 0 1 3.6 0v5h-3.6z"/><g transform="translate(16 12.5) scale(.8) translate(-16 -11)"><path fill="#e1d8ec" stroke="#533566" stroke-width="1" stroke-linejoin="round" d="M16.5 9.5L25 1l3 3-8.5 8.5zM17.5 11.5l8.5 8.5-3 3-8.5-8.5zM15.5 12.5L7 21l-3-3 8.5-8.5zM14.5 10.5L6 2l3-3 8.5 8.5z"/><circle cx="16" cy="11" r="2" fill="#533566"/></g>',
    'x-hive': '<path fill="#8c5543" d="M2 3.5q14-2.5 28 0v2.2q-14-2-28 0z"/><path fill="#ffb02e" d="M12 5h8a2.9 2.9 0 0 1 0 5.8h-8A2.9 2.9 0 0 1 12 5zM7.5 14.5h17a3.2 3.2 0 0 1 0 6.4h-17a3.2 3.2 0 0 1 0-6.4zM11.5 24.8h9a2.6 2.6 0 0 1 0 5.2h-9a2.6 2.6 0 0 1 0-5.2z"/><path fill="#fcd53f" d="M9.5 9.5h13a3 3 0 0 1 0 6h-13a3 3 0 0 1 0-6zM9 20h14a3 3 0 0 1 0 6H9a3 3 0 0 1 0-6z"/><circle cx="16" cy="19.5" r="3.2" fill="#6d4534"/>',
    'x-kennel': '<path fill="#00f397" d="M2 27.5h28V30H2z"/><path fill="#f3ad61" d="M5.5 14L16 5l10.5 9v14h-21z"/><path fill="#d67d00" opacity=".45" d="M5.5 18h21v1h-21zM5.5 23h21v1h-21z"/><path fill="#ca0b4a" d="M16 2L31 14.5l-2.2 2.6L16 6.6 3.2 17.1 1 14.5z"/><path fill="#321b41" d="M10.5 28v-6.5a5.5 5.5 0 0 1 11 0V28z"/><path fill="#fff" d="M13.3 11.4a1.1 1.1 0 1 1 1-1.5h3.4a1.1 1.1 0 1 1 1 1.5 1.1 1.1 0 1 1-1 1.5h-3.4a1.1 1.1 0 1 1-1-1.5z"/>',
    'x-iceberg': '<path fill="#e6f7ff" d="M3 23l5-12 5-3 4-6 6 7 6 14z"/><path fill="#a9dcf7" d="M17 2l6 7 6 14H18l2-8zM13 8l-1 8-3 7H3l5-12z"/><path fill="#00a6ed" d="M1 21q3.7-2.4 7.5 0t7.5 0 7.5 0 7.5 0v9H1z"/><path fill="#83cbff" d="M6 24.5h20l-4 4.5H11z"/>',
    'x-bamboo': '<path fill="#86d72f" d="M8 3h5v8H8zM8 12h5v8H8zM8 21h5v9H8zM18 2h5v11h-5zM18 14h5v9h-5zM18 24h5v6h-5z"/><path fill="#44911b" d="M7.3 10.6h6.4v1.8H7.3zM7.3 19.6h6.4v1.8H7.3zM17.3 12.6h6.4v1.8h-6.4zM17.3 22.6h6.4v1.8h-6.4z"/><path fill="#008463" d="M23 13q1-5 7.5-6.5Q30 12 23 13zM8 20q-1-5-7-6 0 5.5 7 6zM13 11q.5-4.5 4.5-6.5 1 5-4.5 6.5zM23 23q3-3.5 7.5-2.5-2 4.5-7.5 2.5z"/>',
    'x-grass': '<path fill="#44911b" d="M4 30Q5 17 1.5 10 9 16 9.5 30zM12 30q-1-17 2-26 4 10 3.5 26zM22 30q.5-14 8.5-20-4 9-3 20z"/><path fill="#86d72f" d="M7.5 30Q8.5 16 7 6q7 9 6.5 24zM16 30q1-15 6.5-23Q20 18 22.5 30zM19.5 30q4-10 8-13-2 6-1.5 13z"/><path fill="#6d4534" d="M2 28.5h28V30H2z"/>',
    'x-leaf': '<path fill="#44911b" d="M4 28.5Q3 11 15 5q7-3.5 14-3 1.5 9-3 16.5Q20 29 6.5 26z"/><path fill="#86d72f" d="M29 2q1.5 9-3 16.5Q20 29 6.5 26z"/><path fill="none" stroke="#1f5a10" stroke-width="1.5" stroke-linecap="round" d="M2.5 30Q10 19 23.5 8M12 20.5l-.8-8M12 20.5l8.5.8M17.2 14.5l-.4-6M17.2 14.5l7 .4"/>',
    'x-tadpole': '<path fill="#a9dcf7" d="M16 5c8 0 14.5 4.5 14.5 11S24 27 16 27 1.5 22.5 1.5 16 8 5 16 5z"/><path fill="#402a32" d="M12 11.8c4 .4 6 3.8 9.2 3.2s3.8-3 7.3-2c-2.5.8-2.8 4-6.5 5s-6-.6-9 1.8z"/><circle cx="10.5" cy="16" r="5.6" fill="#402a32"/><circle cx="8" cy="14.2" r="1.5" fill="#fff"/><circle cx="7.7" cy="14.3" r=".8" fill="#212121"/>',
    'x-nail': '<path fill="#9b9b9b" d="M21.5 3.5l7 7-2.2 2.2-2.4-2.4L6.5 27.7 3 29l1.3-3.5L21.7 8.1l-2.4-2.4z"/><path fill="#d3d3d3" d="M21.5 3.5l7 7-1 1-7-7zM21.7 8.1l1 1L4 27.8 3 29l1.3-3.5z"/>',
    'x-table': '<path fill="#6d4534" d="M4.5 13H8v15.5H5.5zM24 13h3.5l-1 15.5H24z"/><path fill="#8c5543" d="M5 12h22v4.5H5z"/><rect x="1.5" y="8.5" width="29" height="4.5" rx="1.5" fill="#a56953"/>',
    'x-cupboard': '<path fill="#6d4534" d="M7 27h3v3H7zM22 27h3v3h-3z"/><rect x="4.5" y="2" width="23" height="26" rx="1.5" fill="#a56953"/><path fill="#f3ad61" d="M6.5 4h8.8v15H6.5zM16.7 4h8.8v15h-8.8zM6.5 20.5h19V26h-19z"/><path fill="#6d4534" d="M13 10.5h1.3V13H13zM17.7 10.5H19V13h-1.3zM14 22.5h4v1.3h-4z"/>',
    'x-knife': '<g transform="rotate(45 16 16)"><path fill="#d3d3d3" d="M13.5 19V2.5q0-4.5 3-4.5t3 5v16z"/><path fill="#9b9b9b" d="M13.5 19V2.5q0-4 2.2-4.4V19z"/><rect x="13" y="18" width="7" height="15" rx="2.5" fill="#636363"/></g>',
    'x-key': '<path fill="#f9c23c" fill-rule="evenodd" d="M9 8.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15zm-2 5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z"/><path fill="#f9c23c" d="M15.5 14.2H29a1.8 1.8 0 0 1 0 3.6H15.5z"/><path fill="#d67d00" d="M20.5 17.8h2.8v4.7h-2.8zM25.5 17.8h3.3v6.2h-3.3z"/>',
    'x-shovel': '<g transform="rotate(45 16 16)"><rect x="14.7" y="-3" width="2.6" height="23" fill="#a56953"/><rect x="11.5" y="-4.5" width="9" height="3" rx="1.5" fill="#6d4534"/><path fill="#9b9b9b" d="M10 18h12v8q-1.5 6-6 8.5-4.5-2.5-6-8.5z"/><path fill="#d3d3d3" d="M16 18h6v8q-1.5 6-6 8.5z"/></g>',
  };
  const pic = (name, x, y, size, o) => { const e = PW.pic(name, x, y, size, o); if (OWN[name]) (e.tagName === 'svg' ? e : e.firstChild).innerHTML = OWN[name]; return e; };

  /* ================================================================== the voice says a word */
  /*
   * 'word picture level also ...': the picture is left out when it has the name of the word. "also" are all other
   * words of this list that somebody could say to the picture, and pictures that look too much alike:
   * such cards never lie beside the word.
   */
  const LIST = {
    beast: ['dog 1', 'cat 1', 'cow 1', 'horse 2', 'pig 2', 'bear 2', 'mouse 2', 'rabbit 2', 'sheep ewe 3 goat', 'lion 3 cat', 'monkey 3', 'elephant 3', 'goat 4 sheep', 'tiger 4 cat', 'giraffe 4', 'zebra 4 horse', 'panda 4 bear', 'fox 5 dog', 'wolf 5 dog fox', 'camel 5', 'kangaroo 5', 'squirrel chipmunk 5', 'deer 5', 'koala 6 bear', 'hedgehog 6', 'bat 6', 'hippopotamus 7', 'rhinoceros 7', 'gorilla 7 monkey', 'leopard 7 cat tiger', 'raccoon 8', 'beaver 8', 'llama 8 sheep camel', 'skunk 9', 'badger 9 skunk', 'otter 9 beaver', 'sloth 9 monkey', 'moose 10 deer', 'mammoth 10 elephant', 'bison 10 cow'],
    bird: ['bird 1', 'duck 2 bird goose', 'egg 2', 'chicken 3 bird rooster', 'owl 4 bird', 'penguin 4 bird', 'chick baby-chick 5 bird chicken duck', 'parrot 5 bird', 'feather 5', 'nest nest-with-eggs 5 egg', 'rooster 6 bird chicken', 'eagle 6 bird', 'swan 6 bird goose duck', 'goose 7 bird duck swan', 'peacock 7 bird', 'flamingo 8 bird', 'turkey 8 bird chicken peacock', 'dodo 10 bird'],
    crawl: ['fish 1', 'frog 2', 'snake 3 worm', 'butterfly 3', 'spider 3', 'bee honeybee 3', 'turtle 4', 'snail 4 shell', 'whale 4 fish', 'ant 4', 'dolphin 5 fish whale', 'shark 5 fish', 'crab 5', 'octopus 5 squid', 'crocodile 5 lizard', 'worm 5 snake', 'dinosaur t-rex 5 crocodile lizard', 'ladybug lady-beetle 6 beetle', 'shell spiral-shell 6 snail', 'caterpillar bug 6 worm', 'seal 7', 'jellyfish 7 octopus squid', 'lizard 7 crocodile', 'lobster 8 crab', 'mosquito 8', 'beetle 8', 'squid 9 octopus', 'scorpion 9', 'cricket 9', 'oyster 10 shell', 'coral 10'],
    fruit: ['apple red-apple 1', 'banana 1', 'orange tangerine 2', 'carrot 2', 'strawberry 3', 'grapes 3', 'lemon 3', 'pear 3', 'cherry cherries 3', 'tomato 3', 'potato 4', 'corn ear-of-corn 4', 'mushroom 4', 'watermelon 4', 'pineapple 5', 'peach 5', 'onion 5 garlic', 'cucumber 5', 'coconut 6', 'peas pea-pod 6', 'broccoli 6', 'kiwi kiwi-fruit 7', 'blueberries 7', 'avocado 8', 'garlic 8 onion', 'eggplant 8', 'chestnut 9'],
    meal: ['milk glass-of-milk 1 cup', 'bread 2', 'cheese cheese-wedge 2', 'cake birthday-cake 2', 'ice-cream soft-ice-cream 2', 'cookie 2', 'pizza 3', 'candy 3', 'chocolate chocolate-bar 3 candy', 'honey honey-pot 4', 'soup pot-of-food 4', 'sandwich 4 bread', 'popcorn 5 corn', 'pancakes 5', 'rice cooked-rice 5', 'doughnut 6', 'salad green-salad 6', 'lollipop 6 candy', 'spaghetti 6', 'pie 7 cake', 'croissant 7 bread', 'waffle 8', 'pretzel 8 bread'],
    ride: ['car automobile 1', 'bus 2 car', 'train locomotive 2', 'airplane 2', 'boat sailboat 2 ship', 'bicycle 3', 'truck delivery-truck 3 car', 'rocket 4', 'tractor 4', 'ship 4 boat', 'wheel 4', 'helicopter 5', 'motorcycle 5 bicycle', 'fire-engine 5 truck car', 'ambulance 6 car truck', 'taxi 6 car', 'scooter kick-scooter 6 motorcycle', 'skateboard 6', 'sled 6', 'wheelchair manual-wheelchair 7 chair', 'anchor 7', 'canoe 8 boat', 'parachute 8'],
    wear: ['shoe running-shoe 2', 'hat top-hat 2', 'socks 2', 'shirt t-shirt 3', 'dress 3', 'pants jeans 3', 'glasses 3', 'umbrella 3', 'gloves 4', 'crown 4 hat', 'ring 4', 'coat 4', 'bag handbag 4', 'scarf 5', 'boot hiking-boot 5 shoe', 'backpack 5 bag', 'watch 6 clock', 'shorts 6 pants', 'sunglasses 6 glasses', 'tie necktie 7 shirt', 'sandal thong-sandal 7 shoe', 'ribbon 7', 'helmet rescue-workers-helmet 8 hat', 'goggles 8 glasses sunglasses'],
    body: ['hand raised-hand 1', 'eye 2', 'ear 2', 'nose 2', 'mouth 2', 'foot 2', 'heart red-heart 2', 'tooth 3', 'bone 4', 'tongue 5 mouth', 'thumb thumbs-up 7 hand fist', 'brain 7', 'fist oncoming-fist 9 hand', 'lungs 10'],
    home: ['house 1', 'bed 1', 'ball soccer-ball 1', 'door 2', 'chair 2', 'key 2', 'cup hot-beverage 2', 'balloon 2', 'teddy-bear 2 bear', 'clock alarm-clock 3', 'spoon 3', 'bottle baby-bottle 3 milk', 'telephone 3', 'window 4', 'candle 4 fire', 'bell 4', 'present wrapped-gift 4', 'toothbrush 4', 'television 4', 'robot 4', 'kite 5', 'soap 5', 'lock locked 5', 'broom 5', 'bucket 5', 'basket 5', 'bathtub 5 shower', 'mirror 6', 'teapot 6', 'light-bulb 6', 'puzzle puzzle-piece 7', 'shower 7', 'dice game-die 7', 'jar 8', 'sponge 8', 'flashlight 8'],
    tool: ['book closed-book 1', 'pencil 2', 'scissors 3', 'camera 4', 'hammer 4', 'ladder 4', 'computer laptop 4', 'saw carpentry-saw 5', 'paintbrush 5', 'map world-map 5', 'letter envelope 5', 'ruler straight-ruler 6', 'magnet 6', 'needle sewing-needle 6 thread', 'newspaper 6', 'magnifying-glass magnifying-glass-tilted-left 7', 'battery 7', 'screwdriver 7', 'chain chains 7', 'thermometer 7', 'calendar 7', 'toolbox 7', 'telescope 8', 'microscope 8', 'wrench 8', 'compass 8', 'hook 8', 'plug electric-plug 8', 'thread 9 needle knot', 'hourglass hourglass-not-done 9', 'scales balance-scale 9', 'paper-clip paperclip 9', 'knot 10 thread', 'abacus 10', 'stethoscope 10', 'scroll 10'],
    music: ['drum 3', 'guitar 3', 'piano musical-keyboard 4', 'violin 6 guitar', 'trumpet 6', 'microphone 6', 'headphones headphone 6', 'flute 7', 'saxophone 8 trumpet', 'accordion 9 piano', 'maracas 10'],
    sky: ['sun 1', 'moon crescent-moon 1', 'star 1', 'tree deciduous-tree 1', 'flower tulip 1', 'fire 2', 'cloud 2', 'rainbow 3', 'snowman snowman-without-snow 3', 'rain cloud-with-rain 3 cloud', 'leaf maple-leaf 4', 'mountain snow-capped-mountain 4 volcano', 'castle 4', 'tent 4', 'sunflower 5 flower', 'rose 5 flower', 'snowflake 5', 'palm-tree 5 tree', 'bridge bridge-at-night 5', 'slide playground-slide 5', 'cactus 6', 'volcano 6 mountain fire', 'wave water-wave 6', 'island desert-island 6 tree palm-tree', 'lightning high-voltage 7', 'planet ringed-planet 7', 'windmill x-windmill 7', 'tornado 8', 'clover four-leaf-clover 8 leaf', 'fountain 8', 'factory 8', 'lighthouse x-lighthouse 8', 'log wood 9 tree', 'comet 9', 'satellite 9', 'sprout seedling 10 leaf'],
    people: ['baby 1', 'boy 2', 'girl 2', 'king person-with-crown 4 princess', 'doctor health-worker 4 scientist', 'princess 4 king', 'teacher 5', 'clown clown-face 5', 'firefighter 5', 'farmer 5', 'cook 5', 'police-officer 5 pilot', 'astronaut 6', 'mermaid person-merpeople 6', 'pilot 7 police-officer', 'artist 7', 'wizard person-mage 7', 'scientist 8 doctor', 'detective 8', 'mechanic 9'],
    mood: ['happy grinning-face-with-big-eyes 2 laughing', 'sad frowning-face 2 angry crying', 'crying loudly-crying-face 3 sad', 'angry angry-face 3 sad', 'hot hot-face 4 sick', 'cold cold-face 4', 'laughing face-with-tears-of-joy 5 happy crying', 'sick face-with-thermometer 5 hot sad', 'surprised astonished-face 6 scared', 'scared fearful-face 6 surprised cold', 'thinking thinking-face 7 sad', 'sneezing sneezing-face 8 sick crying', 'yawning yawning-face 8 sleeping', 'dizzy face-with-spiral-eyes 10 sick'],
    doing: ['running person-running 3', 'sleeping person-in-bed 3 bed', 'swimming person-swimming 3 glasses goggles sunglasses', 'walking person-walking 4 running', 'dancing woman-dancing 4', 'climbing person-climbing 5', 'writing writing-hand 5 hand pencil', 'clapping clapping-hands 6 hand', 'surfing person-surfing 6', 'skiing skier 6', 'hugging people-hugging 7', 'rowing person-rowing-boat 8 boat', 'juggling person-juggling 8', 'wrestling person-wrestling 9 hugging', 'kneeling person-kneeling 9'],
  };
  /*
   * words for a whole group: 'word level field-of-the-wrong-cards members - doubtful'. The doubtful ones are never shown
   * (a spider is no insect, but many people think so).
   */
  const GROUPS = [
    'fruit 5 fruit apple banana orange strawberry grapes lemon pear cherry pineapple peach kiwi blueberries watermelon - tomato coconut avocado cucumber eggplant corn peas chestnut',
    'vegetable 6 fruit carrot onion broccoli potato cucumber corn peas - tomato mushroom avocado eggplant garlic coconut chestnut',
    'tool 7 home hammer saw screwdriver wrench - broom bucket key lock flashlight sponge toothbrush ladder mirror basket light-bulb spoon bottle teapot telephone clock',
    'insect 8 crawl bee butterfly ant ladybug mosquito beetle cricket - spider scorpion caterpillar worm snail',
    'vehicle 8 tool car bus truck tractor motorcycle taxi ambulance',
    'furniture 9 home chair bed - door window mirror bathtub television clock shower telephone basket light-bulb',
    'instrument 9 home guitar violin trumpet flute drum saxophone accordion - bell telephone clock bottle',
    'reptile 10 crawl snake crocodile lizard turtle - frog worm dinosaur snail',
    'mammal 10 crawl whale dolphin seal - dinosaur',
  ];
  const WORDS = [], WORD = {}, SHOWS = {}, NAMED = {}, said = (text) => PW.lines({ ['w-' + text]: text.replace(/-/g, ' ') });
  for (const field in LIST) for (const line of LIST[field]) {
    const t = line.split(' '), n = isNaN(t[1]) ? 1 : 0, w = { id: 'w-' + t[0], text: t[0], pic: t[n], level: +t[n + 1], field, also: t.slice(n + 2) };
    WORDS.push(w); WORD[w.id] = NAMED[w.text] = SHOWS[w.pic] = w; said(w.text);
  }
  for (const line of GROUPS) {
    const [a, b] = line.split(' - '), [text, level, field, ...of] = a.split(' '), w = { id: 'w-' + text, text, level: +level, field, also: [], of, maybe: b ? b.split(' ') : [] };
    WORDS.push(w); WORD[w.id] = w; said(text);
  }
  /** could somebody say this word to this picture? */
  const calls = (w, name) => { const q = SHOWS[name]; return w.of ? w.of.includes(q.text) || w.maybe.includes(q.text) : q.text === w.text || q.also.includes(w.text); };
  /* cards; how many come from the same field; how far away in rarity: when all other cards are easy words, the rare one can be guessed */
  const WSTEPS = [null, { cards: 3 }, { cards: 3 }, { cards: 4 }, { cards: 4, near: 1 }, { cards: 4, near: 9 }, { cards: 5, near: 9 }, { cards: 5, near: 9, span: 3 }, { cards: 6, near: 9, span: 3 }, { cards: 6, near: 9, span: 4 }, { cards: 6, near: 9, span: 4 }];
  PW.kind({
    id: 'words', area: 'words', from: 4, ears: true, name: 'Listen and find the picture', test: 'Receptive Vocabulary', trains: 'listening, English words, and what they look like in writing',
    icon: () => [PW.pic('speaker-high-volume', 36, 40, 62), PW.pic('red-apple', 72, 70, 46)], say: (p) => p.word,
    make: (level, R) => PW.until(() => {
      const L = WSTEPS[level], want = level > 1 && R.chance(0.25) ? level - 1 : level, w = R.pick(WORDS.filter((x) => x.level === want)), name = w.of ? NAMED[R.pick(w.of)].pic : w.pic, others = [];
      // feelings and actions are compared with each other: a fish can swim too, and a cook can be happy
      const own = w.field === 'mood' || w.field === 'doing' ? 9 : L.near || 0, person = (x) => ['people', 'mood', 'doing'].includes(x.field);
      const good = (x) => !x.of && x !== w && !calls(w, x.pic) && !w.also.includes(x.text) && !others.includes(x) && !(w.level < 3 && person(w) && w.field !== 'mood' && person(x));
      const near = R.shuffle(WORDS.filter((x) => x.field === w.field && (w.of || Math.abs(x.level - w.level) <= (L.span || 9) || own > (L.near || 0)))), far = R.shuffle(WORDS.filter((x) => x.level <= Math.max(3, level + 1)));
      for (const x of near) if (others.length < Math.min(own, L.cards - 1) && good(x)) others.push(x);
      if (own === 9 && others.length < L.cards - 1) return null;
      for (const x of far) if (others.length < L.cards - 1 && good(x) && x.field !== w.field && !others.some((o) => o.field === x.field)) others.push(x);
      const cards = R.shuffle([name, ...others.map((x) => x.pic)]), p = { word: w.id, cards, answer: cards.indexOf(name) };
      return cards.length < L.cards || PW.kinds.words.check(p) ? null : p;
    }),
    check(p) { const ok = p.cards.map((c) => calls(WORD[p.word], c)), n = ok.filter(Boolean).length; return n !== 1 ? `${n} cards can be called ${p.word}` : ok[p.answer] ? '' : 'another card is right'; },
    view(p, ui) {
      const W = 330, H = 178, text = PW.LINES[p.word]; let disc, heard = !ui.demo;
      const c = ui.choice({
        ask: { w: W, h: H, draw: () => [disc = g(W / 2, H / 2, 1, 0, PW.shape('circle', 'white', 0, 0, 158), PW.pic('speaker-high-volume', -3, 0, 88))] },
        card: { w: 100, h: 100 }, cards: p.cards.map((n) => () => pic(n, 50, 50, 94)), answer: p.answer, ratio: 0.9, clue2: () => ui.say(p.word),
        // a wrong picture says its own name, then the word is heard again
        miss: (i) => { ui.say(SHOWS[p.cards[i]].id, p.word); },
        // the picture comes to the middle and the written word stands under it
        async after(ask, card) {
          const a = PW.sheet.mid(card.firstChild), b = PW.sheet.outside(ask, W / 2, 62), k = (124 * ask.getScreenCTM().a) / a.h, size = Math.min(54, (W * 1.75) / text.length), t = PW.text(text, W / 2, 150, size); t.setAttribute('opacity', 0); ask.append(t); card.classList.add('fly');
          await ui.tween(560, (q) => { card.style.transform = `translate(${(b.x - a.x) * q}px,${(b.y - a.y) * q}px) scale(${PW.lerp(1, k, q)})`; disc.setAttribute('opacity', Math.max(0, 1 - 1.8 * q)); });
          disc.remove(); ui.tween(300, (q) => t.setAttribute('opacity', q)); await Promise.race([ui.say(p.word), ui.wait(1500)]);
        },
      });
      ui.tap(disc, () => { heard = true; ui.say(p.word); ui.tween(260, (q) => disc.setAttribute('transform', PW.move(W / 2, H / 2, 1 - 0.07 * Math.sin(q * Math.PI)))); }, { label: 'Say it again' });
      // in the example the hand shows first that the loudspeaker can be pressed
      return { ...c, next: () => (heard ? c.next() : { tap: disc }) };
    },
  });

  /* ================================================================== what goes with what */
  /*
   * name: [from which level it is asked in two rows, pairs, doubtful pairs]. Double blanks part the groups: 'cow a b' means the
   * pairs cow-a and cow-b, read from left to right ("the cow gives us a"). The doubtful pairs could be meant too, so they are
   * never right, and they never lie on the table when this relation (or one that means nearly the same) is asked.
   */
  const LINKS = {
    gives: [4, 'cow glass-of-milk  honeybee honey-pot  chicken egg  ewe yarn', 'cow cheese-wedge meat-on-bone  chicken feather baby-chick hatching-chick nest-with-eggs meat-on-bone cooking pot-of-food  ewe scarf socks gloves glass-of-milk meat-on-bone'],
    home: [4, 'bird nest-with-eggs  honeybee x-hive  spider spider-web  dog x-kennel  person-with-crown castle  camel desert  penguin x-iceberg  fish water-wave  monkey palm-tree  chipmunk deciduous-tree  boy house  mouse hole',
      'bird deciduous-tree palm-tree cloud house x-leaf empty-nest x-kennel  honeybee deciduous-tree  bug deciduous-tree palm-tree  camel palm-tree cactus  cat house x-kennel  dog house  lion desert x-grass  fish x-iceberg  person-with-crown house  penguin water-wave cloud-with-snow snowflake ice nest-with-eggs empty-nest  monkey deciduous-tree house  chipmunk hole palm-tree x-leaf x-grass nest-with-eggs  boy school castle desert palm-tree  mouse house x-grass castle deciduous-tree  spider house x-leaf deciduous-tree palm-tree hole castle  rabbit hole x-grass  frog water-wave x-leaf x-grass  x-tadpole water-wave  eagle cloud nest-with-eggs'],
    eats: [4, 'rabbit carrot  monkey banana  chipmunk chestnut  mouse cheese-wedge  dog bone  cat fish  bird worm  panda x-bamboo  cow x-grass  lion meat-on-bone  bear honey-pot  baby baby-bottle  bug x-leaf  chicken ear-of-corn  frog fly',
      'honeybee tulip rose cherry-blossom bouquet honey-pot  rabbit x-grass x-leaf ear-of-corn x-bamboo chestnut red-apple banana  monkey palm-tree coconut x-leaf x-grass x-bamboo carrot ear-of-corn chestnut red-apple  chipmunk ear-of-corn x-leaf x-grass carrot banana red-apple  dog meat-on-bone fish cheese-wedge egg pot-of-food  cat mouse glass-of-milk bird meat-on-bone bone cheese-wedge  bird fish fly bug red-apple ear-of-corn chestnut x-grass x-leaf banana carrot bread  panda x-leaf x-grass carrot banana red-apple  cow x-leaf ear-of-corn x-bamboo carrot  bear fish meat-on-bone chestnut x-leaf x-grass ear-of-corn worm egg red-apple bone x-hive x-bamboo carrot banana  camel x-grass x-leaf carrot ear-of-corn  baby glass-of-milk banana carrot cheese-wedge honey-pot fish ear-of-corn chestnut meat-on-bone  chicken worm x-grass x-leaf fly carrot  frog worm fish  mouse bread ear-of-corn chestnut carrot x-grass x-leaf meat-on-bone banana worm honey-pot  lion zebra bone fish cat cow  bug red-apple x-grass ear-of-corn x-bamboo carrot banana deciduous-tree palm-tree  horse carrot red-apple x-grass  ewe x-grass x-leaf  penguin fish  spider fly bug  boy red-apple banana  fish worm fly x-grass  pig ear-of-corn carrot'],
    wears: [4, 'raised-hand gloves  foot socks  eye glasses  ear headphone  leg jeans  person-with-crown crown  firefighter rescue-workers-helmet  student graduation-cap',
      'raised-hand ring watch  foot running-shoe  eye sunglasses  ear glasses  leg socks running-shoe  person-with-crown top-hat gloves socks jeans glasses headphone  firefighter gloves socks jeans glasses headphone  student gloves socks jeans glasses headphone backpack'],
    helps: [5, 'cloud-with-rain umbrella  sun sunglasses  cloud-with-snow scarf  fire fire-extinguisher  night-with-stars flashlight  face-with-thermometer health-worker',
      'cloud-with-rain house castle x-kennel closed-umbrella sun  sun umbrella closed-umbrella cloud cloud-with-rain cloud-with-snow night-with-stars crescent-moon ice x-iceberg top-hat house palm-tree deciduous-tree glasses  cloud-with-snow gloves umbrella sled socks jeans house sunglasses fire sun  fire firefighter fire-engine droplet water-wave ice x-iceberg snowflake cloud-with-snow wind-face cloud-with-rain  night-with-stars light-bulb candle bed crescent-moon sun star house glasses  face-with-thermometer pill bed hospital ambulance honey-pot pot-of-food scarf glass-of-milk carrot banana stethoscope'],
    drives: [5, 'farmer tractor  firefighter fire-engine  police-officer police-car  astronaut rocket  pilot airplane  health-worker ambulance', 'pilot helicopter  mechanic automobile  farmer horse'],
    works: [5, 'cook cooking  artist artist-palette  scientist microscope  mechanic wrench  singer microphone  construction-worker hammer  detective magnifying-glass-tilted-left  health-worker stethoscope  person-mage magic-wand',
      'cook spoon pot-of-food fork-and-knife-with-plate  artist paintbrush framed-picture pencil  scientist test-tube telescope magnifying-glass-tilted-left laptop  mechanic toolbox hammer automobile nut-and-bolt carpentry-saw  singer musical-notes guitar headphone  construction-worker house houses building-construction brick wrench carpentry-saw wood x-nail  detective footprints microscope flashlight  health-worker syringe microscope pill  person-mage top-hat  firefighter fire-extinguisher rescue-workers-helmet  teacher closed-book pencil'],
    many: [5, 'closed-book books  house houses  musical-note musical-notes  red-heart two-hearts  bust-in-silhouette busts-in-silhouette  droplet sweat-droplets  star sparkles', 'egg nest-with-eggs  droplet cloud-with-rain  star night-with-stars'],
    uses: [6, 'key locked  carpentry-saw wood  hammer x-nail  wrench nut-and-bolt  pencil page-facing-up  paintbrush framed-picture  spoon pot-of-food  toothbrush tooth  scissors page-facing-up  sewing-needle t-shirt  soap raised-hand  sponge fork-and-knife-with-plate',
      'carpentry-saw raised-hand deciduous-tree chair x-bamboo x-nail door palm-tree house  key raised-hand door house castle unlocked luggage purse automobile police-car ambulance fire-engine tractor airplane  hammer raised-hand wood nut-and-bolt framed-picture house  wrench raised-hand wheel x-nail automobile bicycle police-car ambulance fire-engine tractor airplane rocket  pencil raised-hand closed-book envelope framed-picture open-book newspaper wood  pen page-facing-up envelope closed-book  feather page-facing-up  paintbrush raised-hand artist-palette page-facing-up house door wood x-kennel  spoon raised-hand fork-and-knife-with-plate honey-pot glass-of-milk egg cooking  fork-and-knife-with-plate pot-of-food meat-on-bone fish  toothbrush raised-hand mouth tongue  scissors raised-hand yarn t-shirt scarf jeans socks sewing-needle x-leaf x-grass envelope  sewing-needle raised-hand jeans socks scarf gloves yarn hole  soap foot fork-and-knife-with-plate pot-of-food socks jeans gloves scarf t-shirt glasses bathtub tooth  gloves raised-hand  yarn t-shirt  artist-palette framed-picture  sponge raised-hand bathtub glasses pot-of-food t-shirt foot droplet framed-picture house automobile police-car ambulance fire-engine tractor airplane'],
    way: [6, 'locomotive railway-track  sailboat water-wave  airplane cloud  automobile motorway  rocket ringed-planet', 'bicycle motorway  rocket crescent-moon star night-with-stars cloud  airplane star  airplane-departure cloud  airplane-arrival cloud  helicopter cloud  bird cloud  ship water-wave  motor-boat water-wave  police-car motorway  ambulance motorway  fire-engine motorway  tractor motorway'],
    part: [6, 'bicycle wheel  deciduous-tree x-leaf  eagle feather  house door  closed-book page-facing-up  pig pig-nose  snail spiral-shell', 'bicycle bell  automobile wheel door  police-car wheel door  ambulance wheel door  fire-engine wheel door  tractor wheel  locomotive wheel  airplane wheel wing door feather  house window brick wood  castle door window brick  school door window  hospital door window  hut door wood  derelict-house door window  x-kennel door wood  eagle wing  bird feather  rooster feather  chicken feather  baby-chick feather  penguin feather  boar pig-nose  deciduous-tree wood red-apple chestnut cherries cherry-blossom  tulip x-leaf  rose x-leaf  sunflower x-leaf  seedling x-leaf  palm-tree x-leaf coconut  x-bamboo x-leaf  carrot x-leaf  cherries x-leaf  red-apple x-leaf  ear-of-corn x-leaf  books closed-book page-facing-up  open-book page-facing-up  newspaper page-facing-up  envelope page-facing-up'],
    into: [6, 'envelope postbox  hammer toolbox  t-shirt luggage  coin purse  closed-book backpack  soccer-ball goal-net', 'coin money-bag  t-shirt backpack basket wastebasket  closed-book luggage postbox wastebasket  envelope backpack purse luggage wastebasket  hammer backpack luggage  soccer-ball backpack luggage wastebasket  newspaper postbox backpack luggage wastebasket  page-facing-up envelope  socks luggage'],
    sexes: [6, 'boy girl  man woman  old-man old-woman  prince princess  rooster chicken  ram ewe', 'person-with-crown princess'],
    becomes: [7, 'bug butterfly  baby-chick chicken  seedling deciduous-tree  x-tadpole frog  egg hatching-chick  cherry-blossom cherries  boy man  girl woman',
      'egg chicken baby-chick bird cooking rooster x-tadpole frog bug butterfly penguin fish fly worm eagle owl  hatching-chick baby-chick chicken rooster  baby-chick rooster bird  baby boy girl man  boy old-man  girl old-woman  seedling tulip sunflower wood x-leaf palm-tree red-apple cherries cherry-blossom rose ear-of-corn carrot potato x-bamboo x-grass sheaf-of-rice  cherry-blossom red-apple deciduous-tree  deciduous-tree cherries  cherries deciduous-tree  man old-man  woman old-woman  chestnut deciduous-tree  red-apple deciduous-tree seedling'],
    made: [7, 'ear-of-corn popcorn  potato french-fries  glass-of-milk cheese-wedge  wood chair  yarn scarf  sheaf-of-rice bread  egg cooking  red-apple pie  brick house  snowflake snowman-without-snow',
      'glass-of-milk soft-ice-cream chocolate-bar pie bread cookie cooking birthday-cake  cherries pie  wood fire house door pencil page-facing-up hammer paintbrush deciduous-tree x-kennel hut framed-picture artist-palette  yarn socks gloves t-shirt  sheaf-of-rice cooked-rice pie popcorn  egg birthday-cake hatching-chick baby-chick chicken pie bread  brick castle  snowflake ice droplet cloud-with-snow x-iceberg snow-capped-mountain  ear-of-corn bread  potato pot-of-food pie bread cooking  seedling wood  cow cheese-wedge  deciduous-tree chair house door pencil page-facing-up'],
    opposite: [8, 'sun crescent-moon  hot-face cold-face  fire ice  open-book closed-book  umbrella closed-umbrella  unlocked locked  thumbs-up thumbs-down  nest-with-eggs empty-nest  speaker-high-volume muted-speaker  slightly-smiling-face slightly-frowning-face  battery low-battery  airplane-departure airplane-arrival',
      'sun night-with-stars cloud cloud-with-rain snowflake cloud-with-snow star ice x-iceberg  fire droplet snowflake water-wave fire-extinguisher x-iceberg cloud-with-snow cloud-with-rain  slightly-smiling-face loudly-crying-face  hot-face ice snowflake  cold-face sun fire  boy girl  man woman  thumbs-up slightly-frowning-face  thumbs-down slightly-smiling-face'],
    broken: [8, 'red-heart broken-heart  chains broken-chain  rose wilted-flower  house derelict-house', 'egg hatching-chick  battery low-battery  tulip wilted-flower'],
    sense: [8, 'ear musical-note  eye rainbow  nose rose  tongue lollipop', 'ear bell speaker-high-volume musical-notes headphone microphone guitar  eye star sun framed-picture crescent-moon lollipop rose  nose tulip bouquet pot-of-food pie lollipop  mouth lollipop  tongue honey-pot soft-ice-cream pie'],
    wild: [9, 'cat tiger  dog wolf  pig boar  cow bison  horse zebra', 'cat lion leopard  dog fox  cow water-buffalo'],
    energy: [9, 'automobile fuel-pump  sailboat wind-face  flashlight battery  light-bulb electric-plug  bicycle leg  fire wood  x-windmill wind-face', 'bicycle foot wheel battery electric-plug  soccer-ball leg foot  automobile wheel battery electric-plug horse key  light-bulb battery  flashlight electric-plug light-bulb low-battery  sailboat water-wave  fire wind-face fuel-pump deciduous-tree house  airplane fuel-pump  mobile-phone battery electric-plug  laptop battery electric-plug  low-battery electric-plug  kite wind-face'],
    // long ago and today
    once: [10, 'candle light-bulb  horse automobile  hourglass-done watch  feather pen  telephone mobile-phone  abacus laptop  sailboat ship', 'candle flashlight  horse bicycle motorcycle tractor locomotive  hourglass-done alarm-clock  feather pencil laptop  abacus mobile-phone  sailboat motor-boat airplane  telephone laptop'],
    // a machine that can do the same
    like: [10, 'bird airplane  eye camera  ear microphone  brain laptop  mouth speaker-high-volume', 'bird helicopter kite rocket  eagle airplane  eye telescope microscope television magnifying-glass-tilted-left  ear headphone speaker-high-volume telephone  brain mobile-phone  mouth microphone telephone'],
    // what belongs together in still another way: never asked, but it makes good wrong cards
    with: [99, 'cat yarn paw-prints  dog paw-prints soccer-ball  honeybee tulip  bird cloud feather  spider fly  cat deciduous-tree  rabbit egg magic-wand top-hat  lion crown  frog crown castle  penguin egg  honeybee x-leaf x-grass  sun magnifying-glass-tilted-left sunflower desert x-grass x-leaf deciduous-tree  crescent-moon star owl bed  night-with-stars bed owl x-kennel rocket  foot footprints soccer-ball leg  leg soccer-ball foot bone  sailboat anchor desert-island  baby teddy-bear  boy backpack kite girl  girl teddy-bear boy  man woman necktie  person-with-crown princess  farmer cow x-grass ear-of-corn  firefighter fire  astronaut ringed-planet  pilot cloud  police-officer locked  health-worker hospital  construction-worker house  student school closed-book  locomotive ticket fire  airplane luggage  rocket star  tooth red-apple mouth  toothbrush soap  soccer-ball running-shoe trophy  mouse cat mouse-trap  cheese-wedge bread  candle birthday-cake  snowflake sled  cloud-with-rain rainbow cloud x-grass x-leaf deciduous-tree droplet water-wave  cloud-with-snow snowman-without-snow x-iceberg  seedling droplet sun  fire tent cooking pot-of-food meat-on-bone deciduous-tree house  wind-face kite  fish fork-and-knife-with-plate pot-of-food fishing-pole  penguin fish  deciduous-tree bird  pencil straight-ruler artist-palette  scissors straight-ruler pencil  sewing-needle scissors  wood fire  hammer wrench house  wrench hammer  envelope pencil page-facing-up  t-shirt sewing-needle jeans  coin gem-stone  closed-book glasses pencil  newspaper glasses hot-beverage pencil  bouquet wrapped-gift honeybee  umbrella sun cloud-with-rain  closed-umbrella cloud-with-rain sun  bug butterfly  baby-chick egg  frog lotus  x-tadpole fish  cherry-blossom honeybee deciduous-tree  ear nose  eye nose mouth  nose sneezing-face mouth  tongue mouth tooth  mouth tongue tooth toothbrush red-apple  brain closed-book graduation-cap light-bulb  camel sun  bear deciduous-tree  panda deciduous-tree  chicken farmer  ewe wolf farmer  cow farmer  pig x-grass farmer  horse carousel-horse farmer  snail x-leaf x-grass cloud-with-rain  flashlight night-with-stars tent  light-bulb night-with-stars candle  x-windmill sheaf-of-rice bread  red-heart love-letter kiss-mark  chains locked  rose red-heart honeybee tulip  house key hut  musical-note guitar ear  star crescent-moon rocket  droplet cloud-with-rain umbrella  bust-in-silhouette footprints  ear-of-corn farmer  potato farmer carrot  glass-of-milk cookie baby bread pie cooking popcorn  yarn sewing-needle  sheaf-of-rice farmer tractor  red-apple worm  brick construction-worker  hot-face sun fire  cold-face snowflake scarf  ice penguin snowflake soft-ice-cream  open-book glasses books  unlocked key door  locked chains door  thumbs-up raised-hand  thumbs-down raised-hand  nest-with-eggs bird deciduous-tree  empty-nest bird egg deciduous-tree  speaker-high-volume musical-note ear  muted-speaker ear musical-note  slightly-smiling-face red-heart sun  slightly-frowning-face broken-heart cloud-with-rain  battery flashlight mobile-phone  low-battery electric-plug flashlight  airplane-departure luggage cloud  airplane-arrival luggage cloud  old-man glasses white-cane  prince castle crown  rooster feather ear-of-corn  ram yarn x-grass  spoon cook  soap bathtub  sponge soap  candle fire  hourglass-done desert  feather bird wing eagle  telephone ear bell  abacus school student  laptop battery mobile-phone student', ''],
  };
  /* relations that mean nearly the same: when one is shown, a card that stands in the other could be defended too */
  const KIN = [['drives', 'works'], ['becomes', 'made', 'broken', 'once', 'gives'], ['home', 'way', 'into'], ['opposite', 'sexes', 'broken'], ['helps', 'wears'], ['like', 'sense', 'energy', 'part'], ['once', 'like']];
  const PAIRS = [];                                    // { a, b, rel, sure }
  for (const rel in LINKS) LINKS[rel].slice(1).forEach((text, k) => {
    for (const group of text ? text.split('  ') : []) {
      const [a, ...more] = group.split(' ');
      for (const b of more) { PAIRS.push({ a, b, rel, sure: !k }); if (rel === 'opposite') PAIRS.push({ a: b, b: a, rel, sure: !k }); }
    }
  });
  const kin = (rel) => new Set([rel, ...KIN.filter((l) => l.includes(rel)).flat()]), EVERY = new Set(Object.keys(LINKS));
  /** everything that stands to c in one of these relations, read forwards or backwards */
  const linked = (c, rels, back) => PAIRS.filter((q) => rels.has(q.rel) && (back ? q.b : q.a) === c).map((q) => (back ? q.a : q.b));
  const around = (c) => new Set([...linked(c, EVERY), ...linked(c, EVERY, true)]);
  /** how a row of two pictures can be read */
  const reads = (a, b) => PAIRS.flatMap((q) => (q.rel === 'with' ? [] : q.a === a && q.b === b ? [{ ...q, back: false }] : q.a === b && q.b === a ? [{ ...q, back: true }] : []));
  /*
   * one: only one row; own: wrong cards are what others have in the same relation. In two rows: other: how many wrong cards
   * belong to the picture too, but in another way; back: how often the rows are read backwards
   */
  const CSTEPS = [
    null, { cards: 3, one: 'gives home eats wears helps' }, { cards: 4, one: 'gives home eats helps uses works drives' }, { cards: 4, one: 'gives eats home wears works drives uses part into becomes made', own: 1 },
    { cards: 3, other: 1 }, { cards: 4, other: 1 }, { cards: 4, other: 2 }, { cards: 5, other: 2, back: 0.25 }, { cards: 5, other: 3, back: 0.4 }, { cards: 5, other: 3, back: 0.4 }, { cards: 6, other: 4, back: 0.5 },
  ];
  // nearly everything goes with a person or a hand: there the wrong cards must come from the same relation
  const MANY = new Set('boy girl baby man woman person-with-crown'.split(' ')), OWN_ONLY = new Set(['wears', 'works', 'drives']);
  PW.kind({
    id: 'clues', area: 'words', chapter: PW.since(4), from: 4, name: 'What goes with it?', line: 'clues', test: 'Information, Comprehension', trains: 'knowing how things belong together, comparing relations',
    icon: () => [pic('honeybee', 25, 27, 44), PW.line('M50 27H57', 'ink', 5), pic('honey-pot', 80, 27, 38), pic('cow', 25, 74, 46), PW.line('M50 74H57', 'ink', 5), HOLE(62, 56, 36, 36)],
    make: (level, R) => PW.until(() => {
      const L = CSTEPS[level], rel = R.pick(L.one ? L.one.split(' ') : Object.keys(LINKS).filter((k) => LINKS[k][0] <= level && LINKS[k][0] >= level - 1)), back = rel !== 'into' && R.chance(L.back || 0);                      // many things fit into a bag
      const list = R.shuffle(PAIRS.filter((q) => q.sure && q.rel === rel && !(L.one && MANY.has(q.a)))).map((q) => (back ? [q.b, q.a] : [q.a, q.b])), [ask, right] = list[0], cards = [right];
      const add = (names, n) => { for (const x of R.shuffle(names)) if (n > 0 && cards.length < L.cards && x !== ask && !cards.includes(x)) { cards.push(x); n--; } }, same = list.slice(1).map((q) => q[1]);
      let row = null, more = null;
      if (L.one) {
        if (!L.own && !OWN_ONLY.has(rel)) add(PAIRS.filter((q) => q.sure && q.rel !== rel && L.one.split(' ').includes(q.rel)).map((q) => q.b).filter((x) => !related(ask, x)), 9);
        add(same.filter((x) => !related(ask, x)), 9);
      } else {
        row = list[1]; if (row.includes(ask) || row.includes(right)) return null;
        const no = new Set(linked(ask, kin(rel), back)), near = [...around(ask)].filter((x) => !no.has(x) && !row.includes(x)); if (near.length < L.other) return null;
        add(near, L.other); add(same.filter((x) => !no.has(x)), 9); more = list.slice(2).find((q) => !q.includes(ask) && !cards.includes(q[1]) && !cards.includes(q[0])) || null;
        add(PAIRS.filter((q) => q.sure && q.rel !== 'with').map((q) => q.b).filter((x) => !no.has(x)), 9);
      }
      const mixed = R.shuffle(cards), p = { row, more, ask, cards: mixed, answer: mixed.indexOf(right) };
      return cards.length < L.cards || PW.kinds.clues.check(p) ? null : p;
    }),
    /** reads the first row like a stranger: every relation that could be meant, in both directions, and all that mean nearly the same */
    check(p) {
      let fits;
      if (p.row) {
        const ways = reads(...p.row), second = reads(p.ask, p.cards[p.answer]);
        if (!ways.some((w) => w.sure && second.some((t) => t.sure && t.rel === w.rel && t.back === w.back))) return 'the two rows do not show the same relation';
        const ok = new Set(ways.flatMap((w) => linked(p.ask, kin(w.rel), w.back))); fits = p.cards.map((c) => ok.has(c));
      } else fits = p.cards.map((c) => related(p.ask, c));
      const n = fits.filter(Boolean).length; return n !== 1 ? `${n} cards fit` : fits[p.answer] ? '' : 'another card fits';
    },
    view(p, ui) {
      const two = !!p.row, y = two ? 136 : 4, el = {}, cell = (name, x, y0) => g(0, 0, 1, 0, FIELD(x, y0, 118, 118), pic(name, x + 59, y0 + 59, 100));
      const arrow = (y0) => { const d = `M141 ${y0 + 59}H188M168 ${y0 + 38}L190 ${y0 + 59}L168 ${y0 + 80}`, on = PW.line(d, 'yellow', 10, { opacity: 0 }); return { el: g(0, 0, 1, 0, PW.line(d, 'grey', 10), on), on }; };
      const lit = (a, from, to) => ui.tween(240, (t) => a.on.setAttribute('opacity', PW.lerp(from, to, t))), first = arrow(4), second = arrow(y);
      /** shows once more how the first two belong together, then looks at the open place */
      async function again() {
        if (two) { ui.flash(el.a, 'yes'); await lit(first, 0, 1); ui.flash(el.b, 'yes'); await ui.wait(420); }
        ui.flash(el.c, 'yes'); await lit(second, 0, 1); await ui.wait(420); lit(first, 1, 0); await lit(second, 1, 0);
      }
      return ui.choice({
        ask: { w: 330, h: y + 122, draw: () => [two && [el.a = cell(p.row[0], 4, 4), first.el, el.b = cell(p.row[1], 208, 4)], el.c = cell(p.ask, 4, y), second.el, el.hole = HOLE(208, y, 118, 118)] },
        card: { w: 100, h: 100 }, cards: p.cards.map((n) => () => pic(n, 50, 50, 92)), answer: p.answer, names: p.cards.map(label), gap: { x: 267, y: y + 59, scale: 100 / 92 }, ratio: 1.05, miss: again,
        async clue(ask) { if (!two) { ui.ring([el.c, el.hole], { pad: 1 }); return; } ui.ring([el.a, el.b], { pad: 1, ms: 1700 }); await ui.wait(1700); ui.ring([el.c, el.hole], { pad: 1, ms: 1700 }); },
        // a second example of the same relation is laid over the first
        async clue2(ask) {
          if (!p.more) return; const over = g(0, 0, 1, 0, cell(p.more[0], 4, 4), cell(p.more[1], 208, 4)); over.setAttribute('opacity', 0); ask.append(over);
          await ui.tween(400, (t) => over.setAttribute('opacity', t)); await ui.wait(3000); await ui.tween(400, (t) => over.setAttribute('opacity', 1 - t)); over.remove();
        },
        async after() { el.hole.replaceWith(FIELD(208, y, 118, 118)); if (two) await lit(first, 0, 1); await lit(second, 0, 1); },
      });
    },
  });

  /* ================================================================== what things have in common */
  const GROUP = {
    beast: 'dog cat cow horse pig rabbit mouse ewe goat lion tiger elephant giraffe monkey zebra bear panda fox wolf camel kangaroo chipmunk hedgehog rhinoceros deer leopard bat polar-bear ram bison moose water-buffalo',
    creep: 'snake turtle lizard crocodile frog snail worm spider sauropod',
    insect: 'ant honeybee butterfly lady-beetle fly cricket mosquito beetle',
    bird: 'bird duck owl penguin chicken rooster eagle swan parrot flamingo peacock goose baby-chick',
    sea: 'fish tropical-fish shark whale dolphin octopus crab seal blowfish',
    fruit: 'red-apple banana tangerine strawberry grapes lemon pear cherries pineapple peach watermelon',
    veg: 'carrot potato onion broccoli ear-of-corn cucumber garlic',
    nuts: 'coconut tomato mushroom chestnut peanuts',
    sweet: 'candy lollipop chocolate-bar cookie birthday-cake doughnut soft-ice-cream',
    meal: 'bread cheese-wedge pizza honey-pot popcorn egg',
    drink: 'glass-of-milk beverage-box hot-beverage cup-with-straw baby-bottle',
    plant: 'deciduous-tree evergreen-tree palm-tree cactus tulip sunflower rose cherry-blossom hibiscus blossom hyacinth lotus seedling potted-plant herb x-bamboo',
    road: 'automobile bus bicycle motorcycle delivery-truck tractor fire-engine ambulance police-car',
    rail: 'locomotive train tram metro high-speed-train',
    boat: 'sailboat ship canoe motor-boat speedboat',
    ride: 'airplane helicopter rocket skateboard roller-skate sled',
    wear: 'running-shoe hiking-boot thong-sandal socks top-hat billed-cap womans-hat t-shirt dress jeans gloves scarf',
    deck: 'crown rescue-workers-helmet ring glasses sunglasses watch',
    home: 'chair bed couch-and-lamp x-table x-cupboard door window key candle bell toothbrush soap sponge bathtub shower razor broom basket bucket light-bulb flashlight television radio telephone mobile-phone alarm-clock stopwatch mantelpiece-clock hourglass-done umbrella teapot spoon fork-and-knife chopsticks x-knife',
    tool: 'hammer carpentry-saw screwdriver wrench x-shovel ladder toolbox scissors',
    desk: 'pencil pen crayon paintbrush fountain-pen closed-book straight-ruler backpack laptop newspaper envelope roll-of-paper world-map ticket microscope telescope magnifying-glass-tilted-left thermometer balance-scale',
    music: 'drum guitar musical-keyboard violin trumpet saxophone accordion flute maracas postal-horn',
    toy: 'teddy-bear soccer-ball basketball volleyball baseball tennis balloon kite yo-yo puzzle-piece game-die skis ice-skate',
    sky: 'sun crescent-moon star cloud cloud-with-rain rainbow snowflake high-voltage ringed-planet comet fire water-wave volcano snow-capped-mountain ice snowman-without-snow droplet',
    build: 'house castle tent school factory hut hospital x-lighthouse x-windmill x-kennel x-hive nest-with-eggs spider-web',
    box: 'luggage handbag purse wastebasket package wrapped-gift',
    rest: 'coin wheel feather yarn wood spiral-shell red-heart maple-leaf stethoscope pill adhesive-bandage',
    body: 'raised-hand foot ear eye nose mouth tooth leg',
    folk: 'baby boy girl man woman old-man old-woman', job: 'firefighter police-officer cook farmer astronaut pilot health-worker',
  };
  /*
   * name: [from which level it is asked (0 = never), field, sure, doubtful]. A tag with a field is a small group inside of a big
   * one: there the wrong cards come from the big one ("animals of the sea" among other animals). Doubtful means: somebody could
   * say so. A doubtful picture is never right and never wrong when the tag matters. The tags that are never asked only keep
   * puzzles away in which somebody could find another reason. @beast stands for all names of the group.
   */
  const TAGS = {
    animal: [1, '', '@beast @creep @insect @bird @sea', '@folk @job teddy-bear spiral-shell'],
    fruit: [1, '', '@fruit', 'coconut tomato cucumber ear-of-corn chestnut peanuts beverage-box'],
    vehicle: [1, '', '@road @rail @boat airplane helicopter rocket', 'skateboard roller-skate sled skis ice-skate horse camel elephant balloon kite wheel pilot'],
    clothes: [1, '', '@wear', '@deck backpack handbag purse roller-skate ice-skate umbrella skis yarn adhesive-bandage'],
    food: [2, '', '@fruit @veg @nuts @sweet @meal', '@drink @sea teapot cow pig ewe goat chicken rooster duck goose rabbit ram bison deer nest-with-eggs spoon fork-and-knife chopsticks x-knife cook farmer x-hive herb pill snail moose water-buffalo baby-chick'],
    music: [2, '', '@music', 'bell bird parrot rooster radio television laptop mobile-phone telephone cricket ear'],
    people: [2, '', '@folk @job', 'teddy-bear snowman-without-snow monkey @body'],
    bird: [3, '', '@bird', 'bat feather nest-with-eggs egg butterfly'],
    tool: [3, '', 'hammer carpentry-saw screwdriver wrench x-shovel', 'toolbox ladder scissors paintbrush broom key bucket flashlight straight-ruler pencil magnifying-glass-tilted-left x-knife spoon fork-and-knife razor wheel wood balance-scale thermometer microscope sponge pen firefighter farmer basket umbrella toothbrush chopsticks stethoscope telescope fountain-pen crayon'],
    furniture: [3, '', 'chair bed couch-and-lamp x-table x-cupboard', 'bathtub television door window mantelpiece-clock light-bulb basket musical-keyboard x-kennel radio wastebasket shower ladder'],
    plant: [3, '', '@plant', 'maple-leaf @fruit @veg @nuts wood'],
    toy: [3, '', 'teddy-bear yo-yo balloon kite puzzle-piece game-die soccer-ball', 'basketball volleyball baseball tennis skateboard roller-skate sled crayon drum locomotive train automobile airplane helicopter tractor bucket x-shovel ice-skate skis horse duck musical-keyboard mobile-phone laptop television maracas @road @rail @boat rocket @music sauropod castle snowman-without-snow'],
    ball: [3, '', 'soccer-ball basketball volleyball baseball', 'tennis yo-yo sun balloon tangerine ringed-planet coconut yarn'],
    body: [3, '', '@body', 'red-heart feather glasses socks gloves @folk @job'],
    building: [3, '', 'house castle school factory hut hospital x-lighthouse x-windmill', 'tent x-kennel x-hive nest-with-eggs door window'],
    'sea-animal': [4, 'animal', '@sea', 'turtle duck swan goose penguin frog crocodile flamingo polar-bear spiral-shell snake'],
    insect: [4, 'animal', '@insect', 'spider worm snail crab bat'],
    'farm-animal': [4, 'animal', 'cow pig ewe goat chicken rooster horse', 'ram duck goose rabbit dog cat mouse baby-chick peacock fly bison water-buffalo honeybee camel'],
    vegetable: [4, 'to-grow', '@veg', 'tomato mushroom chestnut peanuts coconut popcorn seedling'],
    flower: [4, 'plant', 'tulip sunflower rose cherry-blossom hibiscus blossom hyacinth lotus', 'seedling cactus potted-plant herb maple-leaf'],
    rails: [4, 'vehicle', '@rail', ''],
    boat: [4, 'vehicle', '@boat', ''],
    feet: [4, 'clothes', 'running-shoe hiking-boot thong-sandal socks roller-skate ice-skate', 'skis foot skateboard leg jeans'],
    head: [4, 'clothes', 'top-hat billed-cap womans-hat crown rescue-workers-helmet', 'glasses sunglasses scarf umbrella ear eye nose mouth tooth @folk @job'],
    job: [4, 'people', '@job', ''],
    school: [4, '', 'pencil pen crayon straight-ruler closed-book backpack school', 'fountain-pen paintbrush scissors laptop microscope magnifying-glass-tilted-left balance-scale newspaper envelope telescope puzzle-piece boy girl chair x-table bus bell world-map glasses soccer-ball red-apple flute watch thermometer ticket sponge basketball volleyball handbag man woman mobile-phone'],
    eating: [4, '', 'spoon fork-and-knife chopsticks x-knife', 'mouth tooth raised-hand teapot @drink x-table'],
    writing: [5, '', 'pencil pen crayon paintbrush fountain-pen', 'laptop mobile-phone straight-ruler closed-book newspaper envelope feather raised-hand'],
    wheels: [5, 'vehicle', '@road skateboard roller-skate locomotive', 'train tram metro high-speed-train airplane helicopter luggage wheel'],
    sky: [5, '', 'sun crescent-moon star cloud cloud-with-rain rainbow high-voltage ringed-planet comet', 'snowflake airplane helicopter rocket kite balloon bird duck owl eagle swan parrot flamingo goose bat honeybee butterfly lady-beetle fly mosquito astronaut pilot feather telescope snow-capped-mountain droplet'],
    weather: [5, '', 'sun cloud cloud-with-rain rainbow snowflake high-voltage', 'umbrella droplet snowman-without-snow ice thermometer sunglasses star crescent-moon kite water-wave x-windmill comet snow-capped-mountain volcano'],
    sport: [5, '', 'soccer-ball basketball volleyball baseball tennis skis ice-skate', 'running-shoe bicycle skateboard roller-skate sled canoe billed-cap t-shirt horse sailboat motorcycle stopwatch water-wave foot raised-hand leg socks yo-yo gloves hiking-boot motor-boat speedboat rescue-workers-helmet kite automobile snow-capped-mountain basket'],
    doctor: [5, '', 'stethoscope pill adhesive-bandage thermometer ambulance hospital health-worker', 'microscope tooth toothbrush glasses bed soap baby scissors helicopter hot-beverage honey-pot balance-scale ear eye nose mouth leg foot raised-hand razor red-heart gloves candy red-apple @folk'],
    winter: [5, '', 'snowflake snowman-without-snow ice skis ice-skate sled scarf gloves', 'penguin polar-bear seal snow-capped-mountain hiking-boot evergreen-tree socks candle wrapped-gift top-hat cloud hot-beverage teapot soft-ice-cream star fire bell thermometer deer yarn chestnut tangerine bear x-shovel jeans hedgehog crescent-moon moose cloud-with-rain wood hut cookie peanuts'],
    sweets: [5, 'food', '@sweet', 'honey-pot popcorn @fruit beverage-box cup-with-straw peanuts hot-beverage coconut'],
    drink: [5, 'food', '@drink', 'teapot coconut droplet watermelon tangerine lemon grapes red-apple water-wave honey-pot'],
    bathroom: [5, '', 'soap toothbrush bathtub shower razor sponge', 'bucket broom droplet water-wave roll-of-paper scissors duck tooth raised-hand foot wastebasket thermometer thong-sandal ear eye nose mouth leg'],
    'can-fly': [5, 'animal', 'bird duck owl eagle swan parrot flamingo goose bat honeybee butterfly lady-beetle fly mosquito', 'rooster chicken peacock baby-chick beetle cricket ant'],
    farm: [5, '', 'cow pig ewe goat chicken rooster tractor farmer', 'horse ram duck goose rabbit dog cat mouse baby-chick x-windmill ear-of-corn egg glass-of-milk cheese-wedge potato carrot onion x-kennel bucket basket red-apple yarn feather ladder fly hut house sunflower deciduous-tree delivery-truck x-shovel tomato cucumber broccoli garlic strawberry x-hive honey-pot bread worm @fruit @veg @nuts honeybee hiking-boot swan butterfly lady-beetle ant boy girl man woman old-man old-woman water-buffalo blossom camel spider spider-web owl fox hedgehog snail bird billed-cap womans-hat wood'],
    yellow: [5, '', 'banana lemon sun star baby-chick cheese-wedge crescent-moon', 'ear-of-corn garlic sunflower key bell sponge light-bulb ticket balance-scale saxophone postal-horn coin @body @folk @job frog pizza candy popcorn sailboat bus delivery-truck socks kite ringed-planet x-lighthouse x-hive wrapped-gift pill honeybee lion giraffe pineapple crown trumpet leopard butterfly tropical-fish pencil candle honey-pot fire high-voltage pear peach potato cookie bread hiking-boot crayon hourglass-done camel duck chicken parrot rooster maracas rescue-workers-helmet broom egg dog cat goat tiger fox kangaroo chipmunk deer birthday-cake soft-ice-cream tangerine carrot x-cupboard door basket flute school package feather teddy-bear basketball onion peanuts volcano drum paintbrush eagle rainbow lollipop blossom lotus hibiscus sled womans-hat house nest-with-eggs hut tent mantelpiece-clock handbag hedgehog speedboat helicopter moose alarm-clock canoe'],
    red: [5, '', 'red-apple strawberry tomato cherries rose fire-engine lady-beetle red-heart', 'pig worm crab watermelon mushroom candy teapot maple-leaf rescue-workers-helmet scarf toothbrush toolbox scissors paintbrush backpack balloon mouth octopus blowfish popcorn automobile locomotive motorcycle ambulance roller-skate telephone alarm-clock thermometer tennis rainbow comet firefighter pill bird rooster closed-book chopsticks tulip fire sled pizza metro tram ship rocket castle x-lighthouse x-kennel house drum guitar chocolate-bar cup-with-straw parrot flamingo kite onion pencil hospital volcano chicken butterfly mantelpiece-clock grapes peach top-hat motor-boat hibiscus cherry-blossom soap lollipop fox tiger birthday-cake bicycle doughnut basketball tangerine carrot lotus womans-hat screwdriver purse accordion beverage-box postal-horn maracas baby-bottle crown cook train'],
    green: [6, '', 'frog crocodile turtle deciduous-tree evergreen-tree cactus cucumber broccoli', 'snake lizard sauropod cricket beetle peacock pear beverage-box palm-tree tractor t-shirt crayon puzzle-piece tent rooster strawberry cherries watermelon carrot tomato ear-of-corn rose maracas snow-capped-mountain x-windmill farmer duck tulip sunflower pineapple maple-leaf grapes red-apple lemon tangerine peach world-map parrot kite x-kennel house hibiscus seedling chestnut blossom hyacinth lotus potted-plant herb x-bamboo'],
    forest: [6, '', 'fox deer owl chipmunk hedgehog mushroom evergreen-tree deciduous-tree', 'bear wolf rabbit mouse bird snail ant beetle lizard snake spider butterfly bat eagle frog maple-leaf chestnut tent nest-with-eggs spider-web seedling worm cricket honeybee lady-beetle fly mosquito hut wood snow-capped-mountain x-hive feather monkey tiger panda leopard parrot hiking-boot carpentry-saw fire house strawberry moose herb x-bamboo water-buffalo @plant bison elephant basket backpack'],
    light: [6, '', 'sun light-bulb candle flashlight fire star x-lighthouse', 'crescent-moon high-voltage couch-and-lamp television mobile-phone laptop volcano rainbow comet birthday-cake @road @rail rocket airplane helicopter ship ringed-planet ring window hospital house microscope castle school factory hut tent'],
    time: [6, '', 'alarm-clock watch mantelpiece-clock hourglass-done stopwatch', 'mobile-phone sun rooster bell television laptop radio school crescent-moon telephone candle newspaper'],
    hot: [6, '', 'fire sun candle volcano hot-beverage teapot', 'light-bulb pizza bread high-voltage cactus camel rocket popcorn flashlight star locomotive baby-bottle egg palm-tree cook firefighter bathtub shower birthday-cake comet thermometer cookie chestnut x-lighthouse couch-and-lamp factory wood'],
    cold: [6, '', 'ice snowflake snowman-without-snow soft-ice-cream snow-capped-mountain', 'penguin polar-bear seal skis ice-skate sled scarf gloves cup-with-straw glass-of-milk beverage-box water-wave droplet cloud cloud-with-rain hiking-boot evergreen-tree crescent-moon ringed-planet comet shower thermometer whale'],
    space: [6, '', 'rocket ringed-planet astronaut star crescent-moon comet', 'sun telescope airplane pilot'],
    container: [6, '', 'backpack luggage basket bucket handbag purse toolbox wastebasket package', 'wrapped-gift teapot x-cupboard bathtub envelope @drink honey-pot popcorn x-kennel house delivery-truck tent nest-with-eggs x-hive bus drum spoon top-hat socks castle ship kangaroo x-shovel potted-plant'],
    cleaning: [6, '', 'soap sponge broom toothbrush', 'bucket bathtub shower droplet razor wastebasket water-wave roll-of-paper cat paintbrush feather'],
    cuts: [6, '', 'scissors carpentry-saw x-knife razor', 'fork-and-knife crab x-shovel tooth crocodile shark ice-skate mouth straight-ruler'],
    horns: [7, 'beast', 'goat ram rhinoceros deer bison moose water-buffalo', 'cow giraffe snail ewe owl beetle cricket ant butterfly postal-horn elephant'],
    hops: [7, 'animal', 'rabbit kangaroo frog cricket', 'goat deer horse chipmunk bird ewe ram monkey dolphin cat mouse spider lion tiger leopard dog fox fish duck rooster chicken baby-chick whale penguin parrot eagle owl zebra wolf tropical-fish shark moose'],
    flies: [7, '', 'bird owl eagle parrot bat honeybee butterfly lady-beetle fly mosquito airplane helicopter rocket kite balloon', 'duck swan goose flamingo rooster chicken peacock baby-chick beetle cricket ant feather maple-leaf star sun crescent-moon cloud cloud-with-rain ringed-planet comet snowflake astronaut pilot soccer-ball basketball volleyball baseball tennis'],
    swims: [7, '', '@sea duck swan goose @boat', 'turtle frog penguin crocodile polar-bear water-wave droplet flamingo bathtub ice x-lighthouse soap sponge bucket snake spiral-shell sauropod elephant dog bear tiger pig horse cow lotus @beast lizard wood @folk @job volleyball basketball'],
    melts: [7, '', 'ice snowflake snowman-without-snow soft-ice-cream chocolate-bar candle', 'cheese-wedge snow-capped-mountain lollipop candy birthday-cake soap cookie doughnut pizza volcano honey-pot comet crayon popcorn cloud droplet water-wave coin'],
    night: [7, '', 'crescent-moon star owl bat bed', 'flashlight candle light-bulb hedgehog mouse cat fox wolf ringed-planet comet telescope alarm-clock tent fire teddy-bear cricket mosquito frog x-lighthouse toothbrush baby rocket couch-and-lamp spider astronaut closed-book tiger leopard lion snake snail rabbit kangaroo crab beetle butterfly television'],
    lived: [7, '', 'house castle nest-with-eggs x-hive x-kennel spider-web tent hut', 'x-lighthouse x-windmill school factory hospital snail turtle water-wave deciduous-tree spiral-shell bed palm-tree evergreen-tree ringed-planet door window ship mushroom egg sailboat wood snow-capped-mountain'],
    pairs: [8, '', 'socks gloves hiking-boot running-shoe ear eye chopsticks skis ice-skate foot raised-hand thong-sandal', 'glasses sunglasses jeans cherries scissors maracas leg wheel tooth drum roller-skate nose mouth window bicycle butterfly deer peanuts fork-and-knife bell balance-scale ring'],
    striped: [8, '', 'zebra tiger honeybee candy popcorn x-lighthouse', 'tropical-fish socks lollipop rainbow chipmunk cat factory scarf watermelon beetle drum carrot basketball snake fish shark onion crayon balloon fire-engine bus accordion x-hive chocolate-bar t-shirt sled package wrapped-gift pineapple hibiscus musical-keyboard thermometer straight-ruler ladder door cactus luggage umbrella lady-beetle fly maracas feather crab wood blowfish x-bamboo yarn spiral-shell cup-with-straw radio volleyball broom toothbrush shower cloud-with-rain newspaper wheel wastebasket basket turtle butterfly helicopter motor-boat running-shoe toolbox garlic hospital sauropod spider-web'],
    round: [8, '', 'soccer-ball basketball volleyball baseball cookie coin wheel doughnut', 'sun tangerine red-apple peach tomato cherries grapes yo-yo alarm-clock watch stopwatch ringed-planet balloon lollipop ring pizza candy onion coconut octopus lady-beetle drum crescent-moon magnifying-glass-tilted-left mantelpiece-clock egg sunflower snowman-without-snow hedgehog blowfish cherry-blossom eye yarn metro stethoscope tropical-fish spider-web teapot rose roll-of-paper mushroom school bear panda polar-bear hibiscus lemon potato light-bulb honey-pot maracas comet tennis hot-beverage lotus blossom lion frog chicken @folk @job garlic broccoli strawberry pear snail beetle bicycle motorcycle purse nest-with-eggs deciduous-tree watermelon chestnut birthday-cake basket bucket'],
    paper: [8, '', 'closed-book newspaper envelope roll-of-paper world-map ticket', 'wrapped-gift package kite wastebasket beverage-box popcorn cup-with-straw puzzle-piece wood deciduous-tree school laptop game-die'],
    wooden: [8, '', 'x-table chair door ladder pencil violin', 'x-cupboard broom bed paintbrush hammer carpentry-saw guitar maracas drum flute canoe sailboat house hut x-windmill wheel skis sled x-shovel x-kennel puzzle-piece chopsticks mantelpiece-clock deciduous-tree evergreen-tree palm-tree closed-book newspaper envelope roll-of-paper wood basket couch-and-lamp yo-yo musical-keyboard accordion screwdriver tennis baseball spoon game-die ship balance-scale skateboard world-map ticket x-knife fire tent straight-ruler crayon bucket window x-hive umbrella toolbox nest-with-eggs'],
    electric: [8, '', 'television light-bulb laptop mobile-phone radio flashlight', 'telephone @rail alarm-clock watch high-voltage musical-keyboard razor stopwatch x-lighthouse guitar toothbrush thermometer couch-and-lamp @road helicopter airplane bell mantelpiece-clock balance-scale rocket factory microscope hospital telescope shower x-windmill teapot'],
    'see-through': [8, '', 'glasses sunglasses magnifying-glass-tilted-left microscope telescope window', 'eye light-bulb ice droplet glass-of-milk flashlight television spider-web baby-bottle hourglass-done x-lighthouse door laptop mobile-phone stethoscope water-wave cup-with-straw rainbow watch alarm-clock stopwatch soap snowflake'],
    'on-trees': [8, '', 'red-apple pear cherries tangerine lemon peach chestnut maple-leaf coconut', 'banana grapes nest-with-eggs pineapple x-hive bird owl monkey chipmunk cherry-blossom snake bat spider-web feather hibiscus wood lady-beetle cat parrot eagle leopard spider rose strawberry ladder herb tomato @insect panda x-kennel @plant lizard snail'],
    rings: [8, '', 'bell alarm-clock telephone mobile-phone', 'bicycle school fire-engine ambulance police-car mantelpiece-clock watch stopwatch door tram locomotive train ship laptop television cow goat ewe trumpet ear ring radio postal-horn'],
    shell: [9, '', 'snail turtle crab egg coconut spiral-shell', 'chestnut peanuts lady-beetle beetle nest-with-eggs octopus baby-chick'],
    spotted: [9, '', 'lady-beetle leopard game-die mushroom giraffe', 'cow strawberry cookie watermelon snake cheese-wedge soccer-ball butterfly crocodile deer doughnut birthday-cake pizza beetle bread sponge accordion mobile-phone telephone octopus tropical-fish cucumber potato peacock comet cactus broccoli dog horse adhesive-bandage tennis maracas skateboard crescent-moon blowfish turtle hedgehog frog fly seedling pineapple flute popcorn kite ice volleyball rocket ship crab jeans ticket x-kennel radio candy teapot kangaroo seal peanuts water-wave soap bathtub crown snowman-without-snow ear-of-corn baby-bottle cherry-blossom palm-tree'],
    prickly: [9, '', 'hedgehog cactus blowfish pineapple', 'rose evergreen-tree chestnut crown fork-and-knife palm-tree star sun crab lizard crocodile snowflake rooster maple-leaf carpentry-saw toothbrush strawberry broom comet x-shovel fish cucumber fire honeybee mosquito pencil deer moose rhinoceros ram goat water-buffalo bison x-knife scissors sunflower'],
    'long-neck': [9, 'animal', 'giraffe swan flamingo sauropod goose', 'camel duck deer horse peacock ram turtle snake zebra eagle moose rooster'],
    underground: [9, '', 'carrot potato onion worm garlic peanuts', 'mushroom mouse rabbit ant metro seedling tulip snake lizard fox coin beetle chipmunk spider x-shovel cricket volcano train sauropod ring hedgehog bear wolf frog @plant crab'],
    'from-animals': [9, '', 'egg glass-of-milk honey-pot yarn feather cheese-wedge', 'birthday-cake soft-ice-cream baby-bottle socks scarf gloves handbag hiking-boot chocolate-bar spider-web nest-with-eggs pizza running-shoe purse spiral-shell candle soap backpack drum paintbrush hot-beverage cup-with-straw cookie doughnut x-hive jeans soccer-ball baseball basketball volleyball womans-hat top-hat bed teddy-bear cow goat ewe ram water-buffalo bison pig chicken duck goose bird honeybee'],
    measures: [9, '', 'straight-ruler thermometer balance-scale stopwatch watch', 'alarm-clock mantelpiece-clock hourglass-done laptop mobile-phone microscope magnifying-glass-tilted-left foot raised-hand spoon telescope stethoscope bucket world-map baby-bottle'],
    blown: [9, '', 'trumpet saxophone flute postal-horn balloon', 'candle hot-beverage accordion cup-with-straw birthday-cake x-windmill sailboat kite mouth feather cloud whale fire nose soap soccer-ball basketball volleyball wheel'],
    // from here on: never asked, but somebody could think of it
    'to-grow': [0, '', '@fruit @veg tomato', 'mushroom coconut chestnut peanuts beverage-box popcorn'],
    beast: [0, '', '@beast', ''], mammal: [0, '', '@beast whale dolphin seal', '@folk @job'], eggs: [0, '', '@bird @insect snake turtle lizard crocodile frog snail sauropod fish tropical-fish shark blowfish octopus crab spider', 'worm'],
    crawls: [0, '', 'ant lady-beetle beetle spider worm snail snake lizard cricket', 'fly mosquito honeybee crab crocodile turtle mouse butterfly baby'],
    fishes: [0, '', 'fish tropical-fish shark blowfish', 'whale dolphin octopus crab seal'], wild: [0, '', 'lion tiger elephant giraffe monkey zebra bear panda wolf fox camel kangaroo rhinoceros leopard polar-bear crocodile', 'deer snake penguin seal flamingo parrot bison eagle owl hedgehog chipmunk bat shark lizard sauropod moose water-buffalo'],
    pet: [0, '', 'dog cat rabbit', 'mouse bird parrot fish tropical-fish turtle horse hedgehog lizard snake x-kennel'], wings: [0, '', '@bird bat honeybee butterfly lady-beetle fly mosquito cricket beetle airplane', 'ant x-windmill helicopter'],
    danger: [0, '', 'lion tiger crocodile shark snake wolf', 'bear leopard spider polar-bear rhinoceros elephant mosquito honeybee crab fire volcano high-voltage octopus bison sauropod moose water-buffalo'], legs: [0, '', '@beast lizard crocodile turtle frog sauropod', 'chair x-table bed x-cupboard couch-and-lamp bathtub'],
    ridden: [0, '', 'horse camel elephant bicycle motorcycle', '@road @rail @boat skateboard sled skis roller-skate ice-skate airplane helicopter rocket'], rescue: [0, '', 'fire-engine ambulance police-car firefighter police-officer health-worker', 'rescue-workers-helmet helicopter ladder stethoscope adhesive-bandage pill telephone hospital x-lighthouse dog motor-boat'],
    road: [0, '', '@road', 'tram skateboard roller-skate'], fast: [0, '', 'rocket airplane high-speed-train leopard motorcycle', 'horse automobile police-car helicopter bird eagle rabbit deer zebra fire-engine ambulance train speedboat motor-boat dolphin shark running-shoe skateboard skis bicycle comet high-voltage'],
    slow: [0, '', 'snail turtle worm', 'sauropod elephant'], summer: [0, '', 'sun sunglasses thong-sandal soft-ice-cream palm-tree', 'dress t-shirt water-wave crab umbrella watermelon fish coconut turtle soccer-ball volleyball billed-cap womans-hat bucket spiral-shell cup-with-straw bicycle butterfly sunflower x-lighthouse tent x-shovel @boat seal dolphin luggage hibiscus strawberry cherries lady-beetle honeybee mosquito'],
    garden: [0, '', 'tulip sunflower rose butterfly lady-beetle snail x-shovel', 'honeybee worm carrot tomato strawberry bird deciduous-tree seedling hibiscus cherry-blossom bucket ant beetle cactus potato onion hedgehog mouse red-apple cucumber broccoli maple-leaf cricket ladder spider blossom hyacinth lotus herb potted-plant x-bamboo evergreen-tree palm-tree'],
    trees: [0, '', 'deciduous-tree evergreen-tree palm-tree', 'cactus seedling maple-leaf wood cherry-blossom x-bamboo herb'], bakery: [0, '', 'bread cookie birthday-cake doughnut', 'pizza popcorn chocolate-bar'],
    kitchen: [0, '', 'spoon fork-and-knife chopsticks x-knife teapot hot-beverage cook', '@fruit @veg @nuts @sweet @meal @drink bucket sponge basket x-cupboard x-table broom scissors soap'],
    household: [0, '', 'chair bed couch-and-lamp x-table x-cupboard door window bathtub shower television telephone candle light-bulb broom mantelpiece-clock alarm-clock teapot spoon fork-and-knife x-knife chopsticks toothbrush soap sponge basket bucket', 'cat dog mouse key umbrella flashlight laptop radio musical-keyboard teddy-bear closed-book scissors wastebasket hot-beverage house razor roll-of-paper bell ladder glass-of-milk x-kennel hammer toolbox newspaper baby-bottle mobile-phone hourglass-done watch spider spider-web potted-plant'],
    water: [0, '', 'droplet water-wave cloud-with-rain bathtub shower', '@sea @boat duck swan goose bucket umbrella ice snowflake snowman-without-snow sponge soap teapot rainbow frog turtle penguin crocodile polar-bear flamingo x-lighthouse spiral-shell cloud firefighter fire-engine toothbrush glass-of-milk lotus potted-plant'],
    noise: [0, '', 'bell drum trumpet alarm-clock high-voltage fire-engine ambulance police-car rooster lion telephone postal-horn', 'dog wolf motorcycle airplane helicopter rocket saxophone accordion violin guitar maracas @rail tractor volcano mobile-phone radio television ship bus automobile delivery-truck parrot tiger elephant monkey baby'],
    strings: [0, '', 'guitar violin kite balloon yo-yo', 'yarn tennis spider-web running-shoe hiking-boot musical-keyboard telephone'], costly: [0, '', 'ring crown coin', 'watch handbag purse bell key star'], opens: [0, '', 'door window handbag purse luggage toolbox backpack x-cupboard', 'umbrella closed-book scissors envelope package wrapped-gift wastebasket mouth eye crocodile tent laptop accordion key'],
    numbers: [0, '', 'alarm-clock watch mantelpiece-clock stopwatch straight-ruler telephone thermometer', 'mobile-phone laptop game-die coin ticket newspaper balance-scale closed-book radio television school bus'], screen: [0, '', 'television laptop mobile-phone', 'radio telephone stopwatch'],
    sharp: [0, '', 'scissors carpentry-saw x-knife razor', 'fork-and-knife pencil pen fountain-pen cactus hedgehog tooth shark crocodile rose screwdriver crab x-shovel blowfish chopsticks eagle cat ice-skate star tiger lion pineapple'], soft: [0, '', 'teddy-bear bed yarn feather sponge socks scarf gloves couch-and-lamp', 'ewe cloud rabbit baby-chick cat dog t-shirt dress jeans panda bear bread roll-of-paper soft-ice-cream peach chipmunk ram polar-bear cherry-blossom rose tulip'],
    warm: [0, '', 'fire sun scarf gloves', 'socks bed candle hot-beverage teapot hiking-boot jeans house ewe yarn teddy-bear volcano bathtub'], party: [0, '', 'birthday-cake balloon candle wrapped-gift', 'crown candy lollipop cookie chocolate-bar popcorn cup-with-straw top-hat'], 'for-babies': [0, '', 'baby baby-bottle teddy-bear', 'baby-chick bathtub'], young: [0, '', 'baby boy girl', 'baby-chick seedling egg'],
    fairy: [0, '', 'castle crown', 'ring frog top-hat wolf'], travel: [0, '', 'luggage airplane ship train world-map ticket', 'backpack handbag @road @rail @boat rocket helicopter sunglasses pilot palm-tree tent'], burns: [0, '', 'fire candle volcano birthday-cake', 'rocket sun high-voltage wood comet star'], wet: [0, '', 'umbrella cloud-with-rain rainbow droplet', 'hiking-boot cloud frog snail duck'],
    huge: [0, '', 'whale elephant sauropod ship airplane rocket castle snow-capped-mountain volcano house school factory x-lighthouse x-windmill train high-speed-train bus giraffe sun ringed-planet deciduous-tree hospital', 'rhinoceros polar-bear bear locomotive fire-engine delivery-truck tram metro helicopter camel evergreen-tree palm-tree star water-wave bison shark crescent-moon rainbow cloud tractor moose water-buffalo'], tiny: [0, '', 'ant fly mosquito lady-beetle honeybee spider beetle', 'key coin ring pill tooth worm snail cricket butterfly mouse baby-chick candy cherries strawberry seedling chestnut grapes snowflake droplet game-die puzzle-piece'],
    long: [0, '', 'pencil pen fountain-pen straight-ruler snake worm chopsticks flute broom', 'crayon paintbrush candle spoon carrot cucumber banana ladder toothbrush screwdriver skis thermometer scarf lizard hammer carpentry-saw x-knife x-shovel leg feather razor'], metal: [0, '', 'spoon fork-and-knife x-knife key hammer carpentry-saw wrench screwdriver scissors coin bell trumpet saxophone postal-horn ring crown toolbox bucket x-shovel automobile bus locomotive', '@road @rail @boat airplane helicopter rocket teapot alarm-clock watch mantelpiece-clock stopwatch flashlight thermometer balance-scale razor rescue-workers-helmet ladder television microscope telescope stethoscope wastebasket radio laptop shower bathtub roller-skate ice-skate guitar glasses'],
    glass: [0, '', 'window light-bulb glasses magnifying-glass-tilted-left hourglass-done', 'glass-of-milk baby-bottle thermometer microscope telescope television mobile-phone sunglasses flashlight stopwatch watch alarm-clock laptop'], cloth: [0, '', 'socks gloves scarf t-shirt jeans dress', 'teddy-bear backpack bed couch-and-lamp yarn tent sailboat umbrella kite billed-cap top-hat womans-hat handbag adhesive-bandage purse running-shoe'],
    faces: [0, '', 'lion bear panda fox wolf polar-bear chicken frog @folk', '@job monkey teddy-bear'],
    // the colour of the picture
    orange: [0, '', 'dog cat goat lion tiger giraffe fox camel kangaroo chipmunk deer leopard octopus blowfish tangerine pineapple peach carrot potato onion peanuts bread birthday-cake soft-ice-cream cookie honey-pot egg helicopter hiking-boot womans-hat crown x-cupboard door candle broom basket pencil drum trumpet flute teddy-bear basketball high-voltage fire school package feather', ''], golden: [0, '', 'baby-chick banana lemon ear-of-corn garlic cheese-wedge sunflower key bell sponge light-bulb ticket balance-scale saxophone postal-horn sun crescent-moon star coin @folk raised-hand foot ear nose leg', ''],
    blue: [0, '', 'fly fish tropical-fish whale dolphin canoe speedboat thong-sandal socks billed-cap dress jeans glasses couch-and-lamp window razor bucket watch pen fountain-pen laptop world-map magnifying-glass-tilted-left skis snowflake water-wave ice droplet luggage yarn police-officer adhesive-bandage', ''], violet: [0, '', 'spider ant butterfly grapes skateboard top-hat gloves sunglasses bed umbrella yo-yo volcano hospital spider-web pilot stethoscope', 'hyacinth'],
    pink: [0, '', 'bird parrot flamingo tulip cherry-blossom hibiscus soap chopsticks screwdriver closed-book guitar accordion purse pig worm', 'lotus'], brown: [0, '', 'horse monkey bear hedgehog bat bison snail mosquito rooster eagle goose chestnut doughnut chair x-table hammer ladder violin snow-capped-mountain handbag wheel wood coconut chocolate-bar mantelpiece-clock owl', 'moose'],
    white: [0, '', 'rabbit mouse ewe panda polar-bear ram penguin chicken swan glass-of-milk hot-beverage cup-with-straw high-speed-train airplane ship envelope roll-of-paper volleyball baseball game-die cloud cloud-with-rain snowman-without-snow spiral-shell eye tooth cook', ''], grey: [0, '', 'elephant zebra wolf rhinoceros shark seal running-shoe ring bathtub shower flashlight television radio spoon fork-and-knife x-knife carpentry-saw wrench straight-ruler microscope ice-skate castle wastebasket stopwatch', 'water-buffalo'],
  };
  const HAS = {}, SURE = {}, MEMBERS = {}, names = (text) => (text ? text.split(' ').flatMap((n) => (n[0] === '@' ? GROUP[n.slice(1)].split(' ') : [n])) : []);
  for (const n of names(Object.keys(GROUP).map((k) => '@' + k).join(' '))) { HAS[n] = new Set(); SURE[n] = new Set(); }
  for (const t in TAGS) { MEMBERS[t] = names(TAGS[t][2]); for (const n of MEMBERS[t]) { HAS[n].add(t); SURE[n].add(t); } for (const n of names(TAGS[t][3])) HAS[n].add(t); }
  const THINGS = Object.keys(HAS), ASKED = Object.keys(TAGS).filter((t) => TAGS[t][0]);
  /** every tag that all of these things have, or could be said to have */
  const common = (list) => [...HAS[list[0]]].filter((t) => list.every((n) => HAS[n].has(t)));
  /** what every thing with this tag has besides: each bird is an animal */
  const IMPLIED = { '': new Set() }; for (const t in TAGS) IMPLIED[t] = new Set(common(MEMBERS[t]));
  const asks = (level) => ASKED.filter((t) => TAGS[t][0] <= level && TAGS[t][0] >= level - (level > 8 ? 2 : 1));
  /** two things are near when they surely share something that a child could think of first */
  const near = (a, b) => a !== b && [...SURE[a]].some((t) => TAGS[t][0] && SURE[b].has(t));
  /*
   * What a child may put together too, although the two have nothing in common: the girl and her dress, the snowman and the
   * carrot. Where a common idea is asked, such pairs must not lie on the table. The relations of "What goes with it?" count as well.
   */
  const TIES = {
    '@folk @job': '@wear @deck @toy @music @tool @desk @home @box @road @rail @boat @ride @fruit @veg @nuts @meal @sweet @drink @body @build @plant dog cat horse rabbit fish coin red-heart stethoscope pill adhesive-bandage snowman-without-snow sun',
    dog: 'sled basket newspaper tennis baseball basketball volleyball running-shoe thong-sandal nose wood', cat: 'basket bed couch-and-lamp package top-hat hiking-boot feather bell', cow: 'chocolate-bar baby-bottle soft-ice-cream bell crescent-moon', horse: 'sled castle wheel', pig: 'coin purse house wood @veg red-apple',
    rabbit: 'basket watch @veg herb', mouse: 'laptop mantelpiece-clock x-cupboard @meal cookie peanuts', 'ewe ram': 'bed crescent-moon cloud scissors razor scarf socks gloves', goat: 'cheese-wedge glass-of-milk snow-capped-mountain @veg', 'lion tiger elephant horse': 'tent', lion: 'sun',
    elephant: 'peanuts banana red-apple watermelon droplet shower water-wave trumpet nose ear', giraffe: 'deciduous-tree palm-tree maple-leaf ladder scarf', monkey: 'peanuts', bear: '@fruit bed chair', fox: 'grapes cheese-wedge', wolf: 'house', camel: 'tent droplet', kangaroo: 'gloves', chipmunk: 'peanuts', hedgehog: 'red-apple pear glass-of-milk balloon',
    bat: 'castle umbrella baseball garlic', 'water-buffalo': 'water-wave', snake: 'flute basket red-apple cactus', lizard: 'sun cactus', crocodile: 'tooth toothbrush alarm-clock handbag', frog: 'umbrella cloud-with-rain ladder', snail: '@veg strawberry herb', worm: '@fruit closed-book', sauropod: 'volcano comet palm-tree deciduous-tree evergreen-tree',
    ant: '@sweet @fruit maple-leaf', honeybee: '@plant', fly: '@meal @sweet wastebasket', 'fly mosquito butterfly': 'light-bulb candle couch-and-lamp', mosquito: '@body tent', bird: '@fruit peanuts window', 'bird owl': 'envelope', duck: 'bread', owl: 'closed-book glasses eye', penguin: 'top-hat scarf', rooster: 'sun', swan: 'lotus crown', parrot: 'ship', flamingo: 'palm-tree', 'baby-chick': 'basket',
    fish: 'bucket ice cooking', soap: 'water-wave droplet', sponge: 'water-wave droplet cooking glass-of-milk baby-bottle', shark: 'tooth', 'dolphin seal': 'soccer-ball basketball volleyball ring', octopus: 'pen fountain-pen', crab: 'bucket x-shovel palm-tree sun', blowfish: 'balloon',
    'red-apple': 'laptop mobile-phone', watermelon: 'sun', carrot: 'snowman-without-snow', onion: 'eye', mushroom: 'umbrella cloud-with-rain', 'peanuts popcorn': 'television couch-and-lamp ticket', '@sweet': 'tooth toothbrush', 'chocolate-bar candy lollipop': 'red-heart', 'soft-ice-cream cup-with-straw': 'sun sunglasses palm-tree', 'soft-ice-cream': 'delivery-truck bell',
    pizza: 'motorcycle bicycle automobile package telephone', '@meal potato ear-of-corn fish chestnut chicken': 'fire', egg: 'alarm-clock hourglass-done stopwatch sauropod snake lizard crocodile turtle', 'beverage-box cup-with-straw': 'school backpack ticket', 'hot-beverage': 'alarm-clock closed-book', 'baby-bottle': 'bed',
    '@plant': 'sun droplet cloud-with-rain bucket x-shovel nose honeybee butterfly lady-beetle snail', 'deciduous-tree evergreen-tree palm-tree': 'carpentry-saw wood ladder bird owl nest-with-eggs chipmunk monkey x-hive kite high-voltage chair x-table door pencil closed-book newspaper', 'rose tulip cherry-blossom hibiscus blossom sunflower lotus': 'red-heart ring wrapped-gift dress castle',
    'palm-tree': 'thong-sandal umbrella womans-hat sunglasses', cactus: 'balloon', 'potted-plant': 'window x-table', herb: 'teapot hot-beverage scissors', 'x-bamboo': 'flute chopsticks',
    '@rail bus': 'ticket luggage backpack mantelpiece-clock bell', 'bicycle motorcycle skateboard roller-skate': 'rescue-workers-helmet adhesive-bandage', bicycle: 'basket', 'fire-engine': 'ladder bell bucket droplet water-wave rescue-workers-helmet telephone', 'ambulance police-car': 'telephone', 'ship sailboat': 'telescope world-map sun', helicopter: 'x-windmill', skateboard: 'running-shoe billed-cap', 'bicycle motorcycle delivery-truck automobile': 'envelope package',
    '@wear': 'x-cupboard luggage soap basket bucket scissors yarn bathtub', 'thong-sandal womans-hat billed-cap sunglasses': 'sun water-wave palm-tree', 'hiking-boot backpack tent': 'snow-capped-mountain world-map', dress: 'castle', crown: 'tooth', 'rescue-workers-helmet': '@tool fire', ring: 'red-heart', glasses: 'television', sunglasses: 'water-wave',
    bed: 'feather', door: 'raised-hand', window: 'sun cloud cloud-with-rain sponge bucket soccer-ball ladder', shower: 'umbrella', razor: 'mouth', broom: 'maple-leaf house crescent-moon snowman-without-snow', bucket: 'castle fire snowman-without-snow', television: 'soccer-ball', 'telephone mobile-phone': 'raised-hand ear mouth', 'alarm-clock': 'sun', 'x-shovel': 'castle', chopsticks: 'drum',
    '@tool': 'wood chair x-table door house hut x-kennel factory', 'hammer x-knife': 'coconut', screwdriver: 'bicycle automobile television radio', ladder: 'paintbrush light-bulb bucket', scissors: 'newspaper roll-of-paper wrapped-gift package dress ticket world-map', paintbrush: 'bucket', envelope: 'red-heart postal-horn', 'roll-of-paper': 'nose', 'world-map': 'ringed-planet coin', ticket: 'television tent coin', 'microscope magnifying-glass-tilted-left': '@insect droplet maple-leaf',
    'magnifying-glass-tilted-left': 'newspaper closed-book world-map ticket', 'balance-scale': '@fruit @veg coin feather', '@music': 'mouth raised-hand', guitar: 'fire tent', flute: 'mouse', 'postal-horn': 'package horse delivery-truck', maracas: 'cactus', kite: 'deciduous-tree', 'yo-yo game-die kite balloon': 'raised-hand', '@toy': 'wrapped-gift',
    sun: 'cactus snowman-without-snow water-wave', snowflake: 'scarf gloves', 'carpentry-saw scissors': 'hammer wrench nut-and-bolt x-nail', 'sewing-needle': 'health-worker stethoscope x-nail', scientist: 'stethoscope health-worker', rainbow: 'crayon paintbrush coin', 'high-voltage': 'house', fire: 'rescue-workers-helmet ladder bell bucket', droplet: 'eye nose', castle: 'horse bat rose', '@build': '@home', tent: 'backpack ticket hiking-boot', factory: 'cloud', 'x-windmill': 'cloud kite ear-of-corn', 'x-hive': '@plant', 'spider-web': '@insect',
    handbag: 'key mobile-phone coin umbrella ticket glasses sunglasses', purse: 'ticket', wastebasket: 'banana red-apple', package: 'cat scissors', 'wrapped-gift': 'red-heart scissors ring', coin: 'raised-hand', feather: 'top-hat foot', 'spiral-shell': 'ear crab water-wave', 'maple-leaf': 'umbrella cloud-with-rain', 'adhesive-bandage': 'x-knife carpentry-saw hammer cactus',
    'raised-hand': '@tool @desk umbrella maracas drum bell handbag basket bucket', ear: 'rabbit elephant alarm-clock', eye: 'closed-book newspaper owl', nose: 'garlic cheese-wedge pig dog', 'mouth tooth': '@fruit @veg @nuts @sweet @meal @drink',
  };
  const TIED = new Set(); for (const k in TIES) for (const a of names(k)) for (const b of names(TIES[k])) TIED.add(a + ' ' + b).add(b + ' ' + a);
  const goes = {}, related = (a, b) => TIED.has(a + ' ' + b) || (goes[a] = goes[a] || around(a)).has(b);
  /** would these lead the thoughts another way? They have a second thing in common that is as easy to find, or that is sure (three red fruits) */
  const unclear = (list, tag) => common(list).some((t) => t !== tag && TAGS[t][0] && !IMPLIED[tag].has(t) && (TAGS[t][0] <= TAGS[tag][0] || list.every((n) => SURE[n].has(t))));
  const label = (n) => n.replace(/^x-/, '').replace(/-/g, ' ');

  const goesWith = (n, three) => three.filter((x) => related(n, x)).length > 1;
  /* near: so many wrong cards belong to one or two of the three, but not to all */
  const BSTEPS = [null, { cards: 3 }, { cards: 3 }, { cards: 4 }, { cards: 4, near: 1 }, { cards: 4, near: 1 }, { cards: 5, near: 2 }, { cards: 5, near: 3 }, { cards: 5, near: 4 }, { cards: 6, near: 4 }, { cards: 6, near: 5 }];
  PW.kind({
    id: 'belong', area: 'words', from: 4, name: 'Which one belongs to them?', line: 'belong', test: 'Similarities', trains: 'finding what different things have in common',
    icon: () => [PW.rect(4, 8, 92, 44, 8, 'shade'), pic('red-apple', 20, 30, 24), pic('banana', 48, 30, 24), HOLE(67, 17, 25, 25), pic('strawberry', 50, 76, 34)],
    make: (level, R) => PW.until(() => {
      const L = BSTEPS[level], tag = R.pick(asks(level)), field = TAGS[tag][1], wish = field ? 0 : L.near || 0;
      // many tries with one idea, so that every idea comes equally often
      for (let i = 0; i < 40; i++) {
        const [a, b, c, right, more] = R.sample(MEMBERS[tag], 5), three = [a, b, c], same = common(three); if (unclear(three, tag)) continue;
        const free = R.shuffle(THINGS.filter((n) => ![a, b, c, right, more].includes(n) && (!field || SURE[n].has(field)) && !same.some((t) => !IMPLIED[field].has(t) && HAS[n].has(t)) && !goesWith(n, three)));
        const close = free.filter((n) => three.some((q) => near(n, q))), far = free.filter((n) => !close.includes(n)); if (close.length < wish) continue;
        const wrong = [...close.slice(0, wish), ...(wish || field ? free.filter((n) => !close.slice(0, wish).includes(n)) : far)].slice(0, L.cards - 1), cards = R.shuffle([right, ...wrong]);
        const p = { three, more: more || null, cards, answer: cards.indexOf(right), tag }; if (cards.length === L.cards && !PW.kinds.belong.check(p)) return p;
      }
      return null;
    }),
    /** goes through all tags again: a tag that all cards have is no help; of the others, only one card may share one with all three */
    check(p) {
      const same = common(p.three).filter((t) => !p.cards.every((n) => HAS[n].has(t))), fits = p.cards.map((n) => same.some((t) => HAS[n].has(t))), n = fits.filter(Boolean).length;
      if (!same.some((t) => TAGS[t][0] && [...p.three, p.cards[p.answer]].every((x) => SURE[x].has(t)))) return 'nobody can be sure about the answer';
      if (p.cards.some((x, i) => i !== p.answer && goesWith(x, p.three))) return 'another card goes with them too';
      return n !== 1 ? `${n} cards fit` : fits[p.answer] ? '' : 'another card fits';
    },
    view(p, ui) {
      const X = (i) => 62 + i * 106, el = []; let hole, frame;
      const hop = async (list, ms) => { for (const e of list) { ui.flash(e, 'yes'); await ui.wait(ms); } };
      return ui.choice({
        ask: { w: 442, h: 124, draw: () => [PW.rect(2, 2, 438, 120, 16, 'shade'), frame = PW.rect(4, 4, 434, 116, 14, 'none', { stroke: 'yellow', width: 5, opacity: 0 }), p.three.map((n, i) => (el[i] = g(0, 0, 1, 0, FIELD(X(i) - 48, 14, 96, 96), pic(n, X(i), 62, 82)))), hole = HOLE(X(3) - 48, 14, 96, 96)] },
        card: { w: 100, h: 100 }, cards: p.cards.map((n) => () => pic(n, 50, 50, 92)), answer: p.answer, names: p.cards.map(label), gap: { x: X(3), y: 62, scale: 82 / 92 }, ratio: ui.wide || p.cards.length < 5 ? 0.94 : 1.5, turns: true,
        miss: () => hop(el, 160),
        clue() { ui.ring(el, { pad: 3 }); },
        // another thing that would belong to them stands in the open place for a moment
        async clue2(ask) {
          if (!p.more) return; const e = g(0, 0, 1, 0, FIELD(X(3) - 48, 14, 96, 96), pic(p.more, X(3), 62, 82)); e.setAttribute('opacity', 0); ask.append(e);
          await ui.tween(400, (t) => e.setAttribute('opacity', t)); await ui.wait(2600); await ui.tween(400, (t) => e.setAttribute('opacity', 1 - t)); e.remove();
        },
        async after(ask, card) { hole.replaceWith(FIELD(X(3) - 48, 14, 96, 96)); await hop([...el, card], 130); await ui.tween(300, (t) => frame.setAttribute('opacity', t)); },
      });
    },
  });

  /* ================================================================== one from every row */
  /* rows of n pictures; tags: from the easiest to the hardest thing that they have in common; trap: so many pictures share something with one other row, but not with all */
  const PSTEPS = [
    null, { rows: 2, n: 2, tags: [1, 1] }, { rows: 2, n: 3, tags: [1, 2] }, { rows: 2, n: 3, tags: [2, 4] }, { rows: 2, n: 4, tags: [3, 5] }, { rows: 3, n: 3, tags: [1, 4] },
    { rows: 3, n: 3, tags: [4, 6], trap: 1 }, { rows: 3, n: 3, tags: [5, 7], trap: 2 }, { rows: 3, n: 4, tags: [6, 8], trap: 3 }, { rows: 3, n: 4, tags: [7, 9], trap: 5 }, { rows: 3, n: 4, tags: [8, 9], trap: 7 },
  ];
  // the same tags as bits, to try many pictures quickly
  const BITS = {}, ALL = Object.keys(TAGS); for (const n of THINGS) BITS[n] = ALL.reduce((b, t, i) => (HAS[n].has(t) ? b | (1n << BigInt(i)) : b), 0n);
  /** could somebody say that these belong together, although they have no tag in common? (bee and flower; bee, flower and honey; elephant, banana and peach) */
  const tied = (list) => {
    const two = (f) => [[0, 1], [0, 2], [1, 2]].filter(([a, b]) => f(list[a], list[b])).length; if (list.length === 2) return related(...list);
    const n = two(related); return n > 1 || (n > 0 && two((a, b) => related(a, b) || near(a, b)) > 1);
  };
  const combos = (rows) => rows.reduce((l, row) => l.flatMap((c) => row.map((x) => [...c, x])), [[]]);
  PW.kind({
    id: 'pairs', area: 'words', chapter: PW.since(5), from: 5, name: 'Find what belongs together', line: 'pairs', test: 'Picture Concepts', trains: 'finding the idea that connects different things',
    icon: () => [0, 1].map((r) => [PW.rect(4, 6 + r * 46, 92, 42, 8, 'shade'), pic(r ? 'banana' : 'red-apple', r ? 73 : 27, 27 + r * 46, 28), pic(r ? 'automobile' : 'dog', r ? 27 : 73, 27 + r * 46, 28), PW.rect(r ? 55 : 9, 9 + r * 46, 36, 36, 8, 'none', { stroke: 'yellow', width: 4 })]),
    demo: (R, chapter) => PW.kinds.pairs.make(1, R, chapter > 4 ? 3 : 2),
    make: (level, R, rows = PSTEPS[level].rows) => PW.until(() => {
      const L = PSTEPS[level], tag = R.pick(ASKED.filter((t) => !TAGS[t][1] && TAGS[t][0] >= L.tags[0] && TAGS[t][0] <= L.tags[1])); let right;
      for (let i = 0; i < 40 && (!right || unclear(right, tag)); i++) right = R.sample(MEMBERS[tag], rows);
      if (unclear(right, tag)) return null;
      const table = right.map((n) => [n]), things = R.shuffle(THINGS); let trap = L.trap || 0;
      for (let i = 1; i < L.n; i++) for (const r of R.shuffle(range(rows))) {
        const rest = combos(table.filter((_, q) => q !== r)), bits = rest.map((c) => c.reduce((b, n) => b & BITS[n], ~0n)), others = rest.flat();
        const fits = (n) => !table.flat().includes(n) && !bits.some((b) => b & BITS[n]) && !rest.some((c) => tied([n, ...c]));
        const n = (trap > 0 && things.find((x) => others.some((o) => near(x, o)) && fits(x))) || things.find(fits); if (!n) return null;
        if (others.some((o) => near(n, o))) trap--; table[r].push(n);
      }
      if (trap > 0) return null;
      const mixed = table.map((row) => R.shuffle(row)), p = { rows: mixed, answer: mixed.map((row, r) => row.indexOf(right[r])), tag }; return PW.kinds.pairs.check(p) ? null : p;
    }),
    /** tries every choice of one picture from each row with every tag */
    check(p) {
      const good = combos(p.rows).filter((c) => common(c).length || tied(c)), right = p.answer.map((i, r) => p.rows[r][i]);
      if (!common(right).some((t) => TAGS[t][0] && right.every((n) => SURE[n].has(t)))) return 'nobody can be sure about the answer';
      return good.length !== 1 ? `${good.length} choices fit` : '';
    },
    view(p, ui) {
      // on an upright sheet the rows stand beside each other, so the pictures can be bigger
      const N = p.rows[0].length, M = p.rows.length, up = !ui.wide, W = up ? Math.max(M * 126 + 6, 290) : Math.max(N * 112 + 16, 400), H = up ? N * 112 + 18 : Math.max(M * 126 + 4, 300);
      const svg = ui.stage(W, H), choice = p.rows.map(() => null), at = (r, i) => { const a = (i - (N - 1) / 2) * 112, b = (r - (M - 1) / 2) * 126; return up ? [W / 2 + b, H / 2 + a] : [W / 2 + a, H / 2 + b]; }; let busy = false, over = false;
      const strips = p.rows.map((_, r) => { const [x, y] = at(r, (N - 1) / 2), w = up ? 116 : N * 112 + 12, h = up ? N * 112 + 12 : 116, e = PW.rect(x - w / 2, y - h / 2, w, h, 16, 'shade'); svg.append(e); return e; });
      const cells = p.rows.map((row, r) => row.map((n, i) => {
        const [x, y] = at(r, i), mark = PW.rect(-50, -50, 100, 100, 13, 'none', { stroke: 'yellow', width: 7, opacity: 0 }), body = g(0, 0, 1, 0, FIELD(-50, -50, 100, 100), pic(n, 0, 0, 84), mark), c = { r, i, body, mark, x, y, gone: false };
        c.el = g(x, y, 1, 0, body); svg.append(c.el); ui.tap(c.el, () => press(c), { label: label(n) }); return c;
      }));
      const all = cells.flat(), picked = () => choice.map((i, r) => (i === null ? null : cells[r][i]));
      const show = (c, on) => { c.mark.setAttribute('opacity', on ? 1 : 0); }, lay = (c) => { c.gone = true; c.el.setAttribute('opacity', 0.14); ui.off(c.el); };
      const K = ui.anew(); K.tell = () => ({ choice, gone: all.map((c) => c.gone) });
      if (K.was) { all.forEach((c, i) => { if (K.was.gone[i]) lay(c); }); K.was.choice.forEach((i, r) => { choice[r] = i; if (i !== null) show(cells[r][i], true); }); }
      function press(c) {
        if (busy || c.gone) return; const was = choice[c.r]; ui.snd('take');
        if (was !== null) show(cells[c.r][was], false);
        choice[c.r] = was === c.i ? null : c.i; if (choice[c.r] !== null) { show(c, true); if (!choice.includes(null)) judge(); }
      }
      /** the chosen ones glide together: if they fit they stay, else they part again */
      async function judge() {
        busy = true; ui.lock(true); const list = picked(), rest = [...strips, ...all.filter((c) => !list.includes(c)).map((c) => c.el)], dim = rest.map((e) => +(e.getAttribute('opacity') || 1));
        const move = (t) => { list.forEach((c, k) => c.el.setAttribute('transform', PW.move(PW.lerp(c.x, W / 2 + (k - (M - 1) / 2) * 108, t), PW.lerp(c.y, H / 2, t)))); rest.forEach((e, k) => e.setAttribute('opacity', dim[k] * (1 - t))); };
        await ui.wait(220); await ui.tween(520, move);
        if (list.every((c) => c.i === p.answer[c.r])) {
          over = true; ui.lock(false); const frame = PW.rect(W / 2 - M * 54 - 4, H / 2 - 58, M * 108 + 8, 116, 16, 'none', { stroke: 'yellow', width: 6 }); list.forEach((c) => show(c, false)); svg.append(frame); list.forEach((c) => ui.flash(c.body, 'yes')); ui.done(1200); return;
        }
        ui.wrong(list[0].body); list.slice(1).forEach((c) => ui.flash(c.body, 'oops')); await ui.wait(620); list.forEach((c) => show(c, false)); choice.fill(null);
        await ui.tween(420, (t) => move(1 - t)); busy = false; ui.lock(false);
      }
      return {
        // first wrong choices are changed, then the open rows are filled: so nothing wrong is judged on the way
        next() {
          if (over) return null; if (busy) return { wait: true };
          let r = choice.findIndex((i, q) => i !== null && i !== p.answer[q]); if (r < 0) r = choice.indexOf(null); return { tap: cells[r][p.answer[r]].el };
        },
        clue(n) {
          if (busy || over) return false;
          if (n === 1) { const r = Math.max(0, choice.findIndex((i, q) => i !== p.answer[q])); ui.ring(cells[r][p.answer[r]].el, { pad: 4 }); return true; }
          let any = false;
          cells.forEach((row, r) => {
            const wrong = row.filter((c) => c.i !== p.answer[r] && !c.gone), k = N > 2 ? Math.ceil(wrong.length / 2) : r ? 1 : 0;
            for (const c of wrong.slice(0, k)) { any = true; lay(c); if (choice[r] === c.i) { show(c, false); choice[r] = null; } }
          }); return any;
        },
      };
    },
  });

  /* ================================================================== what happens first? */
  // short names for drawing: a paper shape, one without shadow, a box, a round piece, a dot, a line; every picture is 100 x 100
  const cut = (d, c, o) => PW.cut(d, c, o), flat = (d, c) => PW.cut(d, c, { flat: true }), box = (x, y, w, h, c, r = 2) => PW.rect(x, y, w, h, r, c), ball = (x, y, r, c, o) => PW.shape('circle', c, x, y, r / 0.44, 0, o);
  const dot = (x, y, r, c) => PW.rect(x - r, y - r, 2 * r, 2 * r, r, c), ln = (d, c, w) => PW.line(d, c, w), oval = (x, y, a, b, c) => PW.s('ellipse', { cx: x, cy: y, rx: a, ry: b, fill: PW.color(c) }), sky = () => box(4, 4, 92, 92, 'sky', 8);
  const smoke = (x, y) => ln(`M${x} ${y}q-7 -8 0 -16t0 -16`, 'line', 4), drop = (x, y, size, c, turn) => PW.shape('drop', c, x, y, size, turn), leaf = (x, y, size, turn, c = 'green') => PW.shape('leaf', c, x, y, size, turn);
  const eyes = (x, y, d, r = 1.8) => [dot(x - d, y, r, 'ink'), dot(x + d, y, r, 'ink')];
  const chick = (x, y) => [ln(`M${x - 7} ${y + 16}V${y + 26}M${x + 7} ${y + 16}V${y + 26}`, 'red', 3), ball(x, y, 18, 'yellow'), ball(x, y - 22, 13, 'yellow'), eyes(x, y - 25, 5), flat(`M${x - 4} ${y - 21}H${x + 4}L${x} ${y - 15}Z`, 'red'), ln(`M${x - 10} ${y - 2}q3 9 10 5`, 'wood', 3)];
  const wings = (x, y, k) => [ln(`M${x} ${y - 12 * k}q-3 -8 -8 -9M${x} ${y - 12 * k}q3 -8 8 -9`, 'ink', 2), [-1, 1].map((q) => [ball(x + 15 * k * q, y - 7 * k, 14 * k, 'red'), ball(x + 12 * k * q, y + 11 * k, 10 * k, 'yellow'), dot(x + 15 * k * q, y - 7 * k, 5 * k, 'plum')]), box(x - 2.6, y - 13 * k, 5.2, 30 * k, 'ink', 2.6)];
  const worm = (list, r) => list.map(([x, y], i) => ball(x, y, r, i === list.length - 1 ? 'red' : 'yellow', { sy: 1.2, sx: 0.8 }));
  const frog = (y, k, legs, tail) => [
    tail ? ln(`M50 ${y + 8 * k}Q${50 + 7 * k} ${y + 16 * k} 50 ${y + (10 + tail) * k}`, 'green', 5 * k) : null, legs > 1 ? ln(`M${50 - 9 * k} ${y - 2 * k}l${-9 * k} ${-1 * k}l${-2 * k} ${-9 * k}M${50 + 9 * k} ${y - 2 * k}l${9 * k} ${-1 * k}l${2 * k} ${-9 * k}`, 'green', 4.5 * k) : null,
    legs ? ln(`M${50 - 8 * k} ${y + 8 * k}l${-12 * k} ${-3 * k}l${4 * k} ${12 * k}l${-7 * k} ${2 * k}M${50 + 8 * k} ${y + 8 * k}l${12 * k} ${-3 * k}l${-4 * k} ${12 * k}l${7 * k} ${2 * k}`, 'green', 5 * k) : null,
    oval(50, y, 11 * k, 13 * k, 'green'), [-1, 1].map((q) => [dot(50 + q * 6 * k, y - 9 * k, 4 * k, 'white'), dot(50 + q * 6 * k, y - 10 * k, 2 * k, 'ink')])];
  const vase = (x, y, turn) => g(x, y, 1, turn, ln('M0 -14V-30', 'green', 3), PW.shape('flower', 'red', 0, -34, 20), cut('M-7 -16H7L5 -10Q13 -4 9 14H-9Q-13 -4 -5 -10Z', 'blue'));
  const bits = (list) => list.map(([x, y, t]) => g(x, y, 1, t, flat('M-7 5L-3 -6L7 3Z', 'blue')));
  const slice = (c, top) => [cut('M22 34Q22 20 36 22Q50 16 64 22Q78 20 78 34Q78 42 73 44V82H27V44Q22 42 22 34Z', 'wood'), flat('M28 34Q28 26 38 27Q50 22 62 27Q72 26 72 34Q72 39 67 41V77H33V41Q28 39 28 34Z', c), top];
  const loaf = (x, y, c, w = 60) => [cut(`M${x} ${y}q-3 -26 14 -26h${w - 28}q17 0 14 26z`, c), range(Math.round(w / 20)).map((i) => ln(`M${x + 12 + i * 18} ${y - 20}l6 8`, c === 'wood' ? 'paper' : 'line', 3))];
  const envelope = (y) => [cut(`M18 ${y}H82V${y + 44}H18Z`, 'yellow')], page = (y, h, rows) => [cut(`M26 ${y}H74V${y + h}H26Z`, 'white'), range(rows).map((i) => ln(`M34 ${y + 12 + i * 9}H${i % 3 === 2 ? 54 : 66}`, 'grey', 3))];
  const flower5 = (k) => { const h = [0, 11, 24, 40, 46, 46][k], y = 72 - h; return k < 1 ? null : [ln(`M50 74V${y}`, 'green', 5), range([0, 1, 2, 3, 3, 3][k]).map((i) => { const yy = k === 1 ? y : 66 - i * 14, q = k === 1 ? 17 : 22; return [leaf(41, yy - 3, q, -62), leaf(59, yy - 3, q, 62)]; })]; };
  /*
   * name: [from level, pictures that must be there so that the direction is clear, draw(k)]. The six pictures show something
   * that cannot run backwards: what is burnt, eaten, broken, cut or grown never comes back.
   */
  const TALES = {
    flower: [1, '', (k) => [box(4, 72, 92, 24, 'wood', 6), k ? ln('M50 74V88M50 79L42 88M50 79L58 88', 'paper', 2.5) : [flat('M34 71Q50 96 66 71Z', 'white'), drop(50, 79, 15, 'ink')], flower5(k), k === 4 ? [drop(50, 22, 26, 'yellow'), flat('M40 24Q40 36 50 36T60 24Q54 28 50 24Q46 28 40 24Z', 'green')] : k === 5 ? [PW.shape('flower', 'yellow', 50, 25, 48), dot(50, 25, 9, 'wood')] : null]],
    candle: [1, '', (k) => { const h = [64, 54, 42, 30, 18, 9][k], y = 84 - h; return [box(22, 84, 56, 8, 'blue', 4), k ? oval(50, 83, 14 + 2.4 * k, 4, 'red') : null, box(39, y, 22, h, 'red', 3), ln(`M50 ${y}v-5`, 'ink', 2.6), k && k < 5 ? [drop(50, y - 15, 22, 'yellow'), drop(50, y - 11, 10, 'red')] : null, k > 0 && k < 5 ? box(k % 2 ? 36.5 : 58.5, y + 2, 5, 9, 'red', 2.5) : null, k === 5 ? smoke(50, y - 9) : null]; }],
    snowman: [1, '', (k) => {
      const b = [19, 18, 15, 11, 7, 0][k], h = [12, 11, 9.5, 7, 0, 0][k], yb = 84 - b, yh = yb - b - h + 3, hat = (x, y, q, t = 0) => g(x, y, q, t, box(-13, -3, 26, 4, 'ink'), box(-8, -17, 16, 15, 'ink'), box(-8, -7, 16, 4, 'red', 0));
      return [sky(), k ? ball(80, 20, 7 + k * 1.3, 'yellow', { flat: true }) : null, flat('M4 80H96V88Q96 96 88 96H12Q4 96 4 88Z', 'white'), k ? oval(50, 86, [0, 16, 26, 34, 38, 41][k], 5.5, 'blue') : null, k < 4 ? ln(`M${50 - b} ${yb - 4}l-13 -9M${50 + b} ${yb - 4}l13 -9`, 'wood', 3) : ln('M22 84l14 3M66 90l14 -4', 'wood', 3),
        b ? ball(50, yb, b, 'white') : null, h ? [ball(50, yh, h, 'white'), eyes(50, yh - 2, h * 0.38), flat(`M49 ${yh + 1}l${h * 1.1} 3l${-h * 1.1} 2z`, 'red'), hat(50, yh - h + 2, h / 12)] : k === 4 ? [hat(48, 72, 0.7, -8), flat('M62 82l13 3l-13 3z', 'red')] : [hat(42, 84, 0.7, -14), flat('M58 84l13 3l-13 3z', 'red')]];
    }],
    chick: [1, '', (k) => {
      const low = 'M22 58L31 51L40 59L50 51L60 59L69 51L78 58Q79 88 50 88T22 58Z', top = 'M22 58L31 51L40 59L50 51L60 59L69 51L78 58Q72 22 50 22T22 58Z';
      return [ln('M10 90H90', 'wood', 5), k < 3 ? cut('M50 20C69 20 79 46 79 61A29 27 0 0 1 21 61C21 46 31 20 50 20Z', 'sky') : null, k === 1 ? ln('M33 50L41 57L48 48', 'ink', 2.5) : null, k === 2 ? [flat('M40 47L50 40L61 47L58 59L49 62L40 57Z', 'ink'), flat('M45 48H56L50 57Z', 'red'), ln('M22 58L31 51L40 57M61 57L69 51L78 58', 'ink', 2.5)] : null,
        k === 3 ? [ball(50, 52, 20, 'yellow'), eyes(50, 50, 7, 2.2), flat('M45 54H55L50 61Z', 'red'), g(0, -17, 1, 0, cut(top, 'sky')), cut(low, 'sky')] : k === 4 ? [ball(50, 58, 20, 'yellow'), ball(50, 34, 15, 'yellow'), eyes(50, 31, 6, 2), flat('M46 35H54L50 42Z', 'red'), cut(low, 'sky')] : k === 5 ? [g(20, 87, 0.36, -12, g(-50, -88, 1, 0, cut(low, 'sky'))), g(80, 74, 0.36, 172, g(-50, -58, 1, 0, cut(top, 'sky'))), chick(50, 62)] : null];
    }],
    butterfly: [1, '', (k) => [g(0, 6, 1, 0, ln('M6 16H94', 'wood', 6), k < 5 ? [leaf(78, 40, 44, 160), [[64, 44, 8], [92, 52, 8], [88, 30, 8], [70, 58, 9]].slice(0, k).map(([x, y, r]) => dot(x, y, r, 'white'))] : null,
      k === 0 ? worm([[72, 48], [75, 43], [78, 38]], 3.5) : k === 1 ? worm(range(6).map((i) => [18 + i * 8, 10 + (i % 2) * 2]), 6) : k === 2 ? worm([[36, 21], [35, 30], [35, 39], [36, 48], [40, 56], [47, 59], [52, 53]], 6) : null,
      k > 2 ? g(k === 5 ? -20 : 0, 0, 1, 0, cut('M36 17Q22 36 28 58Q36 72 44 58Q50 36 36 17Z', 'wood'), k > 3 ? flat('M36 30L42 46L38 64L31 52Z', 'white') : ln('M28 36Q36 41 44 36M27 47Q36 52 45 47M29 58Q36 62 43 58', 'paper', 2.5)) : null, k === 4 ? wings(56, 70, 0.55) : k === 5 ? wings(62, 54, 1.12) : null)]],
    frog: [2, '', (k) => [sky(), k < 5 ? [ln('M14 90Q8 76 16 64M22 92Q26 78 20 70', 'green', 4), [frog(44, 0.7, 0, 26), frog(42, 1.1, 0, 26), frog(44, 1.25, 1, 24), frog(46, 1.4, 2, 18), frog(48, 1.5, 2, 7)][k]] : [oval(50, 82, 40, 10, 'grey'), frog(50, 1.6, 2, 0)]]],
    house: [2, '', (k) => [box(4, 84, 92, 12, 'green', 6), box(20, 80, 60, 6, 'grey'), k ? box(24, k === 1 ? 66 : 48, 52, k === 1 ? 15 : 33, 'red', 1) : null, k === 1 ? ln('M24 73H76M37 66V73M55 66V73M46 73V80M66 73V80', 'white', 1.6) : k > 1 ? [box(34, 60, 13, 21, k > 4 ? 'wood' : 'white', 1), box(55, 57, 14, 13, k > 4 ? 'yellow' : 'white', 1)] : null,
      k > 4 ? [ln('M62 57V70M55 63.5H69', 'white', 2), dot(43.5, 71, 1.5, 'ink'), box(62, 24, 9, 20, 'plum', 1), ln('M67 19q-6 -5 0 -9t2 -5', 'line', 3.5)] : null, k === 3 ? ln('M17 49L50 20L83 49M33 49V35M50 49V22M67 49V35', 'wood', 4) : k > 3 ? cut('M13 50L50 17L87 50Z', 'blue') : null]],
    apple: [1, '', (k) => k < 4 ? [ln('M50 34Q49 22 55 14', 'wood', 4), leaf(66, 19, 20, 60), flat('M50 34C40 24 15 26 15 53C15 75 34 91 44 88Q50 86 56 88C66 91 85 75 85 53C85 26 60 24 50 34Z', 'red'), [[88, 46, 14], [86, 68, 13], [13, 54, 15]].slice(0, k).map(([x, y, r]) => dot(x, y, r, 'white')), k > 1 ? dot(72, 86, 9, 'white') : null]
      : [ln('M50 32Q49 22 55 14', 'wood', 4), flat(k === 4 ? 'M50 34C40 26 26 28 22 37Q42 50 40 62Q38 76 30 80Q38 90 50 87Q62 90 70 80Q62 74 60 62Q58 50 78 37C74 28 60 26 50 34Z' : 'M50 34C42 28 33 29 30 36Q46 50 45 62Q44 74 36 82Q43 89 50 87Q57 89 64 82Q56 74 55 62Q54 50 70 36C67 29 58 28 50 34Z', 'shade'),
        flat(k === 4 ? 'M50 34C40 26 26 28 22 37Q50 46 78 37C74 28 60 26 50 34ZM30 80Q38 90 50 87Q62 90 70 80Q50 77 30 80Z' : 'M50 34C42 28 33 29 30 36Q50 42 70 36C67 29 58 28 50 34ZM36 82Q43 89 50 87Q57 89 64 82Q50 80 36 82Z', 'red'), drop(47, 58, 9, 'ink', 8), drop(54, 63, 9, 'ink', -8)]],
    cake: [1, '', (k) => { const w = [64, 64, 48, 32, 15, 0][k]; return [box(8, 82, 84, 6, 'grey', 3), w ? [box(18, 54, w, 28, 'wood', 3), box(18, 50, w, 9, 'red', 3), box(18, 66, w, 4, 'paper', 0)] : null, k < 2 ? [30, 50, 70].map((x) => [box(x - 2, 34, 4, 16, 'blue', 1), k ? ln(`M${x} 30q-4 -5 0 -10t0 -9`, 'line', 3) : drop(x, 26, 12, 'yellow')]) : range(k + 1).map((i) => dot(84 - i * 13, 79 - (i % 2), 2, 'wood')), k === 5 ? g(46, 66, 1, -14, box(-30, -2, 32, 4, 'plum', 2), box(0, -7, 8, 14, 'plum', 4), [-7, -1.5, 4].map((y) => box(4, y, 19, 3, 'plum', 1.5))) : null]; }],
    pizza: [3, '', (k) => [sky(), ball(50, 50, 38, k > 3 ? 'wood' : 'paper'), k ? dot(50, 50, 31, 'red') : null, k > 1 ? flat('M50 23Q62 20 66 30Q79 34 76 47Q82 58 70 65Q68 77 54 75Q42 82 34 72Q22 68 25 55Q18 44 29 36Q36 22 50 23Z', 'yellow') : null, k > 2 ? [[40, 38], [60, 42], [48, 57], [64, 60], [34, 56]].map(([x, y], i) => [dot(x, y, 5.5, i % 2 ? 'green' : 'plum'), dot(x, y, 2, i % 2 ? 'yellow' : 'red')]) : null,
      k > 4 ? [flat('M50 50L94 50A46 46 0 0 0 50 6Z', 'sky'), ln('M50 50V80M50 50L24 24', 'wood', 2)] : null, k === 4 ? [smoke(38, 48), smoke(62, 50)] : null]],
    balloon: [2, '4|5', (k) => { const r = [0, 11, 18, 26, 27, 14][k], y = [0, 66, 58, 48, 38, 24][k]; return k === 5 ? [sky(), PW.shape('cloud', 'white', 26, 30, 30), flat('M4 80Q30 66 56 80T96 78V88Q96 96 88 96H12Q4 96 4 88Z', 'green'), ln(`M66 ${y + r}q-7 12 0 22t-2 16`, 'ink', 2), flat(`M66 ${y + r - 2}l-5 7h10z`, 'red'), PW.shape('drop', 'red', 66, y, 34, 180)]
      : [ln('M12 90H88', 'wood', 5), k === 0 ? cut('M28 84Q26 74 38 74Q56 78 66 80L76 78V86L66 85Q50 90 36 88Q28 88 28 84Z', 'red') : [flat(`M50 ${y + r}l-4 12h8z`, 'red'), cut(`M50 ${y - r}C${50 + r * 1.3} ${y - r} ${50 + r * 1.15} ${y + r * 0.5} 50 ${y + r * 1.15}C${50 - r * 1.15} ${y + r * 0.5} ${50 - r * 1.3} ${y - r} 50 ${y - r}Z`, 'red'), k === 4 ? [ln(`M50 ${y + r + 11}q-7 6 0 11t-2 8`, 'ink', 2.5), ln(`M44 ${y + r + 7}h12`, 'ink', 3)] : null]]; }],
    bread: [3, '', (k) => [sky(), k < 2 ? [k ? cut('M26 54Q26 30 50 30T74 54Z', 'paper') : [cut('M30 54Q48 26 70 54Z', 'white'), ln('M64 48L82 16', 'wood', 5)], cut('M18 52H82Q80 86 50 86T18 52Z', 'blue')] : k === 2 ? [box(12, 74, 76, 6, 'grey', 3), loaf(20, 74, 'paper')] : k === 3 ? [box(12, 14, 76, 74, 'grey', 5), [26, 42, 58, 74].map((x) => dot(x, 24, 4, 'ink')), box(20, 34, 60, 44, 'ink', 4), box(24, 38, 52, 36, 'yellow', 3), ln('M24 66H76', 'ink', 2.5), g(50, 65, 0.7, 0, loaf(-30, 0, 'paper'))]
      : [box(8, 74, 84, 7, 'plum', 3), k === 4 ? [loaf(20, 74, 'wood'), smoke(40, 42), smoke(60, 42)] : [loaf(14, 74, 'wood', 38), [58, 72].map((x) => [cut(`M${x} 74V56Q${x - 4} 47 ${x + 6} 47T${x + 12} 56V74Z`, 'wood'), flat(`M${x + 2} 72V57Q${x} 50 ${x + 6} 50T${x + 10} 57V72Z`, 'paper')])]]]],
    letter: [5, '1 5', (k) => [sky(), k < 3 ? [page(12, 76, [0, 3, 6][k]), k === 2 ? PW.shape('heart', 'red', 62, 76, 14) : g(k ? 56 : 78, k ? 42 : 84, 1, k ? 40 : -70, flat('M-4 -8H4V-44H-4Z', 'yellow'), flat('M-4 -8H4L0 0Z', 'wood'), box(-4, -46, 8, 6, 'red', 1))]
      : k === 3 ? [flat('M18 44L50 16L82 44Z', 'wood'), page(18, 56, 3), cut('M18 44L50 66L82 44V88H18Z', 'yellow')] : k === 4 ? [envelope(28), ln('M18 29L50 54L82 29', 'wood', 3), box(66, 57, 11, 11, 'red', 1), ln('M26 60H46M26 66H40', 'ink', 2.5)] : [box(46, 74, 8, 22, 'grey', 1), cut('M22 76V34Q22 14 50 14T78 34V76Z', 'red'), box(32, 40, 36, 6, 'ink', 3), flat('M36 43H64V22H36Z', 'yellow'), box(55, 25, 6, 6, 'blue', 1), box(34, 56, 32, 11, 'white', 1)]]],
    castle: [3, '', (k) => {
      const top = (x, y, w) => cut(`M${x} 78V${y}h${w / 5}v5h${w / 5}v-5h${w / 5}v5h${w / 5}v-5h${w / 5}V78Z`, 'yellow'), wet = [10, 24, 40, 58, 76, 92][k], flag = (x, y, t) => g(x, y, 1, t, ln('M0 0V-20', 'ink', 2.5), flat('M0 -20L14 -15L0 -10Z', 'red'));
      return [flat('M4 70H96V88Q96 96 88 96H12Q4 96 4 88Z', 'wood'), k < 4 ? flag(52, k < 3 ? 32 : 58, k < 3 ? 0 : 28) : null, k < 2 ? top(24, 46, 16) : k === 2 ? cut('M20 78Q30 62 42 78Z', 'yellow') : null, k < 3 ? top(42, 30, 20) : k === 3 ? cut('M36 78Q50 46 66 78Z', 'yellow') : k === 4 ? cut('M44 80Q62 62 78 80Z', 'yellow') : null, k < 3 ? [top(64, 46, 16), k < 2 ? box(48, 62, 8, 16, 'wood', 4) : null] : k === 3 ? cut('M60 78Q74 54 84 78Z', 'yellow') : null,
        flat(`M4 74Q${4 + wet / 4} 69 ${4 + wet / 2} 74T${4 + wet} 78Q${Math.min(96, 6 + wet)} 88 ${Math.min(96, 4 + wet)} 96H12Q4 96 4 88Z`, 'blue'), k > 3 ? flag(k === 4 ? 36 : 62, k === 4 ? 80 : 78, 74) : null];
    }],
    campfire: [2, '', (k) => {
      const fire = (h) => [cut(`M50 ${80 - h}Q${50 + h * 0.5} ${80 - h * 0.35} ${50 + h * 0.3} 78H${50 - h * 0.3}Q${50 - h * 0.5} ${80 - h * 0.5} ${50 - h * 0.12} ${80 - h * 0.62}Z`, 'red'), flat(`M50 ${80 - h * 0.6}Q${50 + h * 0.26} ${80 - h * 0.2} ${50 + h * 0.15} 78H${50 - h * 0.15}Q${50 - h * 0.26} ${80 - h * 0.25} 50 ${80 - h * 0.6}Z`, 'yellow')], wood = k < 3 ? 'wood' : 'ink';
      return [ln('M10 90H90', 'line', 5), k < 3 ? ln('M50 80L50 52M42 82L56 54M60 82L46 54', wood, 7) : null, k > 0 && k < 4 ? fire([0, 24, 62, 34][k]) : null, k < 3 ? ln('M24 84L76 74M24 74L76 84', wood, 9) : k === 3 ? ln('M32 84L66 76M34 76L62 84', wood, 9) : null,
        k === 4 ? [ln('M34 84L50 79M52 84L66 80', 'ink', 9), [38, 48, 58].map((x) => dot(x, 86, 3.5, 'red')), smoke(44, 70), smoke(58, 66)] : k === 5 ? [cut('M22 88Q36 68 50 74T78 88Z', 'grey'), ln('M40 82h5M56 84h5', 'ink', 3)] : null];
    }],
    glass: [3, '', (k) => { const l = [0, 12, 23, 34, 43, 43][k], y = 88 - l, w = (q) => 15 + (88 - q) * 0.11; return [ln('M8 91H92', 'line', 4), k === 5 ? oval(50, 91, 38, 5, 'blue') : null, k ? ln(`M50 26V${y + 4}`, 'blue', 6) : drop(50, 32, 12, 'blue'), k ? flat(`M${50 - w(y)} ${y}H${50 + w(y)}L65 88H35Z`, 'blue') : null, ln('M30 42L35 88H65L70 42', 'ink', 3.5), k === 5 ? ln('M30 43Q24 43 25 54L27 86M70 43Q76 43 75 54L73 86', 'blue', 4.5) : null, cut('M10 10H50Q58 10 58 18V26H42V22H10Z', 'grey'), box(24, 4, 14, 7, 'red', 2)]; }],
    pencil: [5, '', (k) => {
      const L = [52, 45, 37, 29, 20, 11][k], [x, y, t] = [[24, 66, 60], [86, 18, 215], [14, 34, 140], [86, 50, 215], [14, 66, 128], [86, 82, 300]][k], body = L - 12;
      return [k ? ln(['M14 18H86', 'M14 18H86V34H14', 'M14 18H86V34H14V50H86', 'M14 18H86V34H14V50H86V66H14', 'M14 18H86V34H14V50H86V66H14V82H86'][k - 1], 'blue', 4) : null, g(x, y, 1, t, flat('M-5 -10H5L0 0Z', 'wood'), flat('M-2 -4H2L0 0Z', 'ink'), body > 0 ? [box(-5, -10 - body, 10, body, 'yellow', 0), box(-5, -14 - body, 10, 6, 'red', 1)] : box(-5, -13, 10, 5, 'red', 1))];
    }],
    dandelion: [4, '', (k) => {
      const y = [52, 38, 32, 32, 32, 32][k], seed = (x, q, t) => g(x, q, 1, t, ln('M0 0V9', 'ink', 1.6), ln('M0 0L-5 -5M0 0V-6M0 0L5 -5', 'white', 2.2)), rays = (n) => range(n).map((i) => { const a = (i * 24 - 180) * Math.PI / 180; return [ln(`M50 ${y}L${50 + Math.cos(a) * 17} ${y + Math.sin(a) * 17}`, 'white', 2), dot(50 + Math.cos(a) * 19, y + Math.sin(a) * 19, 3.2, 'white')]; });
      return [sky(), flat('M4 82H96V88Q96 96 88 96H12Q4 96 4 88Z', 'green'), ln(`M50 84V${y}`, 'green', 5), leaf(38, 78, 24, -66), leaf(62, 78, 24, 66), k === 0 ? [drop(50, y, 24, 'green'), drop(50, y - 5, 10, 'yellow')] : k === 1 ? [PW.shape('flower', 'yellow', 50, y, 44), ball(50, y, 9, 'yellow')] : [rays([0, 0, 15, 9, 3, 0][k]), dot(50, y, 4.5, 'wood')], k === 3 ? [seed(76, 26, 40), seed(84, 44, 60), seed(70, 46, 30)] : k === 4 ? [seed(68, 20, 30), seed(80, 32, 45), seed(85, 16, 60), seed(76, 52, 50), seed(82, 62, 70)] : null];
    }],
    vase: [3, '', (k) => [ln('M4 92H96', 'line', 5), k < 4 ? [box(4, 60, 50, 6, 'wood', 2), ln('M12 64V90M46 64V90', 'wood', 5)] : null, k === 0 ? vase(28, 46, 0) : k === 1 ? vase(52, 45, 22) : k === 2 ? [vase(64, 38, 145), dot(86, 46, 2.5, 'blue'), dot(80, 38, 2, 'blue'), dot(74, 82, 2, 'blue')] : k === 3 ? [oval(72, 91, 20, 4, 'blue'), bits([[60, 86, 0], [70, 82, 60], [80, 87, 130], [68, 90, 200]]), g(76, 74, 1, 40, ln('M0 0V18', 'green', 3), PW.shape('flower', 'red', 0, -3, 18))]
      : k === 4 ? [bits([[60, 88, 0], [68, 84, 60], [74, 89, 130], [66, 91, 200], [71, 79, 20]]), ln('M22 18L40 64', 'wood', 5), g(43, 72, 1, -21, cut('M-9 -8H9L14 14H-14Z', 'yellow'))] : [cut('M30 44H70L65 90H35Z', 'grey'), bits([[42, 38, 0], [52, 34, 60], [60, 39, 130]]), box(27, 40, 46, 7, 'ink', 3)]]],
    toast: [2, '', (k) => k === 1 ? [g(18, 4, 0.64, 0, slice('paper')), cut('M14 46Q14 38 24 38H76Q86 38 86 46V84H14Z', 'blue'), box(26, 40, 48, 4, 'ink', 2), box(84, 54, 8, 5, 'red', 2), box(20, 84, 10, 5, 'ink', 1), box(70, 84, 10, 5, 'ink', 1)]
      : slice(k ? 'yellow' : 'paper', [k > 1 ? flat('M28 34Q28 26 38 27Q50 22 62 27Q72 26 72 34Q72 39 67 41V77H33V41Q28 39 28 34Z', 'wood') : null, k > 1 ? ln('M38 36H40M58 34H60M46 46H48M60 56H62M40 60H42M52 68H54', 'plum', 2.5) : null, k > 2 ? cut('M36 38Q50 30 64 38Q66 52 60 68Q50 74 40 66Q34 52 36 38Z', 'yellow') : null, k > 3 ? flat('M40 42Q50 34 60 44Q62 56 54 64Q44 66 41 56Q36 50 40 42Z', 'red') : null, k > 4 ? [[80, 26, 13], [66, 18, 11], [84, 46, 12], [70, 38, 8]].map(([x, y, r]) => dot(x, y, r, 'white')) : null])],
    scarf: [4, '5', (k) => { const l = [7, 20, 33, 46, 58, 66][k], r = [20, 17, 14, 11, 7, 0][k]; return [box(18, 20, 26, l, 'red', 1), range(Math.floor(l / 13)).map((i) => box(18, 28 + i * 13, 26, 4, 'yellow', 0)), k < 5 ? [ln('M10 26L54 14M50 27L12 13', 'grey', 3.5), ln(`M46 20Q64 20 66 ${70 - r}`, 'red', 2.5), ball(70, 86 - r, r, 'red'), ln(`M${70 - r * 0.7} ${86 - r * 1.3}Q70 ${86 - r * 0.6} ${70 + r * 0.7} ${86 - r * 1.3}M${70 - r * 0.7} ${86 - r * 0.7}Q70 ${86 - r * 1.5} ${70 + r * 0.7} ${86 - r * 0.7}`, 'plum', 2)] : ln('M20 20V12M26 20V12M32 20V12M38 20V12M43 20V12M20 86V94M26 86V94M32 86V94M38 86V94M43 86V94', 'red', 3)]; }],
    dominoes: [5, '', (k) => [ln('M4 88H96', 'line', 4), range(4).map((i) => { const j = k === 5 ? 3 - i : i, t = k === 5 ? (j === 3 ? 90 : 64) : j < k - 1 ? 52 : j === k - 1 ? 18 : 0; return g(13 + j * 16, 86, 1, t, PW.rect(-8, -35, 8, 35, 1.5, 'blue', { stroke: 'white', width: 1.2 }), dot(-4, -26, 1.7, 'white'), dot(-4, -9, 1.7, 'white')); })]],
    paper: [6, '0 3', (k) => {
      const hole = 'M50 38L62 50L50 62L38 50Z', all = [hole, 'M14 38L26 50L14 62Z', 'M86 38L74 50L86 62Z', 'M38 14L50 26L62 14Z', 'M38 86L50 74L62 86Z', 'M26 26H34V34H26Z', 'M66 26H74V34H66Z', 'M26 66H34V74H26Z', 'M66 66H74V74H66Z'], q = [all[5], 'M14 38L26 50H14Z', 'M38 14L50 26V14Z', 'M50 38L38 50H50Z'], h = [...q, all[7], 'M14 62L26 50H14Z', 'M38 86L50 74V86Z', 'M50 62L38 50H50Z'];
      const sheet = k === 0 || k === 5 ? cut('M14 14H86V86H14Z', 'blue') : k === 1 || k === 4 ? cut('M14 14H50V86H14Z', 'blue') : cut('M14 14H50V50H14Z', 'blue');
      return [g(k === 0 || k === 5 ? 0 : 18, k === 2 || k === 3 ? 14 : 0, 1, 0, sheet, (k === 3 ? q : k === 4 ? h : k === 5 ? all : []).map((d) => flat(d, 'white')), k === 1 ? ln('M50 16V84', 'sky', 2.5) : k === 2 ? ln('M50 16V48M16 50H48', 'sky', 2.5) : k === 4 ? ln('M50 16V84', 'sky', 2.5) : null), k === 3 ? [flat('M40 78h8v8h-8z', 'blue'), flat('M56 84l12 -8v12z', 'blue'), flat('M22 80l12 6h-12z', 'blue'), flat('M74 74l10 10h-12z', 'blue')] : null];
    }],
  };
  /*
   * Later the order must be thought out, because nobody has seen these pictures before.
   * name: { make(R, level) six states, draw(state), next(a, b): can the state b come after the state a? }
   */
  const adds = (a, b) => a.length < b.length && a.every((x) => b.includes(x)), grows = (a, b) => a.every((v, i) => v <= b[i]) && a.some((v, i) => v < b[i]);
  const DAUBS = {                                       // what can be painted on the canvas, from the back to the front
    air: () => box(16, 12, 68, 34, 'sky', 0), hill: () => flat('M16 68V52Q36 36 54 50T84 48V68Z', 'green'), sun: () => dot(73, 22, 7, 'yellow'), bird: () => ln('M24 22q4 -5 7 0q4 -5 7 0', 'ink', 2.5), house: () => [box(26, 42, 17, 16, 'red', 0), flat('M22 43L34.5 31L47 43Z', 'plum')],
    tree: () => [box(63, 48, 4, 14, 'wood', 1), dot(65, 42, 9, 'blue')], bloom: () => [ln('M53 66V58', 'ink', 2), dot(53, 57, 4, 'red')], cloud: () => PW.shape('cloud', 'grey', 52, 20, 18, 0, { flat: true }),
  };
  const bite = (x, y, n) => [[8, -8], [-9, 3], [6, 9]].slice(0, n).map(([a, b]) => dot(x + a, y + b, 6.5, 'white'));
  /* paper glued on paper: a piece is [form, x, y, size, color]; hit() tells whether it covers a point */
  const PLACE = [25, 50, 75];
  const hit = ([f, x, y, r], a, b) => (f === 'circle' ? (a - x) ** 2 + (b - y) ** 2 < r * r : f === 'square' ? Math.max(Math.abs(a - x), Math.abs(b - y)) < r : f === 'triangle' ? b < y + r && b > y - r + Math.abs(a - x) * 2 : f === 'wide' ? Math.abs(b - y) < r && a > 8 && a < 92 : Math.abs(a - x) < r && b > 8 && b < 92);
  const outline = ([f, x, y, r]) => (f === 'circle' ? `M${x - r} ${y}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0Z` : f === 'triangle' ? `M${x} ${y - r}L${x + r} ${y + r}H${x - r}Z` : f === 'square' ? `M${x - r} ${y - r}h${2 * r}v${2 * r}h${-2 * r}Z` : f === 'wide' ? `M8 ${y - r}H92V${y + r}H8Z` : `M${x - r} 8H${x + r}V92H${x - r}Z`);
  const SPOTS = range(24 * 24).map((i) => [10.3 + (i % 24) * 3.43, 10.3 + Math.floor(i / 24) * 3.43]), seen = (list) => SPOTS.map(([a, b]) => list.reduce((c, q) => (hit(q, a, b) ? q[4] : c), ''));
  const EVERYPIECE = [...['circle', 'square', 'triangle'].flatMap((f) => PLACE.flatMap((x) => PLACE.flatMap((y) => [11, 18].map((r) => [f, x, y, r])))), ...PLACE.flatMap((q) => [['wide', 50, q, 8], ['high', q, 50, 8]])];
  const inside = EVERYPIECE.map((q) => SPOTS.map(([a, b]) => hit(q, a, b)));
  /** looks only at the two pictures: is there one piece that, glued on the first, gives the second? */
  const glued = (a, b) => { const A = seen(a), B = seen(b); return inside.some((m) => { const c = B[m.indexOf(true)]; return c && m.every((q, i) => (q ? B[i] === c : A[i] === B[i])) && m.some((q, i) => q && A[i] !== c); }); };
  const UNSEEN = {
    canvas: { make: (R) => { const l = R.sample(Object.keys(DAUBS), 6); return range(6, (k) => l.slice(0, k + 1)); }, next: adds, draw: (st) => [ln('M50 6V12M28 70L18 94M72 70L82 94', 'wood', 5), cut('M14 10H86V70H14Z', 'white'), PW.rect(14, 10, 72, 60, 0, 'none', { stroke: 'wood', width: 2 }), box(10, 69, 80, 6, 'wood', 2), Object.keys(DAUBS).filter((n) => st.includes(n)).map((n) => DAUBS[n]())] },
    cookies: {
      make: (R) => { const l = [[0, 0, 0, 0]]; while (l.length < 6) { const n = l[l.length - 1].slice(); for (let i = R.int(1, 2); i > 0; i--) { const j = R.pick(range(4).filter((q) => n[q] < 4)); if (j !== undefined) n[j]++; } l.push(n); } return l; }, next: grows,
      draw: (st) => [PW.rect(5, 5, 90, 90, 45, 'none', { stroke: 'line', width: 5 }), st.map((n, i) => { const x = i % 2 ? 67 : 33, y = i > 1 ? 67 : 33; return n > 3 ? [[-5, 2], [4, -4], [6, 6]].map(([a, b]) => dot(x + a, y + b, 1.6, 'wood')) : [dot(x, y, 14, 'wood'), [[-5, -6], [5, 0], [-3, 6], [1, -9]].map(([a, b]) => dot(x + a, y + b, 1.9, 'ink')), bite(x, y, n)]; })],
    },
    petals: {
      make: (R) => { const l = R.shuffle(range(8)), cut3 = [0, ...R.sample(range(7, (i) => i + 1), 4).sort((a, b) => a - b), 8]; return cut3.map((n) => l.slice(0, n)); }, next: adds,
      draw: (st) => [ln('M6 88H94', 'line', 5), ln('M50 66V32', 'green', 4), cut('M38 62H62L58 70Q68 78 60 88H40Q32 78 42 70Z', 'blue'), range(8).map((i) => { const a = (i * Math.PI) / 4, x = 50 + Math.cos(a) * 13, y = 27 + Math.sin(a) * 13; return st.includes(i) ? g([12, 24, 72, 86, 18, 78, 28, 90][i], [84, 82, 84, 82, 76, 76, 85, 85][i], 1, i * 50, flat('M-6 0Q0 -7 6 0Q0 5 -6 0Z', 'red')) : dot(x, y, 7.5, 'red'); }), dot(50, 27, 6.5, 'yellow')],
    },
    // three candles that were lit one after the other: how much is burnt
    lights: {
      make: (R) => { const at = R.shuffle([0, R.int(1, 2), R.int(2, 3)]), rate = R.shuffle([8, 9, 10]); return range(6, (k) => at.map((q, i) => Math.min(48, Math.max(0, k - q) * rate[i] + (k >= q ? 3 : 0)))); }, next: grows,
      draw: (st) => [box(10, 84, 80, 7, 'blue', 3), st.map((b, i) => { const x = 25 + i * 25, y = 26 + b; return [box(x - 6, y, 12, 84 - y, 'red', 2), ln(`M${x} ${y}v-3`, 'ink', 2), b ? drop(x, y - 11, 16, 'yellow') : null]; })],
    },
    // an animal walks through the snow, later two of them
    tracks: {
      make: (R, level) => {
        const walk = (n, x, y) => { const l = [[x, y]]; while (l.length < n) { const [a, b] = l[l.length - 1], [c, d] = R.pick([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]).map((v, i) => v + [a, b][i]); if (c < 0 || c > 5 || d < 0 || d > 5 || l.some(([u, v]) => u === c && v === d)) { l.length = 1; continue; } l.push([c, d]); } return l; };
        const two = level > 8, a = walk(two ? 7 : 8, R.int(0, 5), R.int(0, 5)), b = two ? walk(7, R.int(0, 5), R.int(0, 5)) : []; if (b.some(([x, y]) => a.some(([u, v]) => u === x && v === y))) return null;
        const l = [[2, two ? 1 : 0]]; while (l.length < 6) { const [m, n] = l[l.length - 1], q = R.pick(two ? [[1, 0], [0, 1], [1, 1], [0, 2]] : [[1, 0], [1, 0], [2, 0]]); l.push([Math.min(a.length, m + q[0]), Math.min(b.length, n + q[1])]); }
        return l.map(([m, n]) => [a.slice(0, m), b.slice(0, n)]);
      },
      next: (s1, s2) => s1.every((w, i) => w.length <= s2[i].length && w.every((q, k) => String(q) === String(s2[i][k]))) && s1.some((w, i) => w.length < s2[i].length),
      draw: (st) => [sky(), st.map((w, i) => w.map(([x, y], k) => { const at = (q) => 14 + q * 14.4, [u, v] = w[k + 1] || w[k - 1] || [x, y + 1], q = w[k + 1] ? 1 : -1, turn = (Math.atan2((v - y) * q, (u - x) * q) * 180) / Math.PI + 90; return g(at(x), at(y), 1, turn, i ? ln('M0 5V-5M0 4L-4 -4M0 4L4 -4', 'plum', 2.2) : [oval(-3, 0, 2.2, 4.6, 'white'), oval(3, 0, 2.2, 4.6, 'white')]); }))],
    },
    // noughts and crosses: with every picture one sign more
    marks: {
      make: (R) => { const l = R.shuffle(range(9)), a = R.int(1, 3); return range(6, (k) => l.slice(0, a + k)); }, next: adds,
      draw: (st) => [ln('M35 10V90M65 10V90M10 35H90M10 65H90', 'line', 4), st.map((c, i) => { const x = 20 + (c % 3) * 30, y = 20 + Math.floor(c / 3) * 30; return i % 2 ? PW.rect(x - 9, y - 9, 18, 18, 9, 'none', { stroke: 'blue', width: 5 }) : ln(`M${x - 8} ${y - 8}l16 16M${x + 8} ${y - 8}l-16 16`, 'red', 5); })],
    },
    glue: {
      make(R, level) {
        const list = []; let tries = 0;
        while (list.length < 7 && tries++ < 400) {
          // papers of one colour never touch, else nobody could tell them apart
          const q = [...R.pick(EVERYPIECE), R.pick(Object.keys(PW.COLORS))], now = seen(list), under = SPOTS.map(([a, b], i) => (hit(q, a, b) ? now[i] : null)).filter((c) => c !== null);
          if (SPOTS.some(([a, b], i) => now[i] === q[4] && hit([q[0], q[1], q[2], q[3] + 8], a, b)) || list.some((o) => o[4] === q[4] && o[0] === q[0] && o[3] === q[3]) || (list.length > 1 && !under.some(Boolean))) continue; list.push(q);
        }
        if (list.length < 7) return null; const states = range(6, (k) => list.slice(0, k + 2));
        // how many pieces can still be seen: on the last level some have vanished completely
        const count = (l) => l.filter((q, i) => SPOTS.filter(([a, b]) => hit(q, a, b) && !l.slice(i + 1).some((o) => hit(o, a, b))).length > 5).length, gone = states.slice(1).filter((l, i) => count(l) <= count(states[i])).length;
        return level > 9 ? (gone >= 2 ? states : null) : gone === 0 ? states : null;
      },
      next: glued, draw: (st) => [box(6, 6, 88, 88, 'paper', 4), st.map((q) => cut(outline(q), q[4], { sx: 1.2, sy: 2 }))],
    },
  };
  /* n pictures; first: the first one is in its place already; tales up to this level, or: own = the pictures nobody knows */
  const TSTEPS = [
    null, { n: 3, first: true, tale: 1 }, { n: 3, tale: 2 }, { n: 4, first: true, tale: 3 }, { n: 4, tale: 4 }, { n: 5, first: true, tale: 5 }, { n: 5, tale: 6 }, { n: 6, tale: 6 },
    { n: 6, own: 'canvas cookies petals lights tracks' }, { n: 6, own: 'tracks marks glue glue' }, { n: 6, own: 'glue' },
  ];
  /** all orders in which each picture can come after the one before */
  function orders(states, next, first) {
    const n = states.length, can = states.map((a) => states.map((b) => a !== b && next(a, b))); let found = 0;
    const go = (at, used) => { if (used === (1 << n) - 1) { found++; return; } for (let i = 0; i < n; i++) if (!(used & (1 << i)) && (at < 0 || can[at][i])) go(i, used | (1 << i)); };
    if (first) go(0, 1); else go(-1, 0); return found;
  }
  /** three pictures of a tale that nobody knows, the first one is in its place: an example for the hand */
  const few = (tale, which, R) => { const all = PW.until(() => UNSEEN[tale].make(R, 9)); return { tale, states: which.map((i) => all[i]), n: 3, first: true, tray: R.shuffle([1, 2]) }; };
  PW.kind({
    id: 'story', area: 'words', chapter: PW.since(8, 9), from: 4, name: 'What happens first?', line: 'story', test: 'Picture Arrangement', trains: 'understanding cause and effect, putting things in order', tales: TALES, unseen: UNSEEN,
    icon: () => [0, 2, 5].map((k, i) => g(18 + i * 32, 50, 0.3, 0, g(-50, -50 + (i - 1) * 46, 1, 0, FIELD(0, 0, 100, 100), TALES.candle[2](k)))),
    demo: (R, chapter) => (chapter < 8 ? PW.kinds.story.make(1, R) : chapter < 9 ? few('canvas', [0, 2, 4], R) : few('glue', [0, 1, 2], R)),
    make: (level, R) => PW.until(() => {
      const L = TSTEPS[level]; let p;
      if (L.own) { const tale = R.pick(L.own.split(' ')), states = UNSEEN[tale].make(R, level); if (!states) return null; p = { tale, states }; } else {
        const tale = R.pick(Object.keys(TALES).filter((t) => TALES[t][0] <= L.tale)), stages = R.sample(range(6), L.n).sort((a, b) => a - b);
        // three pictures of a tale lie far apart, so the steps between them are clear
        if (L.n === 3 && stages.some((s1, i) => i && s1 - stages[i - 1] < 2)) return null; p = { tale, stages };
      }
      const from = L.first ? 1 : 0, tray = R.shuffle(range(L.n - from, (i) => i + from)); if (tray.length > 2 && tray.every((v, i) => v === i + from)) return null;
      Object.assign(p, { n: L.n, first: !!L.first, tray }); return PW.kinds.story.check(p) ? null : p;
    }),
    /** known tales: the pictures that show the direction must be there. The others are laid in every possible order */
    check(p) {
      if (p.stages) return p.stages.some((v, i) => i && v <= p.stages[i - 1]) ? 'the stages are mixed up' : TALES[p.tale][1].split(' ').filter(Boolean).some((q) => !q.split('|').some((v) => p.stages.includes(+v))) ? 'the direction is not clear' : '';
      const o = UNSEEN[p.tale]; if (p.states.some((q, i) => i && !o.next(p.states[i - 1], q))) return 'the order is not possible';
      const n = orders(p.states, o.next, p.first); return n === 1 ? '' : `${n} orders are possible`;
    },
    view(p, ui) {
      const n = p.n, up = !ui.wide, W = up ? 252 : Math.max(n * 122 - 6, 470), H = up ? n * 118 : 252, svg = ui.stage(W, H), art = (i) => (p.stages ? TALES[p.tale][2](p.stages[i]) : UNSEEN[p.tale].draw(p.states[i])); let busy = false, over = false;
      const spot = (i, m = n, row = 0) => (up ? [row ? W / 2 + 66 : W / 2 - 66, H / 2 + (i - (m - 1) / 2) * 118] : [W / 2 + (i - (m - 1) / 2) * 122, row ? 198 : 54]);
      const slots = range(n, (i) => { const [x, y] = spot(i), el = g(x, y, 1, 0, HOLE(-52, -52, 104, 104), PW.text(i + 1, 0, 0, 46, 'line')); return { x, y, r: 70, scale: 1, el }; });
      const arrows = range(n - 1, (i) => { const [x, y] = spot(i + 0.5); return g(x, y, 1, up ? 90 : 0, PW.line('M-3.5 -8L3.5 0L-3.5 8', 'grey', 4)); });
      const list = range(n, (i) => { const body = g(0, 0, 1, 0, g(-50, -50, 1, 0, FIELD(0, 0, 100, 100), art(i))), at = p.tray.indexOf(i), [x, y] = at < 0 ? spot(i) : spot(at, p.tray.length, 1); return { pos: i, body, el: g(0, 0, 1, 0, body), x, y }; });
      svg.append(...arrows, ...slots.map((q) => q.el));
      const P = ui.pieces({ list, slots, lift: 1.04, put: () => judge() }), right = (i) => P.at(i) === list[i];
      const settle = (q) => { P.fix(q); slots[q.slot].el.setAttribute('opacity', 0); };
      if (p.first) { list[0].slot = 0; settle(list[0]); }
      const K = ui.anew(); K.tell = () => list.map((q) => [q.slot, q.fixed]); K.busy = () => over || list.some((q) => q.ghost);
      if (K.was) K.was.forEach(([slot, fixed], i) => { const q = list[i]; if (slot === null || q.fixed) return; q.slot = slot; P.place(q, { x: slots[slot].x, y: slots[slot].y, scale: 1 }); if (fixed) settle(q); });
      /** nothing is said before every place is full; then the right ones stay and the others come back */
      async function judge() {
        if (busy || over || !range(n).every((i) => P.at(i))) return; busy = true; ui.lock(true); await ui.wait(280); const wrong = list.filter((q) => q.slot !== q.pos);
        for (const q of list) if (!wrong.includes(q) && !q.fixed) { settle(q); if (wrong.length) ui.flash(q.body, 'yes'); }
        if (!wrong.length) {
          over = true;
          for (let i = 0; i < n; i++) { ui.flash(list[i].body, 'yes'); ui.snd('step', i); if (i) arrows[i - 1].firstChild.setAttribute('stroke', PW.COLORS.yellow); await ui.wait(300); }
          ui.lock(false); ui.done(1100); return;
        }
        ui.wrong(wrong[0].body); wrong.slice(1).forEach((q) => ui.flash(q.body, 'oops')); await ui.wait(640); await Promise.all(wrong.map((q) => P.home(q, 520))); busy = false; ui.lock(false);
      }
      /** the place that has to be put right first: one with a wrong picture before one that is empty */
      const todo = () => { const l = range(n).filter((i) => !right(i)); return l.find((i) => P.at(i)) ?? l[0]; };
      return {
        next() { if (over) return null; const i = todo(); return busy || i === undefined ? { wait: true } : { drag: list[i].el, to: { x: slots[i].x, y: slots[i].y } }; },
        clue(k) {
          const open = range(n).filter((i) => !right(i) || !list[i].fixed); if (busy || over || !open.length) return false;
          if (k === 1) { const i = open[0]; ui.ring(list[i].el, { pad: 3 }); ui.ring(slots[i].el, { pad: 1 }); return true; }
          // the end of the tale is put into its place and stays there
          const i = open[open.length - 1]; busy = true; ui.lock(true);
          (async () => { const there = P.at(i); if (there && there !== list[i]) await P.home(there, 300); if (list[i].slot !== i) await P.put(list[i], i); settle(list[i]); ui.flash(list[i].body, 'yes'); busy = false; ui.lock(false); judge(); })(); return true;
        },
      };
    },
  });

  /* ================================================================== what is missing? */
  /*
   * Things that everybody knows, and their parts. The picture of a thing is a list of drawn pieces; a part is made of some
   * of these pieces, where needed only of what lies inside of a line (the left one of two wheels). The pieces may have different
   * lines (a|b), and what is taken out of the picture may be more than what the card shows (card/picture).
   *   picture: [world, parts that it could have too but does not show (they never lie beside it as wrong cards),
   *     'part, how hard it is to see that it is gone (1 the other one of a pair is still there .. 4 a detail, 0 never asked, only a wrong card), pieces, x0,y0,x1,y1, turns, line', ...]
   * A star: the same part of another thing is wrong for sure, because the other one of the pair is still there or everybody
   * knows how it looks (the ear of a rabbit). Turns: how the part can be turned or mirrored so that it looks clearly different and
   * cannot be right either (0-3 quarter turns, 4-7 the same after a look into the mirror); a tail may hang in every
   * direction, so it has none.
   */
  const GAPS = {
    'rabbit-face': ['beast', 'tail limb feet', 'ear* 1 0,1 8.4,1.9,14.1,11.6 1 M0 0H14.5V9L13.7 10.2A12 10 0 0 0 7 13.4L0 14Z/M0 0H14.5V9L13.7 10.2A12 10 0 0 0 7 13.4L0 14Z|M0 0H16V16H0Z'],
    'cat-face': ['beast', 'tail limb feet', 'ear* 1 0,1 20.9,4.9,28.1,14 13 M21 0H33V13.9H28L21 9.95Z|M18 0H33V16H18Z/M18 0H33V14H28A4 4 0 0 0 24 10H18Z|M18 0H33V16H18Z', 'whiskers 3 3 1.9,19.9,30.1,27.1 -'],
    'dog-face': ['beast', 'tail limb feet whiskers', 'ear* 1 3 19.9,4,29.9,17 1357 M16 0H33V33H16Z'],
    'mouse-face': ['beast', 'tail limb feet mouth', 'ear* 1 0,2 1.9,5.9,15.1,19.7 246 M0 0H15.6V12A9 9 0 0 0 7.1 19.7L0 21Z'],
    'pig-face': ['beast', 'tail limb feet mouth whiskers', 'ear* 1 1 22.9,4.9,30.1,16.1 13 M16 0H33V18H16Z', 'nose* 2 1,2 10.9,18.9,21.1,25.1 1 M10 18H22V26H10Z'],
    'cow-face': ['beast', 'tail limb feet mouth whiskers', 'horn* 2 0 15.9,1.9,22.1,9.9 123457 M16 0H33V33H16Z'],
    'teddy-bear': ['toy', 'tail mouth whiskers', 'limb* 1 0 2,14.1,14.1,24.4 - M0 13H14V26H0Z', 'ear* 1 0,5 17.9,1.9,23.1,7.2 - M16 0H33V8.5H16Z'],
    elephant: ['beast', 'tail mouth horn', 'trunk 1 1 1.9,16.9,7.1,26.1 - M-1 17H5V22.5L7.6 23V26.8H-1Z/M-1 17H2Q2.1 18.8 3.7 19.2L3.6 20.2 4.6 20.7 5.2 20.6V22L7.6 23V26.8H-1Z'],
    mouse: ['beast', 'whiskers mouth', 'tail* 2 2 15.9,20,30.1,30.1 - M0 18H33V33H0Z'],
    cat: ['beast', 'whiskers mouth', 'tail* 2 1 20.5,2.9,30.1,15.3 - M19 0H33V15.2H27.6L26.5 13.3 24 9.6H19Z'],
    chipmunk: ['beast', 'whiskers mouth', 'tail 2 0 20.9,2.9,30.1,30.1 -'],
    hedgehog: ['beast', 'whiskers mouth tail bristles', 'spines 2 3,5 5.9,8.3,30.1,25.1 13'],
    goat: ['beast', 'whiskers mouth', 'horn 3 5 8,3.9,16.1,8.9 - M6 0H33V10H6Z'],
    giraffe: ['beast', 'mouth', 'dots 3 4 2.9,5.9,29.5,26.1 -'],
    unicorn: ['beast', 'tail limb feet whiskers point cone', 'horn* 2 0,1,2,3 3.7,2.1,13.6,11.8 26'],
    butterfly: ['beast', 'limb feet eye mouth nose horn ear', 'wing* 1 0,1,2 16.4,1.9,30.1,30.1 1234567 M16.5 0H33V33H16.5Z', 'antenna* 3 3 12.3,1.9,19.7,10.7 13'],
    honeybee: ['beast', 'antenna mouth nose', 'wing* 2 3 10.1,2.9,23.1,12.1 -'],
    'lady-beetle': ['beast', 'wing eye mouth nose', 'dots 3 2 4.9,10.9,27.1,27.8 -'],
    snail: ['beast', 'mouth nose horn ear', 'shell* 1 2,4 6.6,4.9,30.1,29.1 -', 'antenna* 3 0,1 2.4,1.9,9.6,9 13'],
    turtle: ['beast', 'mouth nose cap canopy', 'shell* 1 1,3 4.9,12.9,28.1,27.1 123', 'head 2 0,2 1.9,19.9,8.1,27.1 - M0 17H8V27H0Z'],
    crab: ['beast', 'mouth nose antenna', 'claw 1 0,2 17.9,4.9,26.1,17 23567 M17.5 0H27.2V13.4L25 16.9H22V12.6H17.5Z|M17.5 0H28V12.2H17.5Z'],
    fish: ['beast', 'whiskers wing', 'fin 1 0 24.7,10.6,30,28.1 - M24.8 8H33V30H24.8Z'],
    rooster: ['beast', 'wing', 'tail* 2 3 17.9,4.9,30.1,17.1 -', 'comb 3 5 4.9,1.9,13.8,8.1 1267'],
    peacock: ['beast', 'comb', 'tail* 2 0,1,2,3 1.9,3.9,30.1,25.2 123'],
    duck: ['beast', 'limb feet wing', 'beak* 2 1 1.9,3.6,7.1,10.1 24'],
    penguin: ['beast', 'tail feet', 'beak* 2 2 12.9,9.9,19.1,13.2 13 M0 0H33V15H0Z'],
    flamingo: ['beast', 'tail feet', 'limb* 3 0 13.9,18.1,17.1,30.1 13'],
    owl: ['beast', 'wing tail limb', 'eye 2 3,4,5 17.9,4.9,26.1,13.1 - M16 0H33V33H16Z'],
    girl: ['beast', 'limb feet', 'hair 1 0 21.9,21.9,30.2,30.1 - M16 22H33V33H16Z', 'mouth 3 3 12.4,22.5,19.6,25.1 13', 'nose* 3 4 14.1,19.9,17.9,22.1 -'],
    'snowman-without-snow': ['toy', 'feet mouth ear hair antenna stick point horn dots', 'limb* 1 1 21.2,13,27.6,19.7 2347 M16 0H33V33H16Z', 'nose* 2 7 14.7,10.6,20.2,12.5 -'],
    robot: ['toy', 'limb feet ear nose hair horn tail stick', 'antenna* 1 0 26.8,1.9,30.2,23.1 123567 M16 0H33V33H28V9H16Z/M16 0H33V33H16Z', 'eye 3 4 8.9,11.9,23.1,17.1 -'],

    automobile: ['ride', 'antenna ladder lens', 'wheel* 1 4,5 4.9,21.9,12.1,29.1 - M0 0H16V33H0Z'],
    bus: ['ride', 'antenna ladder lens', 'wheel* 1 3,6 4.9,22.9,12.2,30.1 - M0 20H16V33H0Z'],
    'delivery-truck': ['ride', 'antenna ladder lens', 'wheel* 1 3,4 19.9,22.9,27.1,30.1 - M16 0H33V33H16Z'],
    tractor: ['ride', 'antenna ladder lens chimney', 'wheel* 1 3,4 18.9,18.9,30.1,30.1 - M16 0H33V33H16Z'],
    bicycle: ['ride', 'bell clapper handle hook tap lens', 'wheel* 1 0,1,7 1.9,18.9,13.1,30.1 - M0 18H14.4V33H0Z', 'saddle 2 2,5 17.9,11.9,22.1,15.6 13 M17 8H33V15.5H17Z', 'bars 3 2,6 8.9,8.9,15.1,15.6 1237 M0 8H16V15.5H0Z'],
    'kick-scooter': ['ride', 'bell clapper lens', 'wheel* 1 0 1.9,21.9,10.1,30.1 - M0 20H14V33H0Z'],
    'roller-skate': ['toy', 'lens', 'wheel* 1 2,3 4.9,22.9,12.1,30.1 - M0 0H16V33H0Z'],
    locomotive: ['ride', 'bell clapper', 'chimney 2 2,3,6 6.9,2.9,17.2,13.9 13 M0 0H18.5V13.8H0Z/M0 0H18.5V14H0Z'],
    helicopter: ['ride', 'wheel leg stick limb', 'rotor 1 0,2 2.9,4.9,23.1,10.1 1 M0 0H33V10H0Z', 'feet 3 0,3 1.9,22.9,24.1,30.1 123 M0 22H33V33H0Z'],
    airplane: ['ride', 'wheel rotor', 'wing* 1 0,3 20.9,11.2,29.2,25.8 12456 M19 10H33V28H19Z'],
    sailboat: ['ride', 'roof', 'sail 2 0 7.9,2.9,22.1,18.6 123'],

    house: ['home', 'chimney antenna ladder sail lid canopy', 'roof 1 5 1.9,1.9,30.1,17.1 123', 'door 2 1,2,3 6.9,14.9,17.1,28.1 1'],
    castle: ['home', 'chimney antenna ladder sail canopy', 'roof* 1 0,4 18.9,6.9,29.1,20.1 123 M19 9H33V20.5H19Z|M20 0H33V9.7H20Z', 'door 3 3 12.9,23.9,19.1,30.1 - M0 20H33V33H0Z'],
    chair: ['home', 'stick limb feet strap', 'leg* 1 0 20.7,20.4,25.4,30 1357 M20 20H33V33H20Z'],
    umbrella: ['home', 'stick tap handle limb leg', 'hook 1 2 9.9,21.8,17.1,30.1 12357', 'canopy 0 1 1.9,2.9,30.1,17.1 -'],
    glasses: ['home', '', 'lens* 1 0,1,2 16.8,9.9,30.1,21.1 1 M16.95 0H33V33H16.95Z'],
    'alarm-clock': ['home', 'handle', 'hands 1 4,5 14.9,10.9,20.1,20.1 -', 'bell 2 3 19.9,1.9,29.1,10.1 26 M16 0H33V33H16Z'],
    'mantelpiece-clock': ['home', 'handle bell', 'hands 2 2 15.4,8.9,21.1,13.6 -'],
    watch: ['home', '', 'strap 2 0 8.9,24.6,23.1,30.1 123 M0 20H33V33H0Z'],
    teapot: ['home', 'hook shackle tap', 'spout 1 0 1.9,10.9,8.7,26.1 1234567 M0 8H6V14.2L7 15.4C5.4 18 5.6 22 8.6 26H0Z/M0 8H9V27H0Z', 'handle 2 0 24.1,12.9,30.1,23 123457 M24 8H33V27H23.6C25.4 22 25.6 17 24 13Z/M22 8H33V27H22Z'],
    basket: ['home', 'shackle hook tap strap', 'handle 2 2 8.9,1.9,23.1,15.1 123'],
    handbag: ['home', 'shackle hook tap strap', 'handle 2 1 5.8,1.9,26.1,16.9 123 M0 0H33V18H0Z'],
    trophy: ['toy', '', 'handle* 1 0 22.6,4.9,27.3,12.4 123457 M22.7 0H33V16H22.7Z/M20 0H33V16H20Z'],
    'billed-cap': ['home', 'strap', 'peak 2 2,4 1.6,16.9,24.1,25.1 1357'],
    't-shirt': ['home', '', 'sleeve* 1 0 24,9.1,30.1,18.4 34 M24.1 0H33V19H24.1Z/M24 0H33V33H24Z'],
    jeans: ['home', 'strap', 'sleeve* 1 0,1 17.2,12.9,26.3,30.2 1 M16 13H33V33H16Z'],
    'hiking-boot': ['home', 'strap', 'sole 3 1 1.9,25.8,30.1,30.1 1 M0 22H33V33H0Z'],
    telephone: ['home', 'antenna', 'receiver 2 0,1 1.9,6.9,30.1,16.1 123'],
    television: ['home', 'leg stick limb', 'antenna 3 0 10.1,2.1,19.9,7.1 13 M0 0H33V8H0Z', 'feet 3 0 6.3,22.9,25.7,30.2 13 M0 22H33V33H0Z'],
    laptop: ['home', '', 'lid 2 1,2 3.9,1.9,28.1,20.1 1', 'keys 3 3 3.9,20.9,28.1,25.1 1'],
    bathtub: ['home', 'hook handle', 'tap 3 0,1 15.4,1.6,25.9,15.6 123567 M0 0H33V18H0Z'],
    'baby-bottle': ['home', '', 'teat 2 0 1.9,1.9,11.7,11.7 246'],
    'light-bulb': ['home', '', 'socket 3 0,3 11.7,22.1,19.7,30.1 -'],
    locked: ['home', 'handle hook', 'shackle 2 0 9.9,1.9,22.1,11.1 123 M0 0H33V11H0Z/M0 0H33V33H0Z'],
    'x-key': ['home', '', 'bit 2 2 20.4,17.7,28.9,24.1 1'],
    ring: ['home', '', 'stone 1 0,1 10.5,1.9,20.7,10.3 -'],
    bell: ['toy', 'handle stick hook cherry', 'clapper 3 0 12.4,27.4,19.6,30.1 13'],
    'balance-scale': ['tool', '', 'pan 1 2 17.9,19.9,30.1,25.1 123 M17 18H33V25.5H17Z'],

    hammer: ['tool', 'leg neck limb grip', 'stick 2 0 9.8,9.8,30.1,30.2 -', 'head 0 1,2 2,2.9,16.6,18.9 -'],
    'carpentry-saw': ['tool', 'handle hook stick', 'grip 2 1 18.1,16.2,29.6,30.2 -', 'blade 0 0 3.1,1.8,23.9,25.9 -'],
    scissors: ['tool', '', 'grip* 1 2 15.9,2.9,30.1,17.1 - M16 0H33V33H16Z', 'blade* 1 0 4.6,13.8,19.2,29.8 -'],
    paintbrush: ['tool', '', 'bristles 0 0 3,19.5,13,28.4 -', 'stick 0 2 11.3,3.2,29.6,21.4 -'],
    broom: ['tool', 'leg neck limb grip', 'bristles 0 0,3 6,19.9,19.7,29.7 -', 'stick 2 1,2 15.9,2,29,21.8 -'],
    toothbrush: ['home', '', 'bristles 0 0,1 6.3,1.9,17.3,12.8 -'],
    pencil: ['tool', 'roof cone horn bristles', 'point 2 1,2 0.9,21.8,9.5,30.3 246'],
    ladder: ['tool', 'leg', 'stick 2 1 6.4,17.9,21,21.1 - M0 17H33V22.5H0Z'],
    'magnifying-glass-tilted-left': ['tool', 'leg limb neck grip', 'stick 2 2 19,19,29.9,30 - M33 17H23.4A11.15 11.15 0 0 1 17 23.4V33H33Z/M33 16.5H23.43A11 11 0 0 1 16.5 23.43V33H33Z'],
    camera: ['tool', 'strap handle', 'lens* 2 3,4,5,6 8.9,14.9,23.1,29.1 -'],
    telescope: ['tool', 'leg stick limb', 'feet 3 0 4.9,10.9,26.4,30.1 123'],
    compass: ['tool', 'strap handle', 'hands 4 4,5 9.9,10.9,21.1,22.1 -'],

    'playground-slide': ['toy', 'stick feet leg', 'ladder 2 0 2.6,12.9,11.1,29.1 13'],
    kite: ['toy', '', 'tail 2 0,2,3,4 16.9,10.9,30.1,30.3 - M18 0H33V33H15V25.6H18Z'],
    guitar: ['toy', 'strap stick', 'neck 2 0,5,6 13.3,1.9,30.1,18.4 246'],
    drum: ['toy', 'strap limb leg handle', 'stick 1 5,6 17.1,1.9,30.1,15 - M16.5 0H33V33H16.5Z'],
    'musical-keyboard': ['toy', 'leg feet stick', 'stick 3 2 14.9,6.9,18.1,22.1 - M14 0H19V33H14Z'],
    'game-die': ['toy', '', 'dots 3 4,5 4.9,5.4,27.1,26.1 -'],

    'deciduous-tree': ['plant', 'leaves cherry fruit leg stalk', 'stick 1 0 13.9,22.1,18.1,30.2 -'],
    'palm-tree': ['plant', 'cherry stalk leg', 'leaves* 1 1,2 3.9,1.9,28.7,16.9 123', 'stick 1 0 13.5,8.7,19.2,30.1 -'],
    mushroom: ['plant', 'cone leg stalk', 'stick 1 0 10.7,18.4,21.1,28.1 -', 'cap 0 1,2 3.9,3.9,28.1,20.1 -'],
    carrot: ['plant', 'stalk', 'leaves 2 0 17.5,1.9,30.1,14.6 -'],
    pineapple: ['plant', 'stalk', 'leaves* 2 0 3.9,1.9,15.2,10.7 1256'],
    cherries: ['plant', '', 'cherry 1 1 16.9,16.9,30.2,30.1 - M16 0H33V33H16Z'],
    sunflower: ['plant', 'leaves stick limb', 'petals 2 1 4.9,2,27.1,23.9 -', 'stalk 1 0 8,19.6,24.5,30 13'],
    tulip: ['plant', 'leaves stick limb', 'stalk 1 0 7.7,20,24.2,30.4 13'],
    strawberry: ['plant', '', 'dots 3 2 8.6,13.1,23.4,25.6 -'],
    lollipop: ['plant', 'cone limb leg stalk', 'stick 1 0 14.6,15.1,30.1,30.1 -'],
    'soft-ice-cream': ['plant', 'cherry stick', 'cone 1 0,1,2 9.5,19.4,23.4,30.3 2'],
  };
  /** where a part is gone, something may have to be mended: [under the picture, over it] */
  const MENDS = {
    'castle door': ['<path fill="#b4acbc" d="M12 23h8v7h-8z"/>'],
    'duck beak': ['', '<path fill="#fff" d="M5.5 7.4H6l.3.6 1 2.4-.9.2-.9-1.6z"/><path fill="#44911b" d="M6.3 8l1 2.4-.4 1.2H9V8z"/>'],
    'ladder stick': ['', '<path fill="#fff" d="M14 17h7.1l-1.3 4.8H14z"/>'],
    'basket handle': ['', '<path fill="#fff" d="M8 10h4v1.95H8z"/>'],
  };
  /** parts of different things that look too much alike to lie beside each other */
  const ALIKE = [
    ['automobile wheel', 'delivery-truck wheel', 'tractor wheel', 'bus wheel', 'kick-scooter wheel', 'camera lens'], ['camera lens', 'bicycle wheel', 'roller-skate wheel', 'owl eye'], ['cherries cherry', 'roller-skate wheel', 'scissors grip'],
    ['penguin beak', 'bell clapper', 'balance-scale pan', 'alarm-clock bell'], ['house door', 'deciduous-tree stick', 'palm-tree stick'], ['girl hair', 'paintbrush bristles', 'broom bristles', 'sunflower petals', 'baby-bottle teat'], ['pencil point', 'mushroom stick'], ['butterfly antenna', 'television antenna'],
  ];
  const PART = {}, PARTS = [];
  for (const thing in GAPS) for (const l of GAPS[thing].slice(2)) {
    const [name, hard, of, box, turns, ...line] = l.split(' '), sort = name.replace('*', '');
    PARTS.push(PART[`${thing} ${sort}`] = { id: `${thing} ${sort}`, thing, sort, sure: name !== sort, hard: +hard, of: of.split(',').map(Number), box: box.split(',').map(Number), turns: [...turns].map(Number).filter((n) => n), line: (([a, b = a]) => [a, b].map((l) => l.split('|')))(line.join(' ').split('/')), world: GAPS[thing][0], maybe: GAPS[thing][1].split(' ') });
  }
  const alike = (a, b) => ALIKE.some((l) => l.includes(a.id) && l.includes(b.id));
  /** may the part q lie as a wrong card beside a picture without the part a? */
  const wrongFor = (a, q) => (q.thing === a.thing ? q !== a : q.sort === a.sort ? a.sure && !alike(a, q) : !a.maybe.includes(q.sort) && !alike(a, q));

  /** the drawn pieces of a picture, also those in groups */
  const drawn = (e) => [...e.children].flatMap((c) => (c.tagName === 'g' ? drawn(c) : [c]));
  let lines = 0;
  /** cuts a piece along a line and keeps the inner side (or the outer side) */
  function trim(e, line, outer) {
    const id = `cut-${++lines}`, h = s('g', { 'clip-path': `url(#${id})` }); e.replaceWith(h); h.append(e);
    h.before(s('clipPath', { id }, s('path', { d: (outer ? 'M-9-9H41V41H-9Z' : '') + line, 'clip-rule': 'evenodd' })));
  }
  /** one part alone, its middle at 0,0 */
  function alone(q, scale) {
    const e = pic(q.thing, 0, 0, 32), [a, b, c, d] = q.box, w = c - a, h = d - b;
    const line = q.line[0]; drawn(e).forEach((k, i) => { const n = q.of.indexOf(i); if (n < 0) k.remove(); else if (line[0]) trim(k, line[n] || line[0]); });
    for (const [n, v] of [['viewBox', `${a} ${b} ${w} ${h}`], ['x', (-w * scale) / 2], ['y', (-h * scale) / 2], ['width', w * scale], ['height', h * scale]]) e.setAttribute(n, v);
    return e;
  }
  /** the picture without the part */
  function without(q, size) {
    const e = pic(q.thing, 0, 0, size), line = q.line[1], [under, over] = MENDS[q.id] || [];
    drawn(e).forEach((k, i) => { const n = q.of.indexOf(i); if (n >= 0) { if (line[0]) trim(k, line[n] || line[0], true); else k.remove(); } });
    if (under) e.insertAdjacentHTML('afterbegin', under); if (over) e.insertAdjacentHTML('beforeend', over);
    return e;
  }
  /** turned by n quarters, 4-7: first mirrored */
  const facing = (n, ...kids) => s('g', { transform: `rotate(${(n % 4) * 90})${n > 3 ? ' scale(-1 1)' : ''}` }, kids);
  /* wrong cards: parts of far = quite different things, near = things of the same sort (or another part of this thing, which is still there), kin = the same part of another thing, self = the right part, but turned */
  const GSTEPS = [
    null, { hard: [1, 1], far: 2 }, { hard: [1, 2], far: 3 }, { hard: [1, 2], far: 1, near: 2 }, { hard: [2, 3], near: 3 }, { hard: [1, 4], kin: 1, near: 3 },
    { hard: [1, 4], kin: 2, near: 2 }, { hard: [1, 4], self: 1, kin: 1, near: 2 }, { hard: [1, 4], self: 2, kin: 1, near: 2 }, { hard: [1, 4], self: 3, near: 1, whole: 1 }, { hard: [1, 4], self: 4, near: 1, whole: 1 },
  ];
  const lacking = (L, R) => PW.until(() => {
    const a = R.pick(PARTS.filter((q) => q.hard >= L.hard[0] && q.hard <= L.hard[1] && q.turns.length >= (L.self || 0))), cards = [[a.id, 0]], sorts = [a.sort];
    const fits = PARTS.filter((q) => wrongFor(a, q)), take = (list, n) => { for (const q of R.shuffle(list)) { if (!n) break; if (sorts.includes(q.sort) && q.sort !== a.sort || cards.some(([id]) => id === q.id || alike(PART[id], q))) continue; cards.push([q.id, 0]); sorts.push(q.sort); n--; } return !n; };
    for (const t of R.sample(a.turns, L.self || 0)) cards.push([a.id, t]);
    if (!take(fits.filter((q) => q.sort === a.sort), L.kin || 0)) return null;
    const rest = fits.filter((q) => q.sort !== a.sort);
    if (!take(rest.filter((q) => q.world === a.world), L.near || 0) || !take(rest.filter((q) => q.world !== a.world), L.far || 0)) return null;
    // on the highest levels the whole picture is turned, before that it may only look to the other side
    const mixed = R.shuffle(cards), p = { part: a.id, look: L.whole ? R.pick([1, 2, 3, 5, 6, 7]) : R.pick([0, 4]), cards: mixed, answer: mixed.indexOf(cards[0]) }; return PW.kinds.missing.check(p) ? null : p;
  });
  PW.kind({
    id: 'missing', area: 'words', chapter: PW.since(7, 9), from: 4, name: 'What is missing?', line: 'missing', test: 'Picture Completion', trains: 'looking closely, knowing how things are made',
    icon: () => [PW.cut('M10 62Q10 46 26 45L36 26H66L78 45Q92 47 92 62V70H10Z', 'red'), PW.cut('M40 32H50V45H33ZM55 32H63L71 45H55Z', 'white', { flat: true }), PW.shape('circle', 'ink', 30, 72, 26), PW.shape('circle', 'white', 30, 72, 10, 0, { flat: true }), s('circle', { cx: 73, cy: 72, r: 11, fill: '#fff', stroke: PW.color('grey'), 'stroke-width': 3.5, 'stroke-dasharray': '6 5' })],
    make: (level, R) => lacking(GSTEPS[level], R),
    demo: (R, chapter) => lacking(chapter < 7 ? GSTEPS[1] : { hard: [1, 2], self: 2, whole: chapter > 8 }, R),
    check(p) {
      const a = PART[p.part]; if (!a) return 'nobody knows this part';
      if (new Set(p.cards.map(String)).size < p.cards.length) return 'two cards are the same';
      const good = p.cards.filter(([id, turn]) => { const q = PART[id]; return !q || (q === a ? !turn || !a.turns.includes(turn) : turn || !wrongFor(a, q)); });
      if (p.cards.some(([x], i) => p.cards.some(([y], j) => i < j && x !== y && alike(PART[x], PART[y])))) return 'two cards look alike';
      return good.length !== 1 ? `${good.length} cards fit` : good[0] !== p.cards[p.answer] ? 'the wrong card is called right' : '';
    },
    view(p, ui) {
      const a = PART[p.part], K = 9, big = (q) => Math.max(q.box[2] - q.box[0], q.box[3] - q.box[1]), zoom = (q) => Math.min(80 / big(q), 2.2 * K);
      let [x, y] = [(a.box[0] + a.box[2]) / 2 - 16, (a.box[1] + a.box[3]) / 2 - 16]; if (p.look > 3) x = -x; for (let i = 0; i < p.look % 4; i++) [x, y] = [-y, x]; x = 160 + x * K; y = 160 + y * K;
      const body = g(0, 0, 1, 0, facing(p.look, without(a, 32 * K))), [l, t, r, b] = a.box.map((v) => (v - 16) * K);
      return ui.choice({
        ask: { w: 320, h: 320, draw: () => [FIELD(0, 0, 320), g(160, 160, 1, 0, body)] }, card: { w: 100, h: 100 }, ratio: 0.9, most: 150,
        cards: p.cards.map(([id, turn]) => () => g(50, 50, 1, 0, facing(p.look, facing(turn, alone(PART[id], zoom(PART[id])))))), answer: p.answer, gap: { x, y, scale: K / zoom(a) },
        async after(ask, card) { body.firstChild.replaceWith(facing(p.look, pic(a.thing, 0, 0, 32 * K))); card.style.opacity = 0; ui.flash(body, 'yes'); await ui.wait(420); },
        /** the wrong part shows itself in the place for a moment: everybody sees that it does not belong there */
        async miss(i, ask) {
          const [id, turn] = p.cards[i], q = PART[id], e = g(x, y, 1, 0, facing(p.look, facing(turn, alone(q, (K * big(a)) / big(q))))), fade = (from, to, ms) => ui.tween(ms, (k) => e.setAttribute('opacity', PW.lerp(from, to, k)));
          e.setAttribute('opacity', 0); ask.append(e); await fade(0, 1, 260); await ui.wait(760); await fade(1, 0, 320); e.remove();
        },
        clue() { if (!body.querySelector('.gone')) { const e = HOLE(l - 12, t - 12, r - l + 24, b - t + 24); e.classList.add('gone'); body.firstChild.append(e); } },
      });
    },
    gaps: { PARTS, PART, wrongFor, alone, without, facing },
  });

  PW.lines({ clues: 'What goes with it?', belong: 'Which one belongs to them?', pairs: 'Find what belongs together', story: 'What happens first?', missing: 'What is missing?' });
}(globalThis.PW = globalThis.PW || {}));

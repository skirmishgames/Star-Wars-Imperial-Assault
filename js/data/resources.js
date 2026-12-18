// Community resources listed on the Resources page, grouped by category. Add new entries here.
// used: true marks a source this toolkit is built from.
export const CATEGORIES = [
  ['rules', 'Rules'],
  ['cards', 'Cards'],
  ['maps', 'Maps'],
  ['data', 'Game data'],
  ['video', 'Videos'],
];

export const RESOURCES = [
  {
    id: 'ibsh-maps',
    title: "Ibsh's printable skirmish maps",
    by: 'Ibrahim Shaath (Ibsh)',
    cat: 'maps',
    text: 'The original high-resolution skirmish map images, at 300 pixels per inch, made for printing as playmats. Ibsh stopped adding maps in 2017; the Imperial Assault Skirmish Map Project took over and has the later maps.',
    links: [['Website', 'http://ibrahimshaath.co.uk/imperialassault/'], ['Forum thread (archive)', 'https://ffg-forum-archive.entropicdreams.com/topic/186906-pre-assembled-skirmish-maps']],
  },
  {
    id: 'skirmish-map-project',
    title: 'Imperial Assault Skirmish Map Project',
    by: 'Nick (nickv2002), from original maps by Ibsh, with scans and retouching by many community members',
    cat: 'maps',
    text: 'High-resolution scans of every skirmish map at 300 dpi, as JPG and PDF. Print single maps as playmats, or download printable groups by wave and tournament rotation. Includes the four-player maps and the raid maps.',
    links: [['GitHub', 'https://github.com/nickv2002/Imperial-Assault-Skirmish-Map-Project']],
  },
  {
    id: 'data-vault',
    title: 'Imperial Assault Data Vault',
    by: 'lvisintini',
    cat: 'data',
    text: 'Data and images for the whole game as JSON: deployment, command, upgrade, class, agenda and supply cards, heroes, missions, map tiles and layouts, miniatures and products. Comes with a browser to look through the records. MIT licence.',
    links: [['Data explorer', 'https://lvisintini.github.io/imperial-assault-data/'], ['GitHub', 'https://github.com/lvisintini/imperial-assault-data']],
  },
  {
    id: 'ia-command',
    title: 'IA Command (YouTube)',
    by: 'IA Command',
    cat: 'video',
    text: 'Gameplay and discussion videos, mostly about Imperial Assault skirmish. Also has unboxings, map reviews, interviews and strategy guides.',
    links: [['YouTube channel', 'https://www.youtube.com/@iacommand9185']],
  },
];

// Sources this toolkit is built from.
export const USED_HERE = [
  { cat: 'rules', used: true, title: 'The Consolidated Star Wars: Imperial Assault Rules', by: "Pasi 'a1bert' Ojala", text: 'All the rules merged into one document: the Rules Reference Guide, FAQ, expansion rulebooks and rulesheets, and known rulings, with clear notes where no official ruling exists. The rules reference on this site is built from it.',
    links: [['BoardGameGeek file', 'https://boardgamegeek.com/filepage/168240/the-consolidated-star-wars-imperial-assaulttm-rule'], ['a1bert on BoardGameGeek', 'https://boardgamegeek.com/profile/a1bert']] },
  { cat: 'cards', used: true, title: 'IA Continuity Project', by: 'IACP', text: 'Community-run continuation of Imperial Assault skirmish: new cards, rules and events. Card images on this site are theirs, hosted with permission.',
    links: [['Website', 'https://ia-continuityproject.com/about-the-project/']] },
  { cat: 'cards', used: true, title: 'Imperial Card Creator Suite', by: 'ToTaCe', text: 'Windows app for making custom cards. The card creator on this site uses its frames and layout.',
    links: [['BoardGameGeek thread', 'https://boardgamegeek.com/thread/3435842/imperial-card-creator-suite-v213']] },
  { cat: 'maps', used: true, title: 'IA Map Builder', by: 'Zack Gomez', text: 'Map data for every campaign mission, used for the mission maps on this site. MIT licence.',
    links: [['GitHub', 'https://github.com/zackgomez/iamapbuilder']] },
  { cat: 'maps', used: true, title: 'Skirmish Map Puzzle Guides', by: 'Trevor Payton (thereisnotry)', text: 'Tile-by-tile guides for building each skirmish map, redrawn for the map puzzle guides on this site.',
    links: [['Forum thread (archive)', 'https://ffg-forum-archive.entropicdreams.com/topic/187822-skirmish-map-puzzle-guides']] },
];

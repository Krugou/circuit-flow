export type Lang = 'en' | 'fi'

const en = {
  description: 'Rotate the tiles, route the current, light every target. A calm circuit puzzle on square and hex grids.',
  level: 'Level',
  lit: 'Lit',
  moves: 'Moves',
  time: 'Time',
  square: 'Square',
  hex: 'Hex',
  timer: 'Timer',
  sound: 'Sound',
  reset: 'Reset',
  newCircuit: 'New circuit',
  nextCircuit: 'Next circuit',
  shapeGroup: 'Tile shape',
  sizeGroup: 'Board size',
  optionsGroup: 'Options',
  smaller: 'Smaller board',
  larger: 'Larger board',
  movesHint: 'Show the move counter',
  timerHint: 'Off is chill mode: no clock',
  otherLang: 'Vaihda kieli suomeksi',
  board: 'Circuit board. Arrow keys move, Enter turns a tile, Shift+Enter turns it back.',
  source: 'power source',
  target: 'target',
  wire: 'wire',
  powered: 'powered',
  dead: 'no power',
  row: 'Row',
  column: 'column',
}

export type Key = keyof typeof en

const fi: Record<Key, string> = {
  description: 'Käännä laattoja, ohjaa virta ja sytytä kaikki kohteet. Rauhallinen piiripulma neliö- ja kuusikulmioruudukoilla.',
  level: 'Taso',
  lit: 'Valot',
  moves: 'Siirrot',
  time: 'Aika',
  square: 'Neliö',
  hex: 'Kuusio',
  timer: 'Kello',
  sound: 'Äänet',
  reset: 'Nollaa',
  newCircuit: 'Uusi piiri',
  nextCircuit: 'Seuraava piiri',
  shapeGroup: 'Laattojen muoto',
  sizeGroup: 'Laudan koko',
  optionsGroup: 'Asetukset',
  smaller: 'Pienempi lauta',
  larger: 'Suurempi lauta',
  movesHint: 'Näytä siirtolaskuri',
  timerHint: 'Ilman kelloa pelaat kiireettä',
  otherLang: 'Switch language to English',
  board: 'Piirilauta. Liiku nuolinäppäimillä, käännä laattaa Enterillä ja takaisin näppäimillä Vaihto+Enter.',
  source: 'virtalähde',
  target: 'kohde',
  wire: 'johdin',
  powered: 'virta päällä',
  dead: 'ei virtaa',
  row: 'Rivi',
  column: 'sarake',
}

const texts = { en, fi }
let lang: Lang = 'en'

export const detectLang = (): Lang =>
  navigator.language.toLowerCase().startsWith('fi') ? 'fi' : 'en'

export const t = (key: Key): string => texts[lang][key]

export function completeText(moves: number): string {
  return lang === 'fi'
    ? `Piiri valmis: ${moves} ${moves === 1 ? 'siirto' : 'siirtoa'}.`
    : `Circuit complete in ${moves} ${moves === 1 ? 'move' : 'moves'}.`
}

/** Switch language and translate the static page. */
export function setLang(next: Lang): void {
  lang = next
  document.documentElement.lang = lang
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('description'))
  for (const el of document.querySelectorAll<HTMLElement>('[data-t]')) {
    el.textContent = t(el.dataset.t as Key)
  }
  for (const el of document.querySelectorAll<HTMLElement>('[data-label]')) {
    el.setAttribute('aria-label', t(el.dataset.label as Key))
  }
  for (const el of document.querySelectorAll<HTMLElement>('[data-title]')) {
    el.title = t(el.dataset.title as Key)
  }
}

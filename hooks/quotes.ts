import type { Mood } from '../types'

// Kočičí hlášky podle nálady. Klidně přepiš / doplň.
export const CAT: Record<Mood, string[]> = {
  idle: ['Mňau.', 'Nudím se…', 'Podrbeš mě?', 'Kdy bude žrádlo?'],
  working: ['Píšu, píšu…', 'Mrk na ten diff.', 'Hlavně to nerozbij.'],
  sleep: ['zZz…'],
  context: ['Už toho mám v hlavě moc!', 'Dej /compact, nebo prasknu.'],
  conflict: ['Kdo to rozbil?!', 'CONFLICT! Já za to nemůžu.'],
  error: ['Pfff.', 'To se nepovedlo.'],
}

// "<jméno> by řekl: <hláška>"
export const PEOPLE: Record<string, string[]> = {
  David: [
    'Tropický rok - modify(2019 * 366 - 365 * 1,25) = 2019 * 366 - 365 * 1,25)',
    'Ne',
    'Dyť ty víš',
    'Hlavně, že ses nepochcal',
    'Akorát, že vůbec',
    'Tohle je výborný jako Lucka Výborná',
  ],
  Filip: [
    'Někdy mě překvapuje jakou píčovinu dokážeš vymyslet',
    'Na stage to fungovalo. Dokud to nikdo nepoužíval',
  ],
  Kuba: [
    'Milan z Kaznějova to chce takhle!',
    'Honza z Prahy to chce předělat',
    'Tohle je humpolácké řešení',
    'Musíme to vyhezčit',
    'btw. kdy bude toto nasazeno na prod?',
    'Edge case',
  ],
  Pavel: ['Jsi dospělej, dělej si co chceš', 'Co chceš od života víc'],
  Tomáš: ['Naše společná chyba'],
  Tydzej: ['Že jsem se dneska budil', 'Krásnej den na to viset někde na stromě'],
  Lukáš: ['Mícháš jablka s ovocem', 'ahoj :_D'],
  Brejchic: ['Musíme si to profackovat', 'Pinknul jsem na Tebe 3 další mrňky'],
  Pepa: ['Omluv se sám sobě!', 'Kámo já toho mám dost'],
}

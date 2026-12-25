import type { LessonDef } from './types'

const TONE_KEYS: Record<string, string> = {
  '\u0301': 's',
  '\u0300': 'f',
  '\u0309': 'r',
  '\u0303': 'x',
  '\u0323': 'j',
}

const CIRCUMFLEX = '\u0302'
const BREVE = '\u0306'
const HORN = '\u031b'

function syllableKeys(syllable: string): string {
  let letters = ''
  let tone = ''
  for (const ch of syllable.normalize('NFD')) {
    if (ch in TONE_KEYS) tone = TONE_KEYS[ch]
    else if (ch === CIRCUMFLEX) letters += letters.slice(-1)
    else if (ch === BREVE || ch === HORN) letters += 'w'
    else if (ch === 'đ') letters += 'dd'
    else letters += ch
  }
  return letters + tone
}

export function toTelexKeys(text: string): string {
  return text.normalize('NFC').toLowerCase().split(' ').map(syllableKeys).join(' ')
}

function telexLesson(
  lesson: Pick<LessonDef, 'id' | 'name' | 'chars' | 'telexRules'>,
  telexWords: string[],
): LessonDef {
  return { ...lesson, telexWords, drills: telexWords.map(toTelexKeys) }
}

export const TELEX_LESSONS: LessonDef[] = [
  telexLesson(
    {
      id: 'telex-letters',
      name: 'Telex 1',
      chars: 'aeoudw',
      telexRules: [
        { keys: 'aa', result: 'â' },
        { keys: 'aw', result: 'ă' },
        { keys: 'ee', result: 'ê' },
        { keys: 'oo', result: 'ô' },
        { keys: 'ow', result: 'ơ' },
        { keys: 'uw', result: 'ư' },
        { keys: 'dd', result: 'đ' },
      ],
    },
    [
      'sân',
      'sâu',
      'trăng',
      'ăn',
      'đêm',
      'tên',
      'ông',
      'xôi',
      'cơm',
      'thơ',
      'mưa',
      'thư',
      'đi',
      'đông',
    ],
  ),
  telexLesson(
    {
      id: 'telex-tones',
      name: 'Telex 2',
      chars: 'sfrxj',
      telexRules: [
        { keys: 'as', result: 'á' },
        { keys: 'af', result: 'à' },
        { keys: 'ar', result: 'ả' },
        { keys: 'ax', result: 'ã' },
        { keys: 'aj', result: 'ạ' },
      ],
    },
    [
      'cá',
      'bé',
      'lá',
      'bà',
      'gà',
      'mèo',
      'thỏ',
      'quả',
      'cỏ',
      'vẽ',
      'mũ',
      'ngõ',
      'mẹ',
      'chị',
      'vịt',
    ],
  ),
  telexLesson({ id: 'telex-words', name: 'Telex 3', chars: 'abcdefghijklmnopqrstuvwxyz' }, [
    'tiếng',
    'việt',
    'trường',
    'đường',
    'nước',
    'sữa',
    'chuối',
    'đỏ',
    'đèn',
    'bếp',
    'trống',
    'đẹp',
    'bưởi',
    'ngỗng',
  ]),
]

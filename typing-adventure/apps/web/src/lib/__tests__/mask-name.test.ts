import { describe, expect, it } from 'vitest'
import { maskName } from '../mask-name'

describe('AC-04 maskName', () => {
  const cases: [string, string | null, string][] = [
    ['two letters', 'An', 'A***'],
    ['three letters', 'Chi', 'C***'],
    ['three letters in NFC', 'Bảo'.normalize('NFC'), 'B***'],
    ['three letters in NFD', 'Bảo'.normalize('NFD'), 'B***'],
    ['an accented first letter in NFD', 'Ánh'.normalize('NFD'), 'Á***'.normalize('NFC')],
    ['one letter', 'A', '***'],
    ['one accented letter in NFD', 'Ý'.normalize('NFD'), '***'],
    ['one emoji', '🐼', '***'],
    ['a short name with spaces around it', '  An  ', 'A***'],
    ['an empty name', '', '***'],
    ['a blank name', '   ', '***'],
    ['null', null, '***'],
    ['four letters', 'Minh', 'Min***'],
    ['a long name', 'Minh Anh', 'Min***'],
  ]

  it.each(cases)('masks %s', (_label, name, expected) => {
    expect(maskName(name)).toBe(expected)
  })
})

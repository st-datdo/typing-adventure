import { describe, expect, it } from 'vitest'
import { METEOR_KEY_GROUPS } from '../MeteorGame'

describe('METEOR_KEY_GROUPS', () => {
  it('maps each key choice to the letters of its row', () => {
    expect(METEOR_KEY_GROUPS).toEqual([
      { label: 'gameMeteorKeysHome', chars: 'asdfghjkl' },
      { label: 'gameMeteorKeysTop', chars: 'qwertyuiop' },
      { label: 'gameMeteorKeysBottom', chars: 'zxcvbnm' },
      { label: 'gameMeteorKeysAll', chars: 'abcdefghijklmnopqrstuvwxyz' },
    ])
  })
})

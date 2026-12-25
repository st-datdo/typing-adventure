import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MinAccuracyField } from '../MinAccuracyField'

const render = (value: number) =>
  renderToStaticMarkup(<MinAccuracyField classroomId="c1" value={value} onSaved={() => {}} />)

describe('MinAccuracyField', () => {
  it.each([0, 85, 100])('AC-02 shows the saved value %i', (value) => {
    expect(render(value)).toMatch(new RegExp(`<input[^>]*value="${value}"`))
  })

  it('AC-02 labels the input and limits it to 0-100', () => {
    const html = render(85)
    const id = html.match(/<label[^>]*for="([^"]+)"[^>]*>Minimum accuracy/)?.[1]
    expect(id).toBeTruthy()
    const input = html.match(/<input[^>]*>/)![0]
    expect(input).toContain(`id="${id}"`)
    expect(input).toContain('type="number"')
    expect(input).toContain('min="0"')
    expect(input).toContain('max="100"')
  })

  it('AC-02 has nothing to save before the value changes', () => {
    expect(render(85)).toMatch(/<button[^>]*disabled=""[^>]*>Save<\/button>/)
  })
})

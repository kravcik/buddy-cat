import { expect, test } from 'claude-code/testing'

const CELL = {
  plugin: 'kravcik-buddy-cat',
  component: 'BesidePrompt',
  requestId: 'kravcik-buddy-cat',
  surface: 'terminal',
  props: { maxColumns: 40, floatRows: 20, floatColumns: 80, isWorking: false, view: {} },
} as const

test('kočka se vykreslí nad promptem', async $ => {
  const ui = await $.ui.mount(CELL)
  expect((await ui.find({ type: 'Text', text: /\/>      7/ }))?.text).toBe('           />      7')
  expect((await ui.find({ type: 'Text', text: /\|  _  _ \|/ })) !== undefined).toBe(true)
  await ui.unmount()
})

test('když se nevejde nad prompt, stojí celá vedle něj', async $ => {
  const ui = await $.ui.mount({ ...CELL, props: { ...CELL.props, floatRows: 6 } })
  expect((await ui.find({ type: 'Text', text: /\/>      7/ })) !== undefined).toBe(true)
  expect((await ui.find({ type: 'Text', text: /_\)_\)/ })) !== undefined).toBe(true)
  await ui.unmount()
})

test('v nízkém okně zůstane vidět hlava', async $ => {
  const ui = await $.ui.mount({ ...CELL, props: { ...CELL.props, floatRows: 1 } })
  expect((await ui.find({ type: 'Text', text: /\|  _  _ \|/ })) !== undefined).toBe(true)
  expect(await ui.find({ type: 'Text', text: /_\)_\)/ })).toBe(undefined)
  await ui.unmount()
})

for (const [floatRows, floatColumns] of [[20, 80], [7, 80], [3, 80], [1, 80], [0, 80], [20, 30], [2, 45]] as const) {
  test(`bublina je vidět, ${floatRows} řádků × ${floatColumns} sloupců`, async ($, on) => {
    on('state.get', (_, e, next) => (e.key === 'bubble' ? { value: { value: ['Někdo by řekl:', '„Mňau.“'], version: 1 } } : next(e)))
    const ui = await $.ui.mount({ ...CELL, props: { ...CELL.props, floatRows, floatColumns } })
    expect((await ui.find({ type: 'Text', text: /Mňau/ })) !== undefined).toBe(true)
    await ui.unmount()
  })
}

test('v úzkém okně se kočka nekreslí', async $ => {
  const ui = await $.ui.mount({ ...CELL, props: { ...CELL.props, floatRows: 3, maxColumns: 10 } })
  expect(await ui.find({ type: 'Text', text: /\/>      7|\^=/ })).toBe(undefined)
  await ui.unmount()
})

for (let frame = 0; frame < 9; frame++) {
  test(`fáze ocasu ${frame} drží zarovnání těla`, async ($, on) => {
    on('state.get', (_, e, next) =>
      e.key === 'mood' ? { value: { value: 'working', version: 1 } }
      : e.key === 'frame' ? { value: { value: frame, version: 1 } }
      : next(e),
    )
    const ui = await $.ui.mount(CELL)
    expect((await ui.find({ type: 'Text', text: /\/\\_= x =\/$/ }))?.text.length).toBe(19)
    expect((await ui.find({ type: 'Text', text: /\/        \|$/ }))?.text.length).toBe(19)
    expect((await ui.find({ type: 'Text', text: /\/   \\    \/$/ }))?.text.length).toBe(18)
    expect((await ui.find({ type: 'Text', text: /\\_____\\_\)_\)$/ }))?.text.length).toBe(18)
    await ui.unmount()
  })
}

test('ve spánku zůstává ocas v klidové poloze', async ($, on) => {
  on('state.get', (_, e, next) =>
    e.key === 'mood' ? { value: { value: 'sleep', version: 1 } }
    : e.key === 'frame' ? { value: { value: 8, version: 1 } }
    : next(e),
  )
  const ui = await $.ui.mount(CELL)
  expect((await ui.find({ type: 'Text', text: /^   _      \/\\_= x =\/$/ })) !== undefined).toBe(true)
  expect((await ui.find({ type: 'Text', text: /^  \| \|    \/        \|$/ })) !== undefined).toBe(true)
  await ui.unmount()
})

import { expect, test } from 'claude-code/testing'

const CELL = {
  plugin: 'kocka',
  component: 'BesidePrompt',
  requestId: 'kocka',
  surface: 'terminal',
  props: { maxColumns: 40, floatRows: 20, floatColumns: 80, isWorking: false, view: {} },
} as const

test('kočka se vykreslí nad promptem', async $ => {
  const ui = await $.ui.mount(CELL)
  expect((await ui.find({ type: 'Text', text: /\/>      7/ }))?.text).toBe('          />      7')
  expect((await ui.find({ type: 'Text', text: /\|  _  _ \|/ })) !== undefined).toBe(true)
  await ui.unmount()
})

test('při málo místě jen malý obličej', async $ => {
  const ui = await $.ui.mount({ ...CELL, props: { ...CELL.props, floatRows: 3 } })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('=^_._^=')
  await ui.unmount()
})

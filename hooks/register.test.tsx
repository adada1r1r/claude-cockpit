import { expect, test } from 'claude-code/testing'

const PROPS = {
  hasSurvey: false,
  isCollapsed: false,
  isWorking: false,
  maxRows: 10,
  bodyColumns: 80,
  scroll: { offset: 0, bodyRows: 10 },
  view: {},
} as const

const BAND = {
  plugin: 'cockpit-for-claude-code',
  component: 'AbovePrompt',
  props: PROPS,
} as const

test('the bar draws the Master prompt button and cache state on every surface', async $ => {
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })

    const button = await ui.find({ type: 'Button', text: /Master prompt/ })
    expect(button).toBeDefined()

    const cache = await ui.find({ type: 'Text', text: /cache cold/ })
    expect(cache).toBeDefined()

    await ui.unmount()
  }
})

test('the bar yields to a survey', async $ => {
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...PROPS, hasSurvey: true } })
  expect(await ui.find({ type: 'Button' })).toBeUndefined()
  await ui.unmount()
})

test('Master prompt rewrites the draft back into the box', async ($, on) => {
  const filled: string[] = []
  let asked = ''

  on('prompt.read', () => ({ value: { text: 'make a todo app', cursor: 15 } }))
  on('session.model', () => ({ value: 'claude-sonnet-5-6' }))
  on('model.complete', (_, e) => {
    asked = typeof e.prompt === 'string' ? e.prompt : ''
    return { value: { isAnswered: true, text: 'Build a complete, production-ready todo app.', usage: {} } as any }
  })
  on('prompt.fill', (_, e) => {
    filled.push(e.text)
    return { isFilled: true, text: e.text, cursor: e.text.length }
  })
  on('ui.toast', () => ({ value: undefined }))

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'master' })

  expect(asked).toBe('make a todo app')
  expect(filled).toEqual(['Build a complete, production-ready todo app.'])

  await ui.unmount()
})

import { assert, buttons, editor, items, openItem, run, runAction, test } from 'quack/test'

const file = 'tests/price.test.ts'
const source = `import { describe, test } from "bun:test"
// test('ignored', () => {})
describe("Cart", () => {
  test("price (zero)", () => { throw Error("wrong") })
})
`
const target = { path: file, names: ['Cart price (zero)'] }
const fileTarget = { path: file }
const pass = file + ':\n(pass) Cart > price (zero) [1.50ms]\n'
const fail = file + ':\n(pass) tax [3.1ms]\nerror: wrong\n    at /app/' + file
  + ':4:9\n(fail) Cart > price (zero) [2.41ms]\n'

for (const kind of ['tab', 'file'] as const) {
  test('Run Test File uses the clicked ' + kind, async () => {
    if (kind === 'tab') editor.setDocument('other.txt', 'unrelated')
    editor.setFile(file, source)
    editor.setProgram('file', { output: pass })
    await run('file', { kind, path: file })
    assert.equal(editor.targets, [fileTarget])
  })
}

test('duplicate names offer just the file', async () => {
  open(3, source.replace('})\n})', '})\n  it(\'price (zero)\', () => {})\n})'))
  editor.answer('Cancel')
  await run('cursor')
  assert.equal(editor.executed, [])
  editor.setProgram('all', { code: 1, output: fail + pass })
  await run('all')
  editor.answer('Run ' + file)
  editor.setProgram('file', { output: pass })
  await run('failed')
  assert.equal(editor.targets[1], fileTarget)
})

test('no affected tests is distinct from a pass', async () => {
  editor.setProgram('special', { output: 'No affected tests' })
  await run('special')
  assert.ok(editor.status?.text.includes('No affected tests'))
})

function open(line: number, text = source) {
  const pos = { line, character: 2 }
  editor.setDocument(file, text, { selection: { start: pos, end: pos } })
  editor.setFile(file, text)
}

test('cursor isolates the nested literal and Run Again repeats its target', async () => {
  open(3)
  editor.setProgram('one', { output: pass })
  await run('cursor')
  await run('again')
  assert.equal(editor.executed, ['one', 'one'])
  assert.equal(editor.targets, [target, target])
  assert.equal(editor.view, 'results')
  assert.ok(editor.status?.text.includes('1 passed'))
})

test('file runs only this file, uncertain cursor needs separate consent', async () => {
  open(0)
  editor.setProgram('file', { output: pass })
  editor.answer('Cancel')
  await run('cursor')
  assert.equal(editor.executed, [])
  editor.answer('Run ' + file)
  await run('cursor')
  await run('file')
  assert.equal(editor.targets, [fileTarget, fileTarget])
})

async function leaves(parent?: string): Promise<import('quack').ViewItem[]> {
  const rows = await items('results', parent)
  const list = rows.filter(r => !r.expandable)
  for (const r of rows) if (r.expandable) list.push(...await leaves(r.id))
  return list
}

test('failure is first, opens details and clears after a successful retry', async () => {
  open(3)
  editor.setProgram('all', { code: 1, output: fail })
  await run('all')
  const rows = await leaves()
  const report = editor.output(editor.shownOutput!)
  assert.ok(report.includes('1 failed') && report.includes('wrong') && report.includes(':4'))
  const tools = await buttons('results')
  assert.ok(tools.some(t => t.command === 'failed' && !t.disabled))
  assert.ok(tools.some(t => t.command === 'file' && t.icon === 'file-play'))
  const row = rows.find(v => v.color === 'red' && v.menu?.length)!
  assert.equal(row.color, 'red')
  assert.ok((await items('results')).some(v => v.expandable && v.expanded))
  assert.equal(editor.problems[0]?.path, file)
  assert.equal(editor.problems[0]?.position.line, 3)
  await openItem('results', row.id)
  assert.ok(editor.output(editor.shownOutput!).includes('wrong'))
  await runAction('results', row.id, 'details')
  await run('output')
  assert.equal(editor.shownOutput, 'Log')
  assert.ok(editor.output('Log').includes('wrong'))
  assert.equal(editor.pages, [])
  editor.setProgram('one', { output: pass })
  await run('failed')
  assert.equal(editor.targets[1], target)
  assert.equal(editor.problems, [])
  assert.equal((await leaves()).find(r => r.menu?.length)?.id, row.id)
  const retry = (await leaves()).find(v => v.menu?.length)!
  await runAction('results', retry.id, 'run')
  assert.equal(editor.targets[2], target)
  await run('resultsView')
  await run('clear')
  await run('reset')
  assert.equal(editor.status, null)
  assert.equal(editor.output('Log'), '')
  assert.ok((await buttons('results')).some(v => v.command === 'again' && v.disabled))
})

test('truncation and empty runs cannot be mistaken for success', async () => {
  editor.setProgram('special', { truncated: true, output: pass })
  await run('special')
  assert.ok(editor.status?.text.includes('Incomplete'))
  editor.answer('Cancel')
  await run('failed')
  assert.equal(editor.executed, ['special'])
  editor.setProgram('special', { output: '' })
  await run('special')
  assert.ok(editor.status?.text.includes('No results'))
})

test('command failure without test names requires consent for the whole suite', async () => {
  editor.setProgram('all', { code: 2, output: 'could not compile' })
  await run('all')
  editor.answer('Cancel')
  await run('failed')
  assert.equal(editor.executed, ['all'])
  assert.ok(editor.status?.text.includes('1 failed'))
})

test('files and suites expand independently', async () => {
  open(3)
  editor.setProgram('all', { output: pass + 'tests/fee.test.ts:\n(pass) fee [1ms]\n' })
  await run('all')
  const files = (await items('results')).filter(v => v.expandable)
  assert.equal(files.map(v => v.label), [file, 'tests/fee.test.ts'])
  const suite = (await items('results', files[0]!.id))[0]!
  assert.ok(suite.expandable)
  const children = await items('results', suite.id)
  assert.equal(children.length, 1)
  assert.equal(children[0]?.color, 'green')
  assert.equal((await items('results', files[1]!.id)).length, 1)
})

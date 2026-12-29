import type { CommandContext, ExecResult, Problem } from 'quack'
import { endsAt, expand, lineSpan, mask, register } from './runner'
import type { Case, Job } from './runner'

function single(path: string, label: string): Job {
  return { program: 'one', label, target: { path, names: [label.replace(/ > /g, ' ')] } }
}

export async function fromFile(ctx: CommandContext, path: string, text: string,
  line?: number): Promise<Job | undefined>
{
  if (!/\.[cm]?[jt]sx?$/.test(path)) throw new Error('Open a JavaScript or TypeScript test file')
  const job = { program: 'file', label: path, target: { path } }
  if (line === undefined) return job
  const code = mask(text)
  const [start, end] = lineSpan(text, line)
  const suites: { name?: string; end: number }[] = []
  const counts = new Map<string, number>()
  const here: string[] = []
  for (const match of code.matchAll(
    /\b(describe|it|test)(?:\.(?:only|skip|todo|concurrent|serial|failing|each))*\s*\(/g,
  )) {
    const open = match.index! + match[0].length - 1
    while (suites.length && suites[suites.length - 1]!.end < open) suites.pop()
    const close = endsAt(code, open, '(', ')')
    const literal = /^\s*(?:"([^"\\]*)"|'([^'\\]*)'|`([^`\\$]*)`)\s*[,)]/.exec(text.slice(open + 1))
    const name = literal?.[1] || literal?.[2] || literal?.[3]
    if (match[1] === 'describe') {
      suites.push({ name, end: close })
      continue
    }
    const parts = [...suites.map(s => s.name), name]
    if (!parts.every(Boolean) || parts.some(p => p?.includes(' > ')) || match[0].includes('.each')) continue
    const full = parts.join(' > ')
    const key = parts.join(' ')
    counts.set(key, (counts.get(key) ?? 0) + 1)
    if (match.index! <= end && close >= start) here.push(full)
  }
  if (here.length !== 1 || counts.get(here[0]!.replace(/ > /g, ' ')) !== 1) {
    return expand(ctx, 'Cannot identify one test on this line', job)
  }
  return single(path, here[0]!)
}

// Bun reports a failing assertion before the (fail) line. Only associate a
// stack frame with the test file when it names that file explicitly.
function diagnostic(log: string, path: string): Problem | undefined {
  const pos = log.split('\n').find(s => s.includes(path + ':') && /:\d+:\d+\)?\s*$/.test(s))
  const loc = pos && /:(\d+):(\d+)\)?\s*$/.exec(pos)
  if (!loc) return
  const message = log.split('\n').filter(s => /^(?:error:|Expected:|Received:|TypeError:|SyntaxError:)/i.test(s)).join(
    ' · ',
  )
  return { path, message: message || 'Test failed',
    position: { line: Math.max(0, +loc[1]! - 1), character: Math.max(0, +loc[2]! - 1) } }
}

export async function parse(res: ExecResult): Promise<Case[]> {
  const list: Case[] = []
  const counts = new Map<string, number>()
  let path = ''
  let log = ''
  let count = 0
  for (const line of res.output.split('\n')) {
    if (++count % 600 === 0) await new Promise<void>(resolve => setTimeout(resolve, 0))
    const file = /^([^\s].*\.[cm]?[jt]sx?):\s*$/.exec(line)
    if (file) {
      path = file[1]!.replace(/\\/g, '/').replace(/^\.\//, '')
      log = ''
      continue
    }
    const m = /^(?:\((pass|fail|skip|todo)\)|([✓✔✗✘×»]))\s+(.+?)(?:\s+\[([\d.]+m?s)\])?\s*$/.exec(line)
    if (!path || !m) {
      log += line + '\n'
      continue
    }
    const flag = m[1] ?? m[2]!
    const state = /^(pass|✓|✔)$/.test(flag) ? 'pass' : /^(skip|todo|»)$/.test(flag) ? 'skip' : 'fail'
    const name = m[3]!
    const key = path + '\n' + name.replace(/ > /g, ' ')
    counts.set(key, (counts.get(key) ?? 0) + 1)
    list.push({ name, group: path, file: path, state, time: m[4] ?? '', log: log.trim() || line,
      problem: state === 'fail' ? diagnostic(log, path) : undefined, job: single(path, name),
      fallback: { program: 'file', label: path, target: { path } } })
    log = ''
  }
  for (const c of list) {
    if (counts.get(c.group + '\n' + c.name.replace(/ > /g, ' '))! > 1) delete c.job
  }
  return list
}

export function activate(): void {
  register({ title: 'Bun', separator: ' > ', special: 'Affected Tests', fromFile, parse, empty(job, output) {
    return job.program === 'special' && /no (?:changed|affected|matching)/i.test(output)
      ? 'No affected tests'
      : 'No results'
  } })
}

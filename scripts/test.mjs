// scripts/test.mjs - `npm test`: runs every test/*.test.mjs with node --test inside a temp folder of its own, removed when
// the run ends, pass or fail. Tests make folders with fs.mkdtempSync(path.join(os.tmpdir(), ...)) and do not remove them;
// with TMPDIR pointing here they all land in this run's folder. A run killed before it ends leaves its folder; the next
// run removes it (its pid is gone, or it is over a day old).
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const NAME = /^sccli-test-(\d+)-[A-Za-z0-9]{6}$/

function alive(pid) {
  try { process.kill(pid, 0); return true } catch (e) { return e?.code === 'EPERM' }
}

const base = os.tmpdir()
for (const n of fs.readdirSync(base)) {
  const m = NAME.exec(n)
  if (!m) continue
  const p = path.join(base, n)
  try {
    const st = fs.lstatSync(p)
    if (st.isDirectory() && (!alive(Number(m[1])) || Date.now() - st.mtimeMs > 24 * 3600 * 1000)) fs.rmSync(p, { recursive: true, force: true })
  } catch {}
}

const dir = fs.mkdtempSync(path.join(base, `sccli-test-${process.pid}-`))
const cleanup = () => { try { fs.rmSync(dir, { recursive: true, force: true }) } catch {} }
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { cleanup(); process.exit(1) })

const files = fs.readdirSync(path.join(ROOT, 'test')).filter((f) => f.endsWith('.test.mjs')).sort().map((f) => path.join('test', f))
const r = spawnSync(process.execPath, ['--test', ...files], { cwd: ROOT, stdio: 'inherit', env: { ...process.env, TMPDIR: dir } })
cleanup()
process.exit(r.status ?? 1)

// One-time script: gives the login/register pages shorter addresses.
//   /auth/user-login      -> /login
//   /auth/user-register   -> /register
//   /auth/driver-login    -> /driver/login
//   /auth/driver-register -> /driver/register
//   /auth/admin-login     -> /admin/login
// Run from the project root:  node scripts/rename-auth-routes.mjs
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const MOVES = [
  ['app/pages/auth/user-login.vue', 'app/pages/login.vue'],
  ['app/pages/auth/user-register.vue', 'app/pages/register.vue'],
  ['app/pages/auth/driver-login.vue', 'app/pages/driver/login.vue'],
  ['app/pages/auth/driver-register.vue', 'app/pages/driver/register.vue'],
  ['app/pages/auth/admin-login.vue', 'app/pages/admin/login.vue']
]
const URLS = [
  ['/auth/user-register', '/register'],
  ['/auth/user-login', '/login'],
  ['/auth/driver-register', '/driver/register'],
  ['/auth/driver-login', '/driver/login'],
  ['/auth/admin-login', '/admin/login']
]

if (!existsSync('nuxt.config.ts') || !existsSync('app/pages')) {
  console.error('Run this from the project root (the folder that contains nuxt.config.ts).')
  process.exit(1)
}

// Edit a file while keeping its line endings (Windows CRLF or Unix LF).
function edit(file, fn) {
  const raw = readFileSync(file, 'utf8')
  const crlf = raw.includes('\r\n')
  const before = raw.replace(/\r\n/g, '\n')
  const after = fn(before)
  if (after === before) return false
  writeFileSync(file, crlf ? after.replace(/\n/g, '\r\n') : after)
  return true
}
function mustReplace(file, from, to, what) {
  let ok = false
  edit(file, (s) => { if (s.includes(from)) { ok = true; return s.replace(from, to) } return s })
  if (!ok) console.warn(`! Could not update ${what} in ${file}. Please do it by hand (see the guide).`)
  return ok
}

// 1) Move the page files
for (const [from, to] of MOVES) {
  if (!existsSync(from)) { console.warn(`- skipped (not found): ${from}`); continue }
  mkdirSync(dirname(to), { recursive: true })
  renameSync(from, to)
  console.log(`moved   ${from} -> ${to}`)
}

// 2) Replace every link to the old addresses
function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue
    const p = join(dir, name)
    statSync(p).isDirectory() ? walk(p, out) : /\.(vue|ts|md)$/.test(name) && out.push(p)
  }
  return out
}
// services/ and mocks/ talk to the BACKEND (e.g. POST /auth/user-register). Those are API routes, not page
// addresses, so they must keep their names.
const isApi = f => /^app[\\/](services|mocks)[\\/]/.test(f)
const files = [...walk('app'), ...walk('tests'), 'nuxt.config.ts', 'README.md'].filter(existsSync).filter(f => !isApi(f))
let changed = 0
for (const f of files) {
  if (edit(f, (s) => URLS.reduce((acc, [a, b]) => acc.split(a).join(b), s))) { changed++; console.log(`updated ${f}`) }
}
console.log(`${changed} files updated`)

// 3) Old addresses keep working (permanent redirects)
const legacy = URLS.map(([a, b]) => `    '${a}': { redirect: { to: '${b}', statusCode: 301 } }`).join(',\n')
mustReplace(
  'nuxt.config.ts',
  `routeRules: { '/': { redirect: '/login' } },`,
  `routeRules: {\n    '/': { redirect: '/login' },\n    // Old addresses still work\n${legacy}\n  },`,
  'the redirects'
)

// 4) Pages under /driver and /admin normally get the signed-in layout. The login pages must not.
mustReplace(
  'app/app.vue',
  `const layoutName = computed(() => {\n  const p = route.path\n`,
  `const AUTH_PAGES = ['/login', '/register', '/driver/login', '/driver/register', '/admin/login']\n\nconst layoutName = computed(() => {\n  const p = route.path\n  if (AUTH_PAGES.includes(p)) return 'auth'\n`,
  'the layout rule'
)

// 5) Anything left over?
const left = files.filter(f => /auth\/(user|driver|admin)-(login|register)/.test(readFileSync(f, 'utf8')) && f !== 'nuxt.config.ts')
if (left.length) console.warn('! Still mentions an old address:', left.join(', '))
else console.log('Done. No old addresses left (except the redirects in nuxt.config.ts).')

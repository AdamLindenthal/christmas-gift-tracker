import { spawn, spawnSync } from 'node:child_process'

const database = process.env.TEST_DATABASE_URL || 'postgresql://gift_privacy_test@127.0.0.1:55439/gift_tracker_privacy_test'
const url = new URL(database)
if (!url.pathname.endsWith('/gift_tracker_privacy_test')) throw new Error('Use a disposable gift_tracker_privacy_test database')
const env = {
  ...process.env,
  DATABASE_URL: database,
  DIRECT_URL: database,
  TEST_DATABASE_URL: database,
  TEST_BASE_URL: 'http://127.0.0.1:3100',
  SESSION_SECRET: 'privacy-test-only-session-secret-over-32-characters',
  ACCOUNT_1_USERNAME: 'test-adam', ACCOUNT_1_NAME: 'Test Adam', ACCOUNT_1_PASSWORD: 'test-only-adam-password',
  ACCOUNT_2_USERNAME: 'test-partner', ACCOUNT_2_NAME: 'Test Partner', ACCOUNT_2_PASSWORD: 'test-only-partner-password',
}
function run(command, args) {
  const result = spawnSync(command, args, { env, stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${command} failed (${result.status})`)
}
const created = spawnSync('createdb', ['-h', url.hostname, '-p', url.port || '5432', '-U', decodeURIComponent(url.username), 'gift_tracker_privacy_test'], { env, encoding: 'utf8' })
if (created.error) throw created.error
if (created.status !== 0 && !created.stderr.includes('already exists')) throw new Error(created.stderr)
run('./node_modules/.bin/prisma', ['migrate', 'deploy'])
run(process.execPath, ['scripts/setup-accounts.mjs'])
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '3100'], { env, stdio: 'inherit' })
try {
  let ready = false
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode !== null) throw new Error('Test server exited')
    try { ready = (await fetch(`${env.TEST_BASE_URL}/login`)).ok } catch { /* Starting */ }
    if (ready) break
    await new Promise(resolve => setTimeout(resolve, 200))
  }
  if (!ready) throw new Error('Test server did not start')
  run(process.execPath, ['tests/privacy.mjs'])
  if (process.argv.includes('--serve')) {
    console.log('Test app remains available for browser verification. Stop with Ctrl+C.')
    await new Promise(resolve => {
      process.once('SIGINT', resolve)
      process.once('SIGTERM', resolve)
    })
  }
} finally {
  server.kill('SIGTERM')
}

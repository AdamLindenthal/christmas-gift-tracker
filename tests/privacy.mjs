import assert from 'node:assert/strict'
import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { spawnSync } from 'node:child_process'
import { PrismaClient } from '@prisma/client'
import { getIronSession } from 'iron-session'

// A real HTTP/database regression test. Use only a disposable test database.
const database = process.env.TEST_DATABASE_URL
const base = process.env.TEST_BASE_URL || 'http://localhost:3100'
if (!database || !new URL(database).pathname.endsWith('/gift_tracker_privacy_test')) {
  throw new Error('TEST_DATABASE_URL must point to a disposable database named gift_tracker_privacy_test')
}
const secret = process.env.SESSION_SECRET
if (!secret) throw new Error('Use the same SESSION_SECRET as the test app')
const prisma = new PrismaClient({ datasourceUrl: database })
const prefix = `privacy-${Date.now()}`
const year = 2026
let assertions = 0
const check = (condition, message) => { assert.ok(condition, message); assertions++ }

async function request(path, { cookie, method = 'GET', body, accountId } = {}) {
  const response = await fetch(`${base}${path}`, {
    method, redirect: 'manual',
    headers: {
      ...(cookie && { Cookie: cookie }),
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...(accountId && { 'X-Account-Id': accountId }),
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  })
  const text = await response.text()
  let data
  try { data = JSON.parse(text) } catch { data = text }
  return { response, data, text }
}
async function login(username, password) {
  const result = await request('/api/auth/login', { method: 'POST', body: { username, password } })
  check(result.response.status === 200, 'Valid account can sign in')
  return result.response.headers.get('set-cookie').split(';')[0]
}
const personIds = []
async function createPerson(cookie, name, privateToUserId = null, trackingYear = year) {
  const result = await request(`/api/people?year=${trackingYear}`, { cookie, method: 'POST', body: { name: `${prefix}-${name}`, privateToUserId } })
  check(result.response.status === 201, 'Person created')
  personIds.push(result.data.id)
  return result.data.id
}
async function createGift(cookie, personId, name = 'gift', trackingYear = year) {
  const result = await request(`/api/gifts?year=${trackingYear}`, {
    cookie, method: 'POST', body: { name: `${prefix}-${name}`, personId, price: 12345, notes: `${prefix}-secret-notes` },
  })
  check(result.response.status === 201, 'Gift created')
  return result.data.id
}

try {
  const users = await prisma.user.findMany({ orderBy: { username: 'asc' } })
  check(users.length === 2, 'Exactly two predefined test accounts')
  const [a, b] = users
  const passwords = new Map([1, 2].map(n => [process.env[`ACCOUNT_${n}_USERNAME`], process.env[`ACCOUNT_${n}_PASSWORD`]]))
  const ca = await login(a.username.toUpperCase(), passwords.get(a.username))
  const cb = await login(b.username, passwords.get(b.username))
  check((await request('/api/auth/login', { method: 'POST', body: { username: a.username, password: 'wrong-password' } })).response.status === 401, 'Wrong password denied')
  check((await request('/api/auth/login', { method: 'POST', body: { password: passwords.get(a.username) } })).response.status === 401, 'Shared password-only login retired')
  const req = new IncomingMessage(new Socket())
  req.headers = {}
  const res = new ServerResponse(req)
  const old = await getIronSession(req, res, { password: secret, cookieName: 'christmas_gift_tracker_session', cookieOptions: { secure: false } })
  old.isLoggedIn = true
  await old.save()
  const legacyCookie = res.getHeader('set-cookie')[0].split(';')[0]
  for (const cookie of [undefined, 'christmas_gift_tracker_session=forged', legacyCookie]) {
    check((await request(`/api/people?year=${year}`, { cookie })).response.status === 401, 'Missing, forged and legacy sessions denied')
    check((await request('/', { cookie })).response.status >= 300, 'Dashboard rejects invalid sessions')
  }
  const shared = await createPerson(ca, 'shared')
  const privateA = await createPerson(ca, 'private-a', a.id)
  const privateB = await createPerson(cb, 'private-b', b.id)
  const sharedGift = await createGift(ca, shared, 'shared')
  const secretA = await createGift(ca, privateA, 'a-secret')
  const secretB = await createGift(cb, privateB, 'b-secret')
  const unassigned = await createGift(ca, null, 'unassigned')
  for (const [cookie, ownPerson, hiddenPerson, ownGift, hiddenGift] of [[ca, privateA, privateB, secretA, secretB], [cb, privateB, privateA, secretB, secretA]]) {
    const people = await request(`/api/people?year=${year}`, { cookie })
    check(people.data.some(p => p.id === shared) && people.data.some(p => p.id === ownPerson), 'Shared and own private cards visible')
    check(!people.text.includes(hiddenPerson) && !people.text.includes(hiddenGift), 'People payload and statistics exclude hidden cards/gifts')
    check(people.response.headers.get('cache-control').includes('no-store'), 'Authenticated data is not cached')
    const gifts = await request(`/api/gifts?year=${year}`, { cookie })
    check(gifts.data.some(g => g.id === ownGift) && gifts.data.some(g => g.id === sharedGift) && gifts.data.some(g => g.id === unassigned), 'Own, shared and unassigned gifts visible')
    check(!gifts.text.includes(hiddenGift) && !gifts.text.includes(hiddenPerson), 'All-gifts payload excludes hidden gifts')
    check((await request(`/api/gifts?year=${year}&personId=${hiddenPerson}`, { cookie })).data.length === 0, 'Filtering cannot reveal a hidden card')
    for (const method of ['GET', 'PUT', 'DELETE']) {
      check((await request(`/api/people/${hiddenPerson}?year=${year}`, { cookie, method, ...(method === 'PUT' && { body: { name: 'stolen', privateToUserId: null } }) })).response.status === 404, `Hidden person ${method} denied`)
      check((await request(`/api/gifts/${hiddenGift}?year=${year}`, { cookie, method, ...(method === 'PUT' && { body: { personId: shared, name: 'stolen' } }) })).response.status === 404, `Hidden gift ${method} denied`)
    }
    check((await request(`/api/gifts?year=${year}`, { cookie, method: 'POST', body: { name: 'attack', personId: hiddenPerson } })).response.status === 404, 'Cannot create gifts on hidden cards')
    check((await request(`/api/gifts/${sharedGift}?year=${year}`, { cookie, method: 'PUT', body: { personId: hiddenPerson } })).response.status === 404, 'Cannot move a visible gift onto a hidden card')
  }
  const html = await request('/', { cookie: ca })
  check(!html.text.includes(a.passwordHash) && !html.text.includes(b.passwordHash), 'Account hashes never reach the dashboard')
  check((await request(`/api/people?year=${year}`, { cookie: ca, accountId: b.id })).response.status === 401, 'Stale account tabs denied')
  const previous = await createPerson(ca, 'previous-year', a.id, year - 1)
  check((await request(`/api/gifts?year=${year}`, { cookie: ca, method: 'POST', body: { name: 'cross-year', personId: previous } })).response.status === 404, 'Cannot assign gifts across years')
  check((await request(`/api/gifts/${secretA}?year=${year - 1}`, { cookie: ca })).response.status === 404, 'Gift IDs cannot bypass year filtering')
  check((await request(`/api/people/${privateA}?year=${year}`, { cookie: ca, method: 'PUT', body: { privateToUserId: 'nonexistent' } })).response.status === 400, 'Invalid visibility denied')
  check((await request(`/api/people/${shared}?year=${year}`, { cookie: ca, method: 'PUT', body: { privateToUserId: a.id } })).response.status === 200, 'Shared card can become private')
  check((await request(`/api/gifts/${sharedGift}?year=${year}`, { cookie: cb })).response.status === 404, 'Existing gifts inherit changed privacy')
  await request(`/api/people/${shared}?year=${year}`, { cookie: ca, method: 'PUT', body: { privateToUserId: b.id } })
  check((await request(`/api/people/${shared}?year=${year}`, { cookie: ca })).response.status === 404, 'Transferring visibility removes original viewer access')
  check((await request(`/api/gifts/${sharedGift}?year=${year}`, { cookie: cb })).response.status === 200, 'New viewer gains access to inherited gifts')
  await request(`/api/people/${privateA}?year=${year}`, { cookie: ca, method: 'DELETE' })
  check(!await prisma.gift.findUnique({ where: { id: secretA } }), 'Deleting private card removes gifts instead of exposing them as unassigned')
  const setup = env => {
    const result = spawnSync(process.execPath, ['scripts/setup-accounts.mjs'], { env: { ...process.env, DATABASE_URL: database, ...env }, encoding: 'utf8' })
    check(result.status === 0, 'Account setup succeeds')
  }
  setup({})
  check((await request(`/api/gifts?year=${year}`, { cookie: ca })).response.status === 200, 'Unchanged password preserves existing sessions')
  const slot = process.env.ACCOUNT_1_USERNAME === a.username ? 1 : 2
  const changedPassword = 'test-only-rotated-password'
  setup({ [`ACCOUNT_${slot}_PASSWORD`]: changedPassword })
  check((await request(`/api/gifts?year=${year}`, { cookie: ca })).response.status === 401, 'Password rotation invalidates existing sessions')
  check((await request('/api/auth/login', { method: 'POST', body: { username: a.username, password: passwords.get(a.username) } })).response.status === 401, 'Previous password no longer works')
  const fresh = await login(a.username, changedPassword)
  await request('/api/auth/logout', { cookie: fresh, method: 'POST' }).then(result => check(result.response.status === 200 && result.response.headers.get('set-cookie').includes('Max-Age=0'), 'Logout expires session'))
  console.log(`Passed ${assertions} account/privacy integration checks.`)
} finally {
  // Clean up only records created by this run, even if an assertion fails.
  await prisma.gift.deleteMany({ where: { name: { startsWith: prefix } } })
  await prisma.person.deleteMany({ where: { id: { in: personIds } } })
  await prisma.$disconnect()
}

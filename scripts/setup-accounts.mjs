import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { compare, hash, truncates } from 'bcryptjs'

// Run explicitly against the intended database; never during build or startup.
const accounts = [1, 2].map(number => {
  const username = process.env[`ACCOUNT_${number}_USERNAME`]?.trim().toLowerCase()
  const name = process.env[`ACCOUNT_${number}_NAME`]?.trim()
  const password = process.env[`ACCOUNT_${number}_PASSWORD`]
  if (!username || !name || !password || password.length < 12 || truncates(password)) {
    throw new Error(`Set ACCOUNT_${number}_USERNAME, NAME and PASSWORD (12 characters minimum, 72 UTF-8 bytes maximum).`)
  }
  return { username, name, password }
})
if (accounts[0].username === accounts[1].username) throw new Error('Account usernames must differ.')

const prisma = new PrismaClient()
try {
  const existingAccounts = await prisma.user.findMany({ select: { username: true } })
  if (existingAccounts.some(user => !accounts.some(account => account.username === user.username))) {
    throw new Error('Configured usernames do not match existing accounts. Keep usernames stable; rename accounts explicitly in the database to preserve their private cards.')
  }
  for (const { username, name, password } of accounts) {
    const existing = await prisma.user.findUnique({ where: { username } })
    const unchanged = existing && await compare(password, existing.passwordHash)
    const passwordHash = unchanged ? existing.passwordHash : await hash(password, 12)
    await prisma.user.upsert({
      where: { username },
      create: { username, name, passwordHash },
      update: { name, passwordHash, ...(!unchanged && { sessionVersion: { increment: 1 } }) },
    })
    console.log(`Account ready: ${username}`)
  }
} finally {
  await prisma.$disconnect()
}

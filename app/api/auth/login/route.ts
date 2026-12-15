import { NextRequest, NextResponse } from 'next/server'
import { compare, hash, truncates } from 'bcryptjs'
import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// Give unknown usernames the same password verification work as known ones.
const dummyHash = hash('unused-password-for-timing-only', 12)

export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : ''
        const password = body?.password
        if (!username || typeof password !== 'string' || !password || truncates(password)) {
            return NextResponse.json({ error: 'Neplatné jméno nebo heslo' }, { status: 401 })
        }
        const user = await prisma.user.findUnique({ where: { username } })
        const valid = await compare(password, user?.passwordHash ?? await dummyHash)
        if (!user || !valid) {
            return NextResponse.json({ error: 'Neplatné jméno nebo heslo' }, { status: 401 })
        }
        const session = await getSession()
        session.userId = user.id
        session.sessionVersion = user.sessionVersion
        session.createdAt = Date.now()
        await session.save()
        return NextResponse.json({ success: true }, { headers: { 'Cache-Control': 'no-store' } })
    } catch (error) {
        if (error instanceof SyntaxError) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
        console.error('Login failed')
        return NextResponse.json({ error: 'Přihlášení se nezdařilo' }, { status: 500 })
    }
}

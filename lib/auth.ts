import { getIronSession, IronSession, SessionOptions } from 'iron-session'
import { cookies } from 'next/headers'
import { prisma } from './prisma'

export interface SessionData {
    userId?: string
    sessionVersion?: number
    createdAt?: number
}

export type CurrentUser = { id: string; username: string; name: string }

export async function getCurrentUser(): Promise<CurrentUser | null> {
    const session = await getSession()
    if (!session.userId || !session.sessionVersion) return null
    const user = await prisma.user.findUnique({
        where: { id: session.userId },
        select: { id: true, username: true, name: true, sessionVersion: true },
    })
    if (!user || user.sessionVersion !== session.sessionVersion) return null
    return { id: user.id, username: user.username, name: user.name }
}

export const sessionOptions: SessionOptions = {
    password: process.env.SESSION_SECRET || 'complex_password_at_least_32_characters_long_for_development',
    cookieName: 'christmas_gift_tracker_session',
    cookieOptions: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 7, // 1 week
    },
}

export async function getSession(): Promise<IronSession<SessionData>> {
    if (process.env.NODE_ENV === 'production' && !process.env.SESSION_SECRET) {
        throw new Error('SESSION_SECRET must be configured in production')
    }
    const cookieStore = await cookies()
    return getIronSession<SessionData>(cookieStore, sessionOptions)
}

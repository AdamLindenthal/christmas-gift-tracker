import { Prisma } from '@prisma/client'
import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser, type CurrentUser } from './auth'
import { isRecordNotFound, prisma } from './prisma'
import { parseTrackingYear } from './tracking-year'

export class ApiError extends Error {
    constructor(public status: number, message: string) { super(message) }
}

type Context = { params: Promise<Record<string, string>> }
type Handler = (request: NextRequest, user: CurrentUser, year: number, context: Context) => Promise<NextResponse>

export function withAccount(handler: Handler) {
    return async (request: NextRequest, context: Context) => {
        let response: NextResponse
        try {
            const user = await getCurrentUser()
            if (!user) throw new ApiError(401, 'Please sign in again')
            // Avoid applying a stale tab's changes after another tab switches accounts.
            const expectedUser = request.headers.get('X-Account-Id')
            if (expectedUser && expectedUser !== user.id) throw new ApiError(401, 'Account changed; please reload')
            const year = parseTrackingYear(request.nextUrl.searchParams.get('year'))
            if (year === null) throw new ApiError(400, 'Invalid year')
            response = await handler(request, user, year, context)
            response.headers.set('X-Account-Id', user.id)
        } catch (error) {
            if (error instanceof ApiError) {
                response = NextResponse.json({ error: error.message }, { status: error.status })
            } else if (isRecordNotFound(error)) {
                response = NextResponse.json({ error: 'Record not found' }, { status: 404 })
            } else if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
                response = NextResponse.json({ error: 'Data changed; please try again' }, { status: 409 })
            } else if (error instanceof SyntaxError) {
                response = NextResponse.json({ error: 'Invalid request' }, { status: 400 })
            } else {
                console.error('API error:', error)
                response = NextResponse.json({ error: 'Request failed' }, { status: 500 })
            }
        }
        response.headers.set('Cache-Control', 'private, no-store')
        return response
    }
}

// Keep permission checks and writes together, including recipient changes/deletions.
export function writeTransaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
    return prisma.$transaction(work, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
}

export async function validateVisibility(tx: Prisma.TransactionClient, value: unknown) {
    if (value === null) return null
    if (typeof value !== 'string' || !await tx.user.findUnique({ where: { id: value }, select: { id: true } })) {
        throw new ApiError(400, 'Invalid visibility')
    }
    return value
}

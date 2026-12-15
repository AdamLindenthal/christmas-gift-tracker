import { GiftStatus } from '@prisma/client'
import { ApiError } from './api'

export function giftInput(body: unknown, creating = false) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ApiError(400, 'Invalid request')
    const input = body as Record<string, unknown>
    const result: {
        name?: string; description?: string | null; price?: number | null;
        status?: GiftStatus; url?: string | null; location?: string | null;
        notes?: string | null; personId?: string | null;
    } = {}
    if (creating || input.name !== undefined) {
        if (typeof input.name !== 'string' || !input.name.trim()) throw new ApiError(400, 'Name is required')
        result.name = input.name.trim()
    }
    for (const key of ['description', 'url', 'location', 'notes', 'personId'] as const) {
        const value = input[key]
        if (value !== undefined) {
            if (value !== null && typeof value !== 'string') throw new ApiError(400, `Invalid ${key}`)
            result[key] = value || null
        }
    }
    if (input.price !== undefined) {
        if (input.price === null || input.price === '') result.price = null
        else {
            if (typeof input.price !== 'number' && typeof input.price !== 'string') throw new ApiError(400, 'Invalid price')
            const price = Number(input.price)
            if (!Number.isFinite(price) || price < 0) throw new ApiError(400, 'Invalid price')
            result.price = price
        }
    }
    if (input.status !== undefined) {
        if (!Object.values(GiftStatus).includes(input.status as GiftStatus)) throw new ApiError(400, 'Invalid status')
        result.status = input.status as GiftStatus
    }
    return result
}

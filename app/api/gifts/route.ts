import { NextRequest, NextResponse } from 'next/server'
import { isRecordNotFound, prisma } from '@/lib/prisma'
import { parseTrackingYear } from '@/lib/tracking-year'
import { GiftStatus } from '@prisma/client'

// GET all gifts with optional filters
export async function GET(request: NextRequest) {
    const year = parseTrackingYear(request.nextUrl.searchParams.get('year'))
    if (year === null) {
        return NextResponse.json({ error: 'Invalid year' }, { status: 400 })
    }

    try {
        const searchParams = request.nextUrl.searchParams
        const personId = searchParams.get('personId')
        const status = searchParams.get('status')

        const gifts = await prisma.gift.findMany({
            where: {
                year,
                ...(personId && { personId }),
                ...(status && { status: status as GiftStatus }),
            },
            include: {
                person: true,
            },
            orderBy: {
                createdAt: 'desc',
            },
        })

        return NextResponse.json(gifts)
    } catch (error) {
        console.error('Error fetching gifts:', error)
        return NextResponse.json(
            { error: 'Failed to fetch gifts' },
            { status: 500 }
        )
    }
}

// POST create a new gift
export async function POST(request: NextRequest) {
    const year = parseTrackingYear(request.nextUrl.searchParams.get('year'))
    if (year === null) {
        return NextResponse.json({ error: 'Invalid year' }, { status: 400 })
    }

    try {
        const body = await request.json()
        const { name, description, price, status, url, location, notes, personId } = body

        if (!name || !personId) {
            return NextResponse.json(
                { error: 'Name and person are required' },
                { status: 400 }
            )
        }

        const gift = await prisma.gift.create({
            data: {
                year,
                name,
                description: description || null,
                price: price ? parseFloat(price) : null,
                status: status || 'IDEA',
                url: url || null,
                location: location || null,
                notes: notes || null,
                person: { connect: { id: personId, year } },
            },
            include: {
                person: true,
            },
        })

        return NextResponse.json(gift, { status: 201 })
    } catch (error) {
        if (isRecordNotFound(error)) {
            return NextResponse.json({ error: 'Person not found in this year' }, { status: 404 })
        }
        console.error('Error creating gift:', error)
        return NextResponse.json(
            { error: 'Failed to create gift' },
            { status: 500 }
        )
    }
}

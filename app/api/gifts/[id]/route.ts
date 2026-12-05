import { NextRequest, NextResponse } from 'next/server'
import { isRecordNotFound, prisma } from '@/lib/prisma'
import { parseTrackingYear } from '@/lib/tracking-year'

// GET a single gift
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const year = parseTrackingYear(request.nextUrl.searchParams.get('year'))
    if (year === null) {
        return NextResponse.json({ error: 'Invalid year' }, { status: 400 })
    }

    try {
        const { id } = await Promise.resolve(params)

        const gift = await prisma.gift.findUnique({
            where: { id, year },
            include: {
                person: true,
            },
        })

        if (!gift) {
            return NextResponse.json(
                { error: 'Gift not found' },
                { status: 404 }
            )
        }

        return NextResponse.json(gift)
    } catch (error) {
        console.error('Error fetching gift:', error)
        return NextResponse.json(
            { error: 'Failed to fetch gift' },
            { status: 500 }
        )
    }
}

// PUT update a gift
export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const year = parseTrackingYear(request.nextUrl.searchParams.get('year'))
    if (year === null) {
        return NextResponse.json({ error: 'Invalid year' }, { status: 400 })
    }

    try {
        const { id } = await Promise.resolve(params)
        const body = await request.json()
        const { name, description, price, status, url, location, notes, personId } = body

        const gift = await prisma.gift.update({
            where: { id, year },
            data: {
                name: name || undefined,
                description: description !== undefined ? description : undefined,
                price: price !== undefined ? (price ? parseFloat(price) : null) : undefined,
                status: status || undefined,
                url: url !== undefined ? url : undefined,
                location: location !== undefined ? location : undefined,
                notes: notes !== undefined ? notes : undefined,
                person: personId ? { connect: { id: personId, year } } : undefined,
            },
            include: {
                person: true,
            },
        })

        return NextResponse.json(gift)
    } catch (error) {
        if (isRecordNotFound(error)) {
            return NextResponse.json({ error: 'Gift or person not found in this year' }, { status: 404 })
        }
        console.error('Error updating gift:', error)
        return NextResponse.json(
            { error: 'Failed to update gift' },
            { status: 500 }
        )
    }
}

// DELETE a gift
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const year = parseTrackingYear(request.nextUrl.searchParams.get('year'))
    if (year === null) {
        return NextResponse.json({ error: 'Invalid year' }, { status: 400 })
    }

    try {
        const { id } = await Promise.resolve(params)

        await prisma.gift.delete({
            where: { id, year },
        })

        return NextResponse.json({ success: true })
    } catch (error) {
        if (isRecordNotFound(error)) {
            return NextResponse.json({ error: 'Gift not found' }, { status: 404 })
        }
        console.error('Error deleting gift:', error)
        return NextResponse.json(
            { error: 'Failed to delete gift' },
            { status: 500 }
        )
    }
}

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { parseTrackingYear } from '@/lib/tracking-year'

// GET all people with their gift statistics
export async function GET(request: NextRequest) {
    const year = parseTrackingYear(request.nextUrl.searchParams.get('year'))
    if (year === null) {
        return NextResponse.json({ error: 'Invalid year' }, { status: 400 })
    }

    try {
        const people = await prisma.person.findMany({
            where: { year },
            include: {
                gifts: true,
            },
            orderBy: {
                name: 'asc',
            },
        })

        // Calculate statistics for each person
        const peopleWithStats = people.map(person => {
            const totalSpent = person.gifts.reduce((sum, gift) => sum + (gift.price || 0), 0)
            const giftCount = person.gifts.length

            return {
                ...person,
                totalSpent,
                giftCount,
            }
        })

        return NextResponse.json(peopleWithStats)
    } catch (error) {
        console.error('Error fetching people:', error)
        return NextResponse.json(
            { error: 'Failed to fetch people' },
            { status: 500 }
        )
    }
}

// POST create a new person
export async function POST(request: NextRequest) {
    const year = parseTrackingYear(request.nextUrl.searchParams.get('year'))
    if (year === null) {
        return NextResponse.json({ error: 'Invalid year' }, { status: 400 })
    }

    try {
        const body = await request.json()
        const { name } = body

        if (!name) {
            return NextResponse.json(
                { error: 'Name is required' },
                { status: 400 }
            )
        }

        const person = await prisma.person.create({
            data: {
                year,
                name,
            },
        })

        return NextResponse.json(person, { status: 201 })
    } catch (error) {
        console.error('Error creating person:', error)
        return NextResponse.json(
            { error: 'Failed to create person' },
            { status: 500 }
        )
    }
}

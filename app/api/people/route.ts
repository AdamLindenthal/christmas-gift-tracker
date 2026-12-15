import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { visiblePeople } from '@/lib/access'
import { ApiError, validateVisibility, withAccount, writeTransaction } from '@/lib/api'

export const GET = withAccount(async (_request, user, year) => {
    const people = await prisma.person.findMany({
        where: { year, ...visiblePeople(user.id) },
        include: { gifts: true },
        orderBy: { name: 'asc' },
    })
    return NextResponse.json(people.map(person => ({
        ...person,
        totalSpent: person.gifts.reduce((sum, gift) => sum + (gift.price || 0), 0),
        giftCount: person.gifts.length,
    })))
})

export const POST = withAccount(async (request, _user, year) => {
    const body = await request.json()
    if (typeof body?.name !== 'string' || !body.name.trim()) throw new ApiError(400, 'Name is required')
    const person = await writeTransaction(async tx => {
        const privateToUserId = await validateVisibility(tx, body.privateToUserId ?? null)
        return tx.person.create({ data: { year, name: body.name.trim(), privateToUserId } })
    })
    // Do not return another account's newly private card to this browser.
    return NextResponse.json({ success: true, id: person.id }, { status: 201 })
})

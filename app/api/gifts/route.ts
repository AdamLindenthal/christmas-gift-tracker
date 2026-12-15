import { NextResponse } from 'next/server'
import { GiftStatus } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { visibleGifts, visiblePeople } from '@/lib/access'
import { ApiError, withAccount, writeTransaction } from '@/lib/api'
import { giftInput } from '@/lib/gift-input'

export const GET = withAccount(async (request, user, year) => {
    const personId = request.nextUrl.searchParams.get('personId')
    const status = request.nextUrl.searchParams.get('status')
    if (status && !Object.values(GiftStatus).includes(status as GiftStatus)) throw new ApiError(400, 'Invalid status')
    const gifts = await prisma.gift.findMany({
        where: { year, ...visibleGifts(user.id), ...(personId && { personId }), ...(status && { status: status as GiftStatus }) },
        include: { person: true },
        orderBy: { createdAt: 'desc' },
    })
    return NextResponse.json(gifts)
})

export const POST = withAccount(async (request, user, year) => {
    const input = giftInput(await request.json(), true)
    const gift = await writeTransaction(async tx => {
        if (input.personId) await tx.person.findFirstOrThrow({ where: { id: input.personId, year, ...visiblePeople(user.id) } })
        return tx.gift.create({ data: { ...input, year, name: input.name! }, include: { person: true } })
    })
    return NextResponse.json(gift, { status: 201 })
})

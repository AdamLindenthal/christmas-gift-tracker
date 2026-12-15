import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { visibleGifts, visiblePeople } from '@/lib/access'
import { withAccount, writeTransaction } from '@/lib/api'
import { giftInput } from '@/lib/gift-input'

export const GET = withAccount(async (_request, user, year, { params }) => {
    const { id } = await params
    return NextResponse.json(await prisma.gift.findFirstOrThrow({
        where: { id, year, ...visibleGifts(user.id) }, include: { person: true },
    }))
})

export const PUT = withAccount(async (request, user, year, { params }) => {
    const { id } = await params
    const input = giftInput(await request.json())
    const gift = await writeTransaction(async tx => {
        await tx.gift.findFirstOrThrow({ where: { id, year, ...visibleGifts(user.id) } })
        if (input.personId) await tx.person.findFirstOrThrow({ where: { id: input.personId, year, ...visiblePeople(user.id) } })
        return tx.gift.update({ where: { id }, data: input, include: { person: true } })
    })
    return NextResponse.json(gift)
})

export const DELETE = withAccount(async (_request, user, year, { params }) => {
    const { id } = await params
    await writeTransaction(async tx => {
        await tx.gift.findFirstOrThrow({ where: { id, year, ...visibleGifts(user.id) } })
        await tx.gift.delete({ where: { id } })
    })
    return NextResponse.json({ success: true })
})

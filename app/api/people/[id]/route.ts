import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { visiblePeople } from '@/lib/access'
import { ApiError, validateVisibility, withAccount, writeTransaction } from '@/lib/api'

export const GET = withAccount(async (_request, user, year, { params }) => {
    const { id } = await params
    const person = await prisma.person.findFirstOrThrow({
        where: { id, year, ...visiblePeople(user.id) },
        include: { gifts: { orderBy: { createdAt: 'desc' } } },
    })
    return NextResponse.json(person)
})

export const PUT = withAccount(async (request, user, year, { params }) => {
    const { id } = await params
    const body = await request.json()
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ApiError(400, 'Invalid request')
    if (body.name !== undefined && (typeof body.name !== 'string' || !body.name.trim())) throw new ApiError(400, 'Name is required')
    await writeTransaction(async tx => {
        await tx.person.findFirstOrThrow({ where: { id, year, ...visiblePeople(user.id) } })
        const privateToUserId = body.privateToUserId === undefined ? undefined : await validateVisibility(tx, body.privateToUserId)
        await tx.person.update({ where: { id }, data: { name: body.name?.trim(), privateToUserId } })
    })
    return NextResponse.json({ success: true })
})

export const DELETE = withAccount(async (_request, user, year, { params }) => {
    const { id } = await params
    await writeTransaction(async tx => {
        await tx.person.findFirstOrThrow({ where: { id, year, ...visiblePeople(user.id) } })
        // Delete its gifts too: SET NULL would otherwise expose private gifts as unassigned.
        await tx.gift.deleteMany({ where: { personId: id } })
        await tx.person.delete({ where: { id } })
    })
    return NextResponse.json({ success: true })
})

import { Prisma } from '@prisma/client'

export function visiblePeople(userId: string): Prisma.PersonWhereInput {
    return { OR: [{ privateToUserId: null }, { privateToUserId: userId }] }
}

export function visibleGifts(userId: string): Prisma.GiftWhereInput {
    return { OR: [{ personId: null }, { person: { is: visiblePeople(userId) } }] }
}

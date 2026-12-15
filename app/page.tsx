import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import GiftTracker from './GiftTracker'
import { getCurrentTrackingYear, parseTrackingYear } from '@/lib/tracking-year'

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ year?: string | string[] }>
}) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  const accounts = await prisma.user.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } })
  const { year: requestedYear } = await searchParams
  const currentYear = getCurrentTrackingYear()
  const year = parseTrackingYear(typeof requestedYear === 'string' ? requestedYear : null, currentYear) ?? currentYear

  return <GiftTracker key={`${user.id}-${year}`} user={user} accounts={accounts} year={year} currentYear={currentYear} />
}

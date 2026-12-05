import GiftTracker from './GiftTracker'
import { getCurrentTrackingYear, parseTrackingYear } from '@/lib/tracking-year'

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ year?: string | string[] }>
}) {
  const { year: requestedYear } = await searchParams
  const currentYear = getCurrentTrackingYear()
  const year = parseTrackingYear(typeof requestedYear === 'string' ? requestedYear : null, currentYear) ?? currentYear

  return <GiftTracker key={year} year={year} currentYear={currentYear} />
}

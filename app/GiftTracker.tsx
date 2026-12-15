'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragEndEvent,
} from '@dnd-kit/core'
import ConfirmModal from '@/components/ConfirmModal'
import {
  sortableKeyboardCoordinates
} from '@dnd-kit/sortable'
import { Person, Gift, GiftStatus } from '@prisma/client'
import PersonCard from '@/components/PersonCard'
import GiftCard from '@/components/GiftCard'
import PrivateGiftLabel from '@/components/PrivateGiftLabel'
import DraggableGiftItem from '@/components/DraggableGiftItem'
import { formatCurrency } from '@/lib/utils'
import { FIRST_TRACKING_YEAR } from '@/lib/tracking-year'
import { fetchForAccount, notifyAccountChange } from '@/lib/browser-api'

type Account = { id: string; name: string }

interface PersonWithStats extends Person {
  totalSpent: number
  spent: number
  planned: number
  giftCount: number
}

interface GiftWithPerson extends Gift {
  person: Person | null
  location: string | null
}

type View = 'board' | 'list'
type ListViewMode = 'grid' | 'table'
type SortKey = 'createdAt' | 'name' | 'price' | 'status' | 'personName'
type SortConfig = { key: SortKey, direction: 'asc' | 'desc' }
type FilterConfig = { search: string, personId: string, status: string }

type TrackerProps = { year: number; currentYear: number; user: Account; accounts: Account[] }

function getGiftValues(gifts: Gift[]) {
  return gifts.reduce((values, gift) => {
    const category = gift.status === 'IDEA' ? 'planned' : 'spent'
    values[category] += gift.price ?? 0
    return values
  }, { spent: 0, planned: 0 })
}

export default function GiftTracker(props: TrackerProps) {
  const [showPrivate, setShowPrivate] = useState(true)

  return <YearTracker key={props.year} {...props} showPrivate={showPrivate} setShowPrivate={setShowPrivate} />
}

function YearTracker({ year, currentYear, user, accounts, showPrivate, setShowPrivate }: TrackerProps & {
  showPrivate: boolean
  setShowPrivate: (show: boolean) => void
}) {
  const router = useRouter()
  const [view, setView] = useState<View>('board')
  const [listViewMode, setListViewMode] = useState<ListViewMode>('grid')
  const [people, setPeople] = useState<PersonWithStats[]>([])
  const [gifts, setGifts] = useState<GiftWithPerson[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const yearQuery = `?year=${year}`

  // Modals state
  const [showPersonModal, setShowPersonModal] = useState(false)
  const [showGiftModal, setShowGiftModal] = useState(false)
  const [personToDelete, setPersonToDelete] = useState<PersonWithStats | null>(null)
  const [giftToDelete, setGiftToDelete] = useState<GiftWithPerson | null>(null)
  const [editingPerson, setEditingPerson] = useState<PersonWithStats | null>(null)
  const [editingGift, setEditingGift] = useState<GiftWithPerson | null>(null)
  const [preselectedPersonId, setPreselectedPersonId] = useState<string | undefined>(undefined)

  // Sort and Filter state
  const [sortConfig, setSortConfig] = useState<SortConfig>({ key: 'createdAt', direction: 'desc' })
  const [filterConfig, setFilterConfig] = useState<FilterConfig>({ search: '', personId: '', status: '' })

  // Drag and drop state
  const [activeId, setActiveId] = useState<string | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const fetchData = useCallback((signal?: AbortSignal) => {
    return Promise.all([
      fetchForAccount(user.id, `/api/people${yearQuery}`, { signal }),
      fetchForAccount(user.id, `/api/gifts${yearQuery}`, { signal }),
    ])
      .then(([peopleResponse, giftsResponse]) => {
        if (!peopleResponse.ok || !giftsResponse.ok) throw new Error('Failed to load dashboard')
        return Promise.all([peopleResponse.json(), giftsResponse.json()])
      })
      .then(([peopleData, giftsData]) => {
        if (signal?.aborted) return
        setPeople(peopleData)
        setGifts(giftsData)
        setLoadError(false)
      })
      .catch((error) => {
        if (signal?.aborted) return
        console.error('Failed to load dashboard:', error)
        setLoadError(true)
      })
      .finally(() => {
        if (!signal?.aborted) setLoading(false)
      })
  }, [yearQuery, user.id])

  useEffect(() => {
    const controller = new AbortController()
    void fetchData(controller.signal)
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void fetchData(controller.signal)
    }
    const handleAccountChange = (event: StorageEvent) => {
      if (event.key !== 'gift-tracker-auth-change') return
      setPeople([])
      setGifts([])
      setLoading(true)
      window.location.replace('/login')
    }
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload()
    }
    window.addEventListener('storage', handleAccountChange)
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('pageshow', handlePageShow)
    return () => {
      controller.abort()
      window.removeEventListener('storage', handleAccountChange)
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('pageshow', handlePageShow)
    }
  }, [fetchData])

  const handleLogout = async () => {
    await fetchForAccount(user.id, '/api/auth/logout', { method: 'POST' })
    setGifts([])
    setPeople([])
    notifyAccountChange()
    window.location.replace('/login')
  }

  const handleDeletePerson = async () => {
    if (!personToDelete) return

    try {
      const res = await fetchForAccount(user.id, `/api/people/${personToDelete.id}${yearQuery}`, { method: 'DELETE' })
      if (!res.ok) {
        const err = await res.json()
        console.error('Delete failed:', err)
        throw new Error(`Failed to delete person: ${err.message || res.statusText}`)
      }
      setPersonToDelete(null)
      void fetchData()
    } catch (error) {
      console.error('Error deleting person:', error)
    }
  }

  const handleDeleteGift = async () => {
    if (!giftToDelete) return

    try {
      await fetchForAccount(user.id, `/api/gifts/${giftToDelete.id}${yearQuery}`, { method: 'DELETE' })
      setGiftToDelete(null)
      void fetchData()
    } catch (error) {
      console.error('Failed to delete gift:', error)
    }
  }

  const handleStatusChange = async (id: string, status: GiftStatus) => {
    try {
      await fetchForAccount(user.id, `/api/gifts/${id}${yearQuery}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      void fetchData()
    } catch (error) {
      console.error('Failed to update gift status:', error)
    }
  }

  // Drag and Drop Handlers
  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string)
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    setActiveId(null)

    if (!over) return

    const giftId = active.id as string
    const overId = over.id as string

    // Find the gift being dragged
    const gift = gifts.find(g => g.id === giftId)
    if (!gift) return

    // Determine target person ID
    let targetPersonId: string | null = null

    // Check if dropped on a person card
    const isPerson = people.find(p => p.id === overId)
    if (isPerson) {
      targetPersonId = isPerson.id
    } else {
      // Check if dropped on another gift
      const overGift = gifts.find(g => g.id === overId)
      if (overGift && overGift.personId) {
        targetPersonId = overGift.personId
      } else {
        return // Invalid drop target
      }
    }

    // Only update if person changed
    if (gift.personId !== targetPersonId) {
      // Optimistic update
      const targetPerson = people.find(person => person.id === targetPersonId) ?? null
      setGifts(prev => prev.map(g =>
        g.id === giftId ? { ...g, personId: targetPersonId, person: targetPerson } : g
      ))

      // Refresh people stats optimistically (simplified) or just wait for fetch
      // We'll trigger a fetch to be safe and accurate

      try {
        await fetchForAccount(user.id, `/api/gifts/${giftId}${yearQuery}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ personId: targetPersonId }),
        })
        void fetchData()
      } catch (error) {
        console.error('Failed to move gift:', error)
        void fetchData()
      }
    }
  }

  const visiblePeople = showPrivate ? people : people.filter(person => !person.privateToUserId)
  const visiblePersonIds = new Set(visiblePeople.map(person => person.id))
  const visibleGifts = showPrivate ? gifts : gifts.filter(gift =>
    gift.personId === null || (visiblePersonIds.has(gift.personId) && !gift.person?.privateToUserId)
  )
  const filteredPersonId = visiblePersonIds.has(filterConfig.personId) ? filterConfig.personId : ''

  const handlePrivateVisibilityChange = (show: boolean) => {
    setShowPrivate(show)
    if (!show && people.some(person => person.id === filterConfig.personId && person.privateToUserId)) {
      setFilterConfig(current => ({ ...current, personId: '' }))
    }
  }

  // Calculate derived stats
  const peopleWithStats = visiblePeople.map(person => {
    const personGifts = visibleGifts.filter(g => g.personId === person.id)
    const { spent, planned } = getGiftValues(personGifts)

    return {
      ...person,
      giftCount: personGifts.length,
      spent,
      planned,
      totalSpent: spent + planned
    }
  })

  const { spent: totalSpentReal, planned: totalPlanned } = getGiftValues(visibleGifts)
  const totalGifts = visibleGifts.length

  // Filter and Sort Gifts
  const filteredGifts = visibleGifts.filter(gift => {
    const matchesSearch = gift.name.toLowerCase().includes(filterConfig.search.toLowerCase()) ||
      (gift.description?.toLowerCase().includes(filterConfig.search.toLowerCase()) ?? false)
    const matchesPerson = filteredPersonId ? gift.personId === filteredPersonId : true
    const matchesStatus = filterConfig.status ? gift.status === filterConfig.status : true
    return matchesSearch && matchesPerson && matchesStatus
  })

  const sortedGifts = [...filteredGifts].sort((a, b) => {
    const { key, direction } = sortConfig
    const aValue = key === 'personName' ? a.person?.name ?? '' : a[key] ?? 0
    const bValue = key === 'personName' ? b.person?.name ?? '' : b[key] ?? 0

    if (aValue < bValue) return direction === 'asc' ? -1 : 1
    if (aValue > bValue) return direction === 'asc' ? 1 : -1
    return 0
  })

  const handleSort = (key: SortKey) => {
    setSortConfig(current => ({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc'
    }))
  }

  const activeGift = activeId ? visibleGifts.find(g => g.id === activeId) : null

  return (
    <div className="min-h-screen bg-gradient-to-b from-red-50 via-white to-green-50 flex flex-col">
      {/* Header */}
      <header className="bg-gradient-to-r from-red-600 to-green-600 shadow-lg sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl sm:text-4xl font-christmas text-white font-bold flex items-center gap-2">
              🎄 Vánoční Dárky 🎁
            </h1>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2 text-sm text-white">
                Rok
                <select
                  value={year}
                  onChange={(event) => router.push(`/?year=${event.target.value}`, { scroll: false })}
                  className="rounded-lg bg-white px-3 py-2 font-semibold text-gray-800"
                >
                  {Array.from({ length: currentYear - FIRST_TRACKING_YEAR + 1 }, (_, index) => {
                    const optionYear = currentYear - index
                    return <option key={optionYear} value={optionYear}>{optionYear}</option>
                  })}
                </select>
              </label>
              <span className="text-sm text-white">{user.name}</span>
              <button
                onClick={handleLogout}
                className="px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-lg transition-colors backdrop-blur-sm text-sm sm:text-base"
              >
                Odhlásit
              </button>
            </div>
          </div>
        </div>
      </header>

      {loading || loadError ? (
        <main className="flex flex-1 items-center justify-center px-4 py-12 text-center">
          {loadError ? (
            <div role="alert">
              <p className="text-red-700">Data pro rok {year} se nepodařilo načíst.</p>
              <button
                type="button"
                onClick={() => {
                  setLoadError(false)
                  setLoading(true)
                  void fetchData()
                }}
                className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-white hover:bg-red-700"
              >
                Zkusit znovu
              </button>
            </div>
          ) : (
            <p role="status" className="text-xl font-christmas text-red-600">Načítání roku {year}… 🎄</p>
          )}
        </main>
      ) : (
        <>
          {/* Stats Bar */}
          <div className="bg-white shadow-md border-b-4 border-red-200 z-10">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center">
                  <p className="text-gray-600 text-sm">Celkem dárků</p>
                  <p className="text-2xl font-bold text-red-600">{totalGifts}</p>
                </div>
                <div className="text-center">
                  <p className="text-gray-600 text-sm">Utraceno / V plánu</p>
                  <div className="flex items-center justify-center gap-2">
                    <span className="text-2xl font-bold text-green-600" suppressHydrationWarning>{formatCurrency(totalSpentReal)}</span>
                    <span className="text-gray-400">/</span>
                    <span className="text-lg font-medium text-gray-500" suppressHydrationWarning>{formatCurrency(totalPlanned)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="bg-white border-b-2 border-gray-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex flex-wrap items-center justify-between gap-x-4">
                <div className="flex flex-1 gap-2 sm:flex-none">
                  <button
                    onClick={() => setView('board')}
                    className={`px-6 py-3 font-medium transition-all flex-1 sm:flex-none text-center ${view === 'board'
                      ? 'text-red-600 border-b-4 border-red-600'
                      : 'text-gray-600 hover:text-red-600'
                      }`}
                  >
                    👥 Přehled
                  </button>
                  <button
                    onClick={() => setView('list')}
                    className={`px-6 py-3 font-medium transition-all flex-1 sm:flex-none text-center ${view === 'list'
                      ? 'text-red-600 border-b-4 border-red-600'
                      : 'text-gray-600 hover:text-red-600'
                      }`}
                  >
                    🎁 Všechny dárky
                  </button>
                </div>
                <label className="flex cursor-pointer items-center gap-2 py-3 text-sm font-medium text-gray-700">
                  <input
                    type="checkbox"
                    checked={showPrivate}
                    disabled={showPersonModal || showGiftModal || !!personToDelete || !!giftToDelete}
                    onChange={(event) => handlePrivateVisibilityChange(event.target.checked)}
                    className="size-4 accent-red-600"
                  />
                  Zobrazit soukromé osoby a dárky
                </label>
              </div>
            </div>
          </div>

          {/* Main Content */}
          <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full">

            {view === 'board' && (
              <div className="h-full">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-2xl font-bold text-gray-800">Dárky podle osob</h2>
                  <button
                    onClick={() => {
                      setEditingPerson(null)
                      setShowPersonModal(true)
                    }}
                    className="px-4 py-2 bg-gradient-to-r from-red-500 to-green-500 text-white rounded-lg hover:from-red-600 hover:to-green-600 transition-all shadow hover:shadow-lg font-medium"
                  >
                    + Přidat osobu
                  </button>
                </div>

                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCorners}
                  onDragStart={handleDragStart}
                  onDragEnd={handleDragEnd}
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
                    {peopleWithStats.map(person => (
                      <PersonCard
                        key={person.id}
                        person={person}
                        gifts={visibleGifts.filter(g => g.personId === person.id)}
                        onEdit={(p) => { setEditingPerson(p); setShowPersonModal(true); }}
                        onDelete={() => setPersonToDelete(person)}
                        onAddGift={(personId) => {
                          setEditingGift(null)
                          setPreselectedPersonId(personId)
                          setShowGiftModal(true)
                        }}
                        onEditGift={(g) => {
                          const fullGift = gifts.find(item => item.id === g.id)
                          if (fullGift) {
                            setEditingGift(fullGift)
                            setShowGiftModal(true)
                          }
                        }}
                      />
                    ))}

                    {peopleWithStats.length === 0 && (
                      <div className="col-span-full text-center py-12 text-gray-500 bg-white rounded-xl border-2 border-dashed border-gray-200">
                        <p className="text-4xl mb-4">👥</p>
                        <p className="text-lg">{showPrivate ? 'Zatím žádné osoby. Přidejte někoho, koho chcete obdarovat!' : 'Žádné sdílené osoby.'}</p>
                      </div>
                    )}
                  </div>

                  <DragOverlay>
                    {activeGift ? (
                      <div className="transform rotate-3 cursor-grabbing">
                        <DraggableGiftItem gift={activeGift} isPrivate={!!activeGift.person?.privateToUserId} onEdit={() => { }} />
                      </div>
                    ) : null}
                  </DragOverlay>
                </DndContext>
              </div>
            )}

            {view === 'list' && (
              <div>
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-2xl font-bold text-gray-800">Seznam všech dárků</h2>
                  <div className="flex gap-2">
                    <div className="bg-gray-100 p-1 rounded-lg flex">
                      <button
                        onClick={() => setListViewMode('grid')}
                        className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${listViewMode === 'grid' ? 'bg-white shadow text-gray-800' : 'text-gray-500 hover:text-gray-700'
                          }`}
                      >
                        Mřížka
                      </button>
                      <button
                        onClick={() => setListViewMode('table')}
                        className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${listViewMode === 'table' ? 'bg-white shadow text-gray-800' : 'text-gray-500 hover:text-gray-700'
                          }`}
                      >
                        Tabulka
                      </button>
                    </div>
                    <button
                      onClick={() => {
                        setEditingGift(null)
                        setPreselectedPersonId(undefined)
                        setShowGiftModal(true)
                      }}
                      className="px-4 py-2 bg-gradient-to-r from-green-500 to-red-500 text-white rounded-lg hover:from-green-600 hover:to-red-600 transition-all shadow hover:shadow-lg font-medium"
                    >
                      + Přidat dárek
                    </button>
                  </div>
                </div>

                {/* Filters */}
                <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 mb-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Hledat</label>
                    <input
                      type="text"
                      value={filterConfig.search}
                      onChange={(e) => setFilterConfig(prev => ({ ...prev, search: e.target.value }))}
                      placeholder="Název, popis..."
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Osoba</label>
                    <select
                      value={filteredPersonId}
                      onChange={(e) => setFilterConfig(prev => ({ ...prev, personId: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                    >
                      <option value="">Všechny osoby</option>
                      {visiblePeople.map(p => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Stav</label>
                    <select
                      value={filterConfig.status}
                      onChange={(e) => setFilterConfig(prev => ({ ...prev, status: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                    >
                      <option value="">Všechny stavy</option>
                      <option value="IDEA">💡 Nápad</option>
                      <option value="ORDERED">📦 Objednáno</option>
                      <option value="RECEIVED">✅ Doručeno</option>
                      <option value="WRAPPED">🎁 Zabaleno</option>
                      <option value="GIVEN">🎉 Předáno</option>
                    </select>
                  </div>
                </div>

                {/* Gifts List */}
                {listViewMode === 'grid' ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {sortedGifts.map(gift => (
                      <GiftCard
                        key={gift.id}
                        gift={gift}
                        onEdit={(g) => { setEditingGift(g); setShowGiftModal(true); }}
                        onDelete={() => setGiftToDelete(gift)}
                        onStatusChange={handleStatusChange}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                    <table className="w-full text-left">
                      <thead className="bg-gray-50 border-b border-gray-200">
                        <tr>
                          <th
                            className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                            onClick={() => handleSort('name')}
                          >
                            Dárek {sortConfig.key === 'name' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                          </th>
                          <th
                            className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                            onClick={() => handleSort('personName')}
                          >
                            Pro koho {sortConfig.key === 'personName' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                          </th>
                          <th
                            className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                            onClick={() => handleSort('price')}
                          >
                            Cena {sortConfig.key === 'price' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                          </th>
                          <th
                            className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                            onClick={() => handleSort('status')}
                          >
                            Stav {sortConfig.key === 'status' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                          </th>
                          <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Akce</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {sortedGifts.map(gift => (
                          <GiftTableRow
                            key={gift.id}
                            gift={gift}
                            onEdit={(g) => { setEditingGift(g); setShowGiftModal(true); }}
                            onDelete={() => setGiftToDelete(gift)}
                            onStatusChange={handleStatusChange}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {visibleGifts.length === 0 && (
                  <div className="text-center py-12 text-gray-500 bg-white rounded-xl border-2 border-dashed border-gray-200">
                    <p className="text-4xl mb-4">🎁</p>
                    <p className="text-lg">{showPrivate ? 'Zatím žádné dárky. Začněte přidávat!' : 'Žádné sdílené dárky.'}</p>
                  </div>
                )}
              </div>
            )}
          </main>

          {/* Person Modal */}
          {showPersonModal && (
            <PersonModal
              accountId={user.id}
              accounts={accounts}
              yearQuery={yearQuery}
              person={editingPerson}
              onClose={() => {
                setShowPersonModal(false)
                setEditingPerson(null)
              }}
              onSave={() => {
                setShowPersonModal(false)
                setEditingPerson(null)
                void fetchData()
              }}
            />
          )}

          {/* Gift Modal */}
          {showGiftModal && (
            <GiftModal
              accountId={user.id}
              yearQuery={yearQuery}
              gift={editingGift}
              people={visiblePeople}
              initialPersonId={preselectedPersonId}
              onClose={() => {
                setShowGiftModal(false)
                setEditingGift(null)
                setPreselectedPersonId(undefined)
              }}
              onSave={() => {
                setShowGiftModal(false)
                setEditingGift(null)
                setPreselectedPersonId(undefined)
                void fetchData()
              }}
            />
          )}

          {/* Confirm Delete Modal */}
          <ConfirmModal
            isOpen={!!personToDelete}
            title="Smazat osobu?"
            message={`Opravdu chcete smazat ${personToDelete?.name}? Tím se smažou i všechny dárky přiřazené k této osobě.`}
            confirmLabel="Smazat"
            isDangerous={true}
            onConfirm={handleDeletePerson}
            onCancel={() => setPersonToDelete(null)}
          />

          {/* Confirm Delete Gift Modal */}
          <ConfirmModal
            isOpen={!!giftToDelete}
            title="Smazat dárek?"
            message={`Opravdu chcete smazat dárek "${giftToDelete?.name}"?`}
            confirmLabel="Smazat"
            isDangerous={true}
            onConfirm={handleDeleteGift}
            onCancel={() => setGiftToDelete(null)}
          />
        </>
      )}
    </div>
  )
}

// Person Modal Component
function PersonModal({
  accountId,
  accounts,
  yearQuery,
  person,
  onClose,
  onSave
}: {
  accountId: string
  accounts: Account[]
  yearQuery: string
  person: PersonWithStats | null
  onClose: () => void
  onSave: () => void
}) {
  const [name, setName] = useState(person?.name || '')
  const [privateToUserId, setPrivateToUserId] = useState(person?.privateToUserId || '')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const url = person ? `/api/people/${person.id}` : '/api/people'
      const method = person ? 'PUT' : 'POST'

      const response = await fetchForAccount(accountId, url + yearQuery, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          privateToUserId: privateToUserId || null,
        }),
      })

      if (!response.ok) throw new Error('Save failed')
      onSave()
    } catch (error) {
      console.error('Failed to save person:', error)
      setError('Osobu se nepodařilo uložit. Zkuste to znovu.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-4">
          {person ? 'Upravit osobu' : 'Přidat osobu'}
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Jméno *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
              placeholder="např. Mamka, Jan, Sára"
            />
          </div>
          <div>
            <label htmlFor="card-visibility" className="block text-sm font-medium text-gray-700 mb-1">Kdo uvidí tuto osobu a její dárky?</label>
            <select
              id="card-visibility"
              value={privateToUserId}
              onChange={(event) => setPrivateToUserId(event.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
            >
              <option value="">Sdílené — oba účty</option>
              {accounts.map(account => <option key={account.id} value={account.id}>{account.id === accountId ? `Jen já (${account.name})` : `Jen ${account.name}`}</option>)}
            </select>
            <p className="mt-2 text-sm text-gray-500">Nastavení platí pro celou kartu včetně všech jejích dárků.</p>
            {privateToUserId && privateToUserId !== accountId && <p className="mt-2 text-sm text-amber-700">Po uložení tuto kartu neuvidíte.</p>}
          </div>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <div className="flex gap-3 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
            >
              Zrušit
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-gradient-to-r from-red-500 to-green-500 text-white rounded-lg hover:from-red-600 hover:to-green-600 transition-all disabled:opacity-50"
            >
              {loading ? 'Ukládám...' : 'Uložit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// Gift Modal Component
function GiftModal({
  accountId,
  yearQuery,
  gift,
  people,
  initialPersonId,
  onClose,
  onSave
}: {
  yearQuery: string
  accountId: string
  gift: GiftWithPerson | null
  people: PersonWithStats[]
  initialPersonId?: string
  onClose: () => void
  onSave: () => void
}) {
  const [name, setName] = useState(gift?.name || '')
  const [description, setDescription] = useState(gift?.description || '')
  const [price, setPrice] = useState(gift?.price?.toString() || '')
  const [status, setStatus] = useState<GiftStatus>(gift?.status || 'IDEA')
  const [url, setUrl] = useState(gift?.url || '')
  const [location, setLocation] = useState(gift?.location || '')
  const [notes, setNotes] = useState(gift?.notes || '')
  const [personId, setPersonId] = useState(gift?.personId || initialPersonId || '')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const endpoint = gift ? `/api/gifts/${gift.id}` : '/api/gifts'
      const method = gift ? 'PUT' : 'POST'

      const response = await fetchForAccount(accountId, endpoint + yearQuery, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description: description || null,
          price: price ? parseFloat(price) : null,
          status,
          url: url || null,
          location: location || null,
          notes: notes || null,
          personId: personId || null, // Allow null for unassigned
        }),
      })

      if (!response.ok) throw new Error('Save failed')
      onSave()
    } catch (error) {
      console.error('Failed to save gift:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 my-8">
        <h2 className="text-2xl font-bold text-gray-800 mb-4">
          {gift ? 'Upravit dárek' : 'Přidat dárek'}
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Název dárku *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              placeholder="např. Svetr, Kniha, Hra"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Pro koho
            </label>
            <select
              value={personId}
              onChange={(e) => setPersonId(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
            >
              <option value="">-- Nezařazeno --</option>
              {people.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Popis
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              rows={2}
              placeholder="Volitelné detaily..."
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Cena (Kč)
              </label>
              <input
                type="number"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                placeholder="0"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Stav
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as GiftStatus)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              >
                <option value="IDEA">💡 Nápad</option>
                <option value="ORDERED">📦 Objednáno</option>
                <option value="RECEIVED">✅ Doručeno</option>
                <option value="WRAPPED">🎁 Zabaleno</option>
                <option value="GIVEN">🎉 Předáno</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Odkaz na produkt
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              placeholder="https://..."
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Poznámky
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              rows={3}
              placeholder="Velikost, barva, kde koupit..."
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Umístění (kde je dárek schovaný)
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              placeholder="např. Ve skříni, V garáži..."
            />
          </div>
          <div className="flex gap-3 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
            >
              Zrušit
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-gradient-to-r from-green-500 to-red-500 text-white rounded-lg hover:from-green-600 hover:to-red-600 transition-all disabled:opacity-50"
            >
              {loading ? 'Ukládám...' : 'Uložit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function GiftTableRow({
  gift,
  onEdit,
  onDelete,
  onStatusChange
}: {
  gift: GiftWithPerson
  onEdit: (gift: GiftWithPerson) => void
  onDelete: () => void
  onStatusChange: (id: string, status: GiftStatus) => void
}) {
  const statusConfig = {
    IDEA: { label: 'Nápad', icon: '💡', color: 'bg-yellow-100 text-yellow-800' },
    ORDERED: { label: 'Objednáno', icon: '📦', color: 'bg-blue-100 text-blue-800' },
    RECEIVED: { label: 'Doručeno', icon: '✅', color: 'bg-green-100 text-green-800' },
    WRAPPED: { label: 'Zabaleno', icon: '🎁', color: 'bg-purple-100 text-purple-800' },
    GIVEN: { label: 'Předáno', icon: '🎉', color: 'bg-gray-100 text-gray-800' },
  }
  const config = statusConfig[gift.status]

  return (
    <tr className="hover:bg-gray-50 transition-colors">
      <td className="px-6 py-4 whitespace-nowrap">
        <div className="font-medium text-gray-900">{gift.name}</div>
        {gift.person?.privateToUserId && <PrivateGiftLabel />}
        {gift.description && <div className="text-sm text-gray-500 truncate max-w-xs">{gift.description}</div>}
      </td>
      {gift.person !== undefined && (
        <td className="px-6 py-4 whitespace-nowrap">
          {gift.person ? (
            <span className="text-sm text-gray-900">{gift.person.name}</span>
          ) : (
            <span className="text-sm text-gray-400 italic">Nezařazeno</span>
          )}
        </td>
      )}
      <td className="px-6 py-4 whitespace-nowrap">
        {gift.price ? (
          <span className="text-sm font-medium text-green-600" suppressHydrationWarning>{formatCurrency(gift.price)}</span>
        ) : (
          <span className="text-sm text-gray-400">-</span>
        )}
      </td>
      <td className="px-6 py-4 whitespace-nowrap">
        <select
          value={gift.status}
          onChange={(e) => onStatusChange(gift.id, e.target.value as GiftStatus)}
          className={`text-xs px-2 py-1 rounded-full border border-gray-200 focus:outline-none focus:ring-2 focus:ring-green-500 ${config.color}`}
        >
          <option value="IDEA">💡 Nápad</option>
          <option value="ORDERED">📦 Objednáno</option>
          <option value="RECEIVED">✅ Doručeno</option>
          <option value="WRAPPED">🎁 Zabaleno</option>
          <option value="GIVEN">🎉 Předáno</option>
        </select>
      </td>
      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
        <div className="flex gap-2">
          <button
            onClick={() => onEdit(gift)}
            className="text-blue-600 hover:text-blue-900"
          >
            Upravit
          </button>
          <button
            onClick={() => {
              onDelete()
            }}
            className="text-red-600 hover:text-red-900"
          >
            Smazat
          </button>
        </div>
      </td>
    </tr>
  )
}

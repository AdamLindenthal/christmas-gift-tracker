'use client'

import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Gift } from '@prisma/client'
import { formatCurrency } from '@/lib/utils'
import PrivateGiftLabel from './PrivateGiftLabel'

interface GiftItemProps {
    gift: Gift
    isPrivate: boolean
}

interface DraggableGiftItemProps extends GiftItemProps {
    onEdit: (gift: Gift) => void
}

const statusConfig = {
    IDEA: { icon: '💡', color: 'bg-yellow-100 text-yellow-800' },
    ORDERED: { icon: '📦', color: 'bg-blue-100 text-blue-800' },
    RECEIVED: { icon: '✅', color: 'bg-green-100 text-green-800' },
    WRAPPED: { icon: '🎁', color: 'bg-purple-100 text-purple-800' },
    GIVEN: { icon: '🎉', color: 'bg-gray-100 text-gray-800' },
}

const rowClassName = 'flex items-center rounded-lg border border-gray-200 bg-white shadow-sm'

function GiftItemDetails({ gift, isPrivate }: GiftItemProps) {
    const config = statusConfig[gift.status]

    return (
        <span className="min-w-0 flex-1">
            <span className="block truncate font-medium text-gray-800">{gift.name}</span>
            {isPrivate && <PrivateGiftLabel />}
            <span className="mt-1 flex items-center gap-2 text-xs text-gray-500">
                {gift.price && (
                    <span className="font-semibold text-green-600">
                        {formatCurrency(gift.price)}
                    </span>
                )}
                <span className={`rounded-full px-1.5 py-0.5 ${config.color}`}>
                    {config.icon}
                </span>
            </span>
        </span>
    )
}

export function GiftItemPreview(props: GiftItemProps) {
    return (
        <div aria-hidden="true" className={`${rowClassName} pointer-events-none rotate-3 p-3`}>
            <GiftItemDetails {...props} />
        </div>
    )
}

export default function DraggableGiftItem({ gift, isPrivate, onEdit }: DraggableGiftItemProps) {
    const {
        attributes,
        listeners,
        setNodeRef,
        setActivatorNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: gift.id, data: { type: 'gift', gift } })

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
    }

    return (
        <div ref={setNodeRef} style={style} className={`${rowClassName} transition-shadow hover:shadow-md`}>
            <button
                type="button"
                aria-label={`Upravit dárek: ${gift.name}`}
                title="Upravit dárek"
                onClick={() => onEdit(gift)}
                className="group flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg p-3 text-left"
            >
                <GiftItemDetails gift={gift} isPrivate={isPrivate} />
                <span aria-hidden="true" className="shrink-0 text-lg text-gray-600 group-hover:text-red-600">
                    ✎
                </span>
            </button>
            <button
                ref={setActivatorNodeRef}
                {...attributes}
                {...listeners}
                type="button"
                aria-label={`Přesunout dárek: ${gift.name}`}
                title="Přesunout dárek"
                className="grid size-11 shrink-0 touch-none cursor-grab select-none place-items-center rounded-lg text-xl text-gray-500 hover:bg-gray-100 active:cursor-grabbing"
            >
                <span aria-hidden="true">⠿</span>
            </button>
        </div>
    )
}

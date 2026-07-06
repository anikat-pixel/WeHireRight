import clsx from 'clsx'
import { STATUS_COLORS, STATUS_LABELS } from '../../lib/constants'
import type { CandidateStatus } from '../../types'

export function StatusBadge({ status }: { status: CandidateStatus }) {
  return (
    <span
      className={clsx(
        'inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize',
        STATUS_COLORS[status]
      )}
    >
      {STATUS_LABELS[status]}
    </span>
  )
}

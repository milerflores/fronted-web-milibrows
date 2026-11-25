import type { AppointmentStatus } from '../../shared/agenda/types'

const statusClasses: Record<AppointmentStatus, string> = {
  confirmada: 'bg-champagne text-[#3D2F0A]',
  completada: 'bg-status-active-bg text-status-active-text',
  cancelada: 'bg-status-inactive-bg text-status-inactive-text',
  'no asistió': 'bg-[#EAE5DF] text-[#57534E]',
}

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap ${statusClasses[status]}`}
    >
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  )
}

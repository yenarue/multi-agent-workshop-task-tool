import type { TaskStatus } from '@prisma/client'
import { cn } from '@/lib/utils'

const labels: Record<TaskStatus, string> = {
  PENDING: '대기',
  IN_PROGRESS: '진행',
  DONE: '완료',
}

const colors: Record<TaskStatus, string> = {
  PENDING: 'bg-gray-100 text-gray-700',
  IN_PROGRESS: 'bg-blue-100 text-blue-700',
  DONE: 'bg-green-100 text-green-700',
}

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  return (
    <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', colors[status])}>
      {labels[status]}
    </span>
  )
}

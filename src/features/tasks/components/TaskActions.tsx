import Link from 'next/link'
import type { TaskStatus } from '@prisma/client'
import { Button } from '@/components/ui/Button'
import { changeTaskStatus, deleteTask } from '@/features/tasks/actions'

const STATUS_LABELS: Record<TaskStatus, string> = {
  PENDING: '대기',
  IN_PROGRESS: '진행',
  DONE: '완료',
}

const ALL_STATUSES: TaskStatus[] = ['PENDING', 'IN_PROGRESS', 'DONE']

type Props = {
  taskId: string
  currentStatus: TaskStatus
  creatorId: string
  assigneeId: string | null
  currentUserId: string
}

export function TaskActions({ taskId, currentStatus, creatorId, assigneeId, currentUserId }: Props) {
  const canModify = creatorId === currentUserId || assigneeId === currentUserId
  const canDelete = creatorId === currentUserId

  return (
    <div className="flex flex-wrap gap-2">
      {canModify &&
        ALL_STATUSES.filter((s) => s !== currentStatus).map((status) => (
          <form key={status} action={changeTaskStatus.bind(null, taskId, status)}>
            <Button type="submit" className="bg-gray-100 text-gray-700 hover:bg-gray-200">
              {STATUS_LABELS[status]}로 변경
            </Button>
          </form>
        ))}
      {canModify && (
        <Link
          href={`/tasks/${taskId}/edit`}
          className="inline-flex items-center justify-center rounded-md border px-4 py-2 text-sm font-medium hover:bg-gray-50"
        >
          수정
        </Link>
      )}
      {canDelete && (
        <form action={deleteTask.bind(null, taskId)}>
          <Button type="submit" className="bg-red-600 hover:bg-red-700">
            삭제
          </Button>
        </form>
      )}
    </div>
  )
}

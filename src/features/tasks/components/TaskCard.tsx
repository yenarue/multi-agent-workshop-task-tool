import Link from 'next/link'
import type { TaskSummary } from '../types'
import { TaskStatusBadge } from './TaskStatusBadge'

export function TaskCard({ task }: { task: TaskSummary }) {
  return (
    <Link href={`/tasks/${task.id}`} className="block rounded-lg border p-4 hover:bg-gray-50">
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium">{task.title}</p>
        <TaskStatusBadge status={task.status} />
      </div>
      <p className="mt-1 text-xs text-gray-500">
        등록자: {task.creator.name ?? task.creator.email}
        {task.assignee && ` · 담당: ${task.assignee.name ?? task.assignee.email}`}
        {' · '}코멘트 {task._count.comments}
      </p>
    </Link>
  )
}

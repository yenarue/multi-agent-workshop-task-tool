import { notFound } from 'next/navigation'
import { getCurrentUser } from '@/features/users/queries'
import { getTaskById } from '@/features/tasks/queries'
import { TaskStatusBadge } from '@/features/tasks/components/TaskStatusBadge'
import { TaskActions } from '@/features/tasks/components/TaskActions'
import { CommentList } from '@/features/tasks/components/CommentList'

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [task, user] = await Promise.all([getTaskById(id), getCurrentUser()])
  if (!task || !user) notFound()

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-8">
      <div>
        <h1 className="text-xl font-bold">{task.title}</h1>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-gray-500">
          <TaskStatusBadge status={task.status} />
          <span>등록자: {task.creator.name ?? task.creator.email}</span>
          {task.assignee && <span>담당: {task.assignee.name ?? task.assignee.email}</span>}
        </div>
      </div>
      {task.description && <p className="whitespace-pre-wrap text-gray-700">{task.description}</p>}
      <TaskActions
        taskId={task.id}
        currentStatus={task.status}
        creatorId={task.creatorId}
        assigneeId={task.assigneeId}
        currentUserId={user.id}
      />
      <hr />
      <CommentList taskId={task.id} comments={task.comments} currentUserId={user.id} />
    </main>
  )
}

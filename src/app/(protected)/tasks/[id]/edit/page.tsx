import { notFound } from 'next/navigation'
import { getCurrentUser, getAllUsers } from '@/features/users/queries'
import { getTaskById } from '@/features/tasks/queries'
import { TaskForm } from '@/features/tasks/components/TaskForm'
import { updateTask } from '@/features/tasks/actions'

export default async function EditTaskPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [task, user, users] = await Promise.all([getTaskById(id), getCurrentUser(), getAllUsers()])
  if (!task || !user) notFound()

  const canEdit = task.creatorId === user.id || task.assigneeId === user.id
  if (!canEdit) notFound()

  return (
    <main className="mx-auto max-w-md space-y-4 p-8">
      <h1 className="text-xl font-bold">Task 수정</h1>
      <TaskForm
        action={updateTask}
        users={users}
        defaultValues={{
          taskId: task.id,
          title: task.title,
          description: task.description ?? undefined,
          assigneeId: task.assigneeId ?? undefined,
        }}
        submitLabel="저장"
      />
    </main>
  )
}

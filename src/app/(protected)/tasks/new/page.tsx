import { getAllUsers } from '@/features/users/queries'
import { TaskForm } from '@/features/tasks/components/TaskForm'
import { createTask } from '@/features/tasks/actions'

export default async function NewTaskPage() {
  const users = await getAllUsers()
  return (
    <main className="mx-auto max-w-md space-y-4 p-8">
      <h1 className="text-xl font-bold">새 Task</h1>
      <TaskForm action={createTask} users={users} submitLabel="만들기" />
    </main>
  )
}

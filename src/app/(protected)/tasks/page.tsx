import Link from 'next/link'
import { getCurrentUser } from '@/features/users/queries'
import { getTaskList } from '@/features/tasks/queries'
import { TaskCard } from '@/features/tasks/components/TaskCard'

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const { tab } = await searchParams
  const user = await getCurrentUser()
  if (!user) return null

  const filter = tab === 'mine' ? 'mine' : 'all'
  const tasks = await getTaskList(filter, user.id)

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Tasks</h1>
        <Link
          href="/tasks/new"
          className="inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          + 새 Task
        </Link>
      </div>
      <div className="flex gap-4 border-b pb-2 text-sm">
        <Link
          href="/tasks"
          className={filter === 'all' ? 'font-semibold text-blue-600' : 'text-gray-500 hover:underline'}
        >
          전체
        </Link>
        <Link
          href="/tasks?tab=mine"
          className={filter === 'mine' ? 'font-semibold text-blue-600' : 'text-gray-500 hover:underline'}
        >
          내 Task
        </Link>
      </div>
      <div className="space-y-2">
        {tasks.length === 0 ? (
          <p className="text-sm text-gray-500">Task가 없습니다.</p>
        ) : (
          tasks.map((task) => <TaskCard key={task.id} task={task} />)
        )}
      </div>
    </main>
  )
}

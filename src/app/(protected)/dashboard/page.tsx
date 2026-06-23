import Link from 'next/link'
import type { TaskStatus } from '@prisma/client'
import { getCurrentUser } from '@/features/users/queries'
import { getDashboardStats } from '@/features/tasks/queries'
import { TaskStatusBadge } from '@/features/tasks/components/TaskStatusBadge'

const STATUS_LABELS: Record<TaskStatus, string> = {
  PENDING: '대기',
  IN_PROGRESS: '진행',
  DONE: '완료',
}

const STATUSES: TaskStatus[] = ['PENDING', 'IN_PROGRESS', 'DONE']

export default async function DashboardPage() {
  const user = await getCurrentUser()
  if (!user) return null

  const { my, all, recentTasks } = await getDashboardStats(user.id)

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-8">
      <h1 className="text-xl font-bold">대시보드</h1>

      <section className="space-y-2">
        <h2 className="font-semibold text-gray-700">내 Task 현황</h2>
        <div className="grid grid-cols-3 gap-3">
          {STATUSES.map((status) => (
            <div key={status} className="rounded-lg border p-4 text-center">
              <p className="text-2xl font-bold">{my[status]}</p>
              <p className="text-sm text-gray-500">{STATUS_LABELS[status]}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold text-gray-700">전체 현황</h2>
        <div className="grid grid-cols-3 gap-3">
          {STATUSES.map((status) => (
            <div key={status} className="rounded-lg border bg-gray-50 p-4 text-center">
              <p className="text-2xl font-bold">{all[status]}</p>
              <p className="text-sm text-gray-500">{STATUS_LABELS[status]}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-gray-700">최근 Task</h2>
          <Link href="/tasks" className="text-sm text-blue-600 hover:underline">
            전체 보기
          </Link>
        </div>
        <div className="space-y-2">
          {recentTasks.length === 0 ? (
            <p className="text-sm text-gray-500">Task가 없습니다.</p>
          ) : (
            recentTasks.map((task) => (
              <Link
                key={task.id}
                href={`/tasks/${task.id}`}
                className="flex items-center justify-between rounded-lg border p-3 hover:bg-gray-50"
              >
                <div>
                  <p className="text-sm font-medium">{task.title}</p>
                  <p className="text-xs text-gray-500">{task.creator.name ?? task.creator.email}</p>
                </div>
                <TaskStatusBadge status={task.status} />
              </Link>
            ))
          )}
        </div>
      </section>
    </main>
  )
}

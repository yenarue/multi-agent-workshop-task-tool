import 'server-only'
import { cache } from 'react'
import { getPrisma } from '@/lib/prisma'
import type { TaskSummary, TaskDetail } from './types'

const userSelect = { id: true, name: true, email: true } as const

type StatusCount = { PENDING: number; IN_PROGRESS: number; DONE: number }

function toStatusCount(stats: { status: string; _count: number }[]): StatusCount {
  return {
    PENDING: stats.find((s) => s.status === 'PENDING')?._count ?? 0,
    IN_PROGRESS: stats.find((s) => s.status === 'IN_PROGRESS')?._count ?? 0,
    DONE: stats.find((s) => s.status === 'DONE')?._count ?? 0,
  }
}

export const getTaskList = cache(
  async (filter: 'all' | 'mine', userId: string): Promise<TaskSummary[]> => {
    const prisma = getPrisma()
    return prisma.task.findMany({
      where:
        filter === 'mine'
          ? { OR: [{ creatorId: userId }, { assigneeId: userId }] }
          : undefined,
      select: {
        id: true,
        title: true,
        status: true,
        createdAt: true,
        creator: { select: userSelect },
        assignee: { select: userSelect },
        _count: { select: { comments: true } },
      },
      orderBy: { createdAt: 'desc' },
    })
  },
)

export const getTaskById = cache(async (id: string): Promise<TaskDetail | null> => {
  const prisma = getPrisma()
  return prisma.task.findUnique({
    where: { id },
    include: {
      creator: { select: userSelect },
      assignee: { select: userSelect },
      comments: {
        include: { author: { select: userSelect } },
        orderBy: { createdAt: 'asc' },
      },
    },
  })
})

export const getDashboardStats = cache(async (userId: string) => {
  const prisma = getPrisma()
  const [myStats, allStats, recentTasks] = await Promise.all([
    prisma.task.groupBy({
      by: ['status'],
      where: { OR: [{ creatorId: userId }, { assigneeId: userId }] },
      _count: true,
    }),
    prisma.task.groupBy({
      by: ['status'],
      _count: true,
    }),
    prisma.task.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        status: true,
        createdAt: true,
        creator: { select: { id: true, name: true, email: true } },
      },
    }),
  ])

  return {
    my: toStatusCount(myStats),
    all: toStatusCount(allStats),
    recentTasks,
  }
})

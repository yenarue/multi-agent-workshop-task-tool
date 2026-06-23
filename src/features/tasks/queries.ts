import 'server-only'
import { cache } from 'react'
import { prisma } from '@/lib/prisma'
import type { TaskSummary, TaskDetail } from './types'

const userSelect = { id: true, name: true, email: true } as const

export const getTaskList = cache(
  async (filter: 'all' | 'mine', userId: string): Promise<TaskSummary[]> => {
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

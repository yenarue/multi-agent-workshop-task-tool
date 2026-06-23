import type { Task, User, Comment } from '@prisma/client'

export type TaskSummary = Pick<Task, 'id' | 'title' | 'status' | 'createdAt'> & {
  creator: Pick<User, 'id' | 'name' | 'email'>
  assignee: Pick<User, 'id' | 'name' | 'email'> | null
  _count: { comments: number }
}

export type TaskDetail = Task & {
  creator: Pick<User, 'id' | 'name' | 'email'>
  assignee: Pick<User, 'id' | 'name' | 'email'> | null
  comments: (Comment & {
    author: Pick<User, 'id' | 'name' | 'email'>
  })[]
}

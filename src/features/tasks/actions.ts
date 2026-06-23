'use server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { getPrisma } from '@/lib/prisma'
import { getCurrentUser } from '@/features/users/queries'
import { taskCreateSchema, taskUpdateSchema, taskStatusSchema } from './validation'
import type { FormState } from '@/lib/forms'

export async function createTask(_prev: FormState, formData: FormData): Promise<FormState> {
  const prisma = getPrisma()
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const parsed = taskCreateSchema.safeParse({
    title: formData.get('title'),
    description: formData.get('description') || undefined,
    assigneeId: formData.get('assigneeId') || undefined,
  })
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors }

  const task = await prisma.task.create({
    data: { ...parsed.data, creatorId: user.id },
  })
  redirect(`/tasks/${task.id}`)
}

export async function updateTask(_prev: FormState, formData: FormData): Promise<FormState> {
  const prisma = getPrisma()
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const taskId = formData.get('taskId') as string
  const task = await prisma.task.findUnique({ where: { id: taskId } })
  if (!task) return { error: 'Task를 찾을 수 없습니다.' }
  if (task.creatorId !== user.id && task.assigneeId !== user.id) {
    return { error: '수정 권한이 없습니다.' }
  }

  const parsed = taskUpdateSchema.safeParse({
    title: formData.get('title'),
    description: formData.get('description') || undefined,
    assigneeId: formData.get('assigneeId') || undefined,
  })
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors }

  await prisma.task.update({ where: { id: taskId }, data: parsed.data })
  revalidatePath(`/tasks/${taskId}`)
  redirect(`/tasks/${taskId}`)
}

export async function deleteTask(taskId: string, _formData: FormData): Promise<void> {
  const prisma = getPrisma()
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const task = await prisma.task.findUnique({ where: { id: taskId } })
  if (!task || task.creatorId !== user.id) return

  await prisma.task.delete({ where: { id: taskId } })
  revalidatePath('/tasks')
  redirect('/tasks')
}

export async function changeTaskStatus(
  taskId: string,
  newStatus: string,
  _formData: FormData,
): Promise<void> {
  const prisma = getPrisma()
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const parsed = taskStatusSchema.safeParse({ status: newStatus })
  if (!parsed.success) return

  const task = await prisma.task.findUnique({ where: { id: taskId } })
  if (!task) return
  if (task.creatorId !== user.id && task.assigneeId !== user.id) return
  if (task.status === parsed.data.status) return

  await prisma.task.update({ where: { id: taskId }, data: { status: parsed.data.status } })
  revalidatePath(`/tasks/${taskId}`)
  revalidatePath('/tasks')
}

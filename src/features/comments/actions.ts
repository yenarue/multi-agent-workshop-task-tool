'use server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { getPrisma } from '@/lib/prisma'
import { getCurrentUser } from '@/features/users/queries'
import type { FormState } from '@/lib/forms'

const commentSchema = z.object({
  body: z.string().trim().min(1, '코멘트를 입력하세요').max(1000, '코멘트는 1000자 이하여야 합니다'),
})

export async function addComment(_prev: FormState, formData: FormData): Promise<FormState> {
  const prisma = getPrisma()
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const taskId = formData.get('taskId') as string
  const parsed = commentSchema.safeParse({ body: formData.get('body') })
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors }

  await prisma.comment.create({
    data: { body: parsed.data.body, taskId, authorId: user.id },
  })
  revalidatePath(`/tasks/${taskId}`)
  return { success: '코멘트가 추가되었습니다.' }
}

export async function deleteComment(
  commentId: string,
  taskId: string,
  _formData: FormData,
): Promise<void> {
  const prisma = getPrisma()
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const comment = await prisma.comment.findUnique({ where: { id: commentId } })
  if (!comment || comment.authorId !== user.id) return

  await prisma.comment.delete({ where: { id: commentId } })
  revalidatePath(`/tasks/${taskId}`)
}

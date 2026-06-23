import { z } from 'zod'

export const taskCreateSchema = z.object({
  title: z.string().trim().min(1, '제목을 입력하세요').max(200, '제목은 200자 이하여야 합니다'),
  description: z.string().trim().max(2000).optional(),
  assigneeId: z
    .string()
    .optional()
    .transform((v) => v || undefined),
})

export const taskUpdateSchema = taskCreateSchema

export const taskStatusSchema = z.object({
  status: z.enum(['PENDING', 'IN_PROGRESS', 'DONE']),
})

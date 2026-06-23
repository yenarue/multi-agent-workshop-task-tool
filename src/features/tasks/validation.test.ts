import { describe, it, expect } from 'vitest'
import { taskCreateSchema, taskStatusSchema } from './validation'

describe('taskCreateSchema', () => {
  it('유효한 Task를 통과시킨다', () => {
    const r = taskCreateSchema.safeParse({ title: '새 Task' })
    expect(r.success).toBe(true)
  })

  it('빈 제목을 거른다', () => {
    const r = taskCreateSchema.safeParse({ title: '' })
    expect(r.success).toBe(false)
  })

  it('공백만 있는 제목을 거른다', () => {
    const r = taskCreateSchema.safeParse({ title: '   ' })
    expect(r.success).toBe(false)
  })

  it('200자 초과 제목을 거른다', () => {
    const r = taskCreateSchema.safeParse({ title: 'a'.repeat(201) })
    expect(r.success).toBe(false)
  })

  it('200자 제목은 통과시킨다', () => {
    const r = taskCreateSchema.safeParse({ title: 'a'.repeat(200) })
    expect(r.success).toBe(true)
  })

  it('빈 assigneeId를 undefined로 변환한다', () => {
    const r = taskCreateSchema.safeParse({ title: '테스트', assigneeId: '' })
    expect(r.success).toBe(true)
    if (r.success) expect(r.data.assigneeId).toBeUndefined()
  })

  it('assigneeId 없이 통과시킨다', () => {
    const r = taskCreateSchema.safeParse({ title: '테스트' })
    expect(r.success).toBe(true)
    if (r.success) expect(r.data.assigneeId).toBeUndefined()
  })
})

describe('taskStatusSchema', () => {
  it('PENDING을 통과시킨다', () => {
    expect(taskStatusSchema.safeParse({ status: 'PENDING' }).success).toBe(true)
  })

  it('IN_PROGRESS를 통과시킨다', () => {
    expect(taskStatusSchema.safeParse({ status: 'IN_PROGRESS' }).success).toBe(true)
  })

  it('DONE을 통과시킨다', () => {
    expect(taskStatusSchema.safeParse({ status: 'DONE' }).success).toBe(true)
  })

  it('유효하지 않은 상태를 거른다', () => {
    expect(taskStatusSchema.safeParse({ status: 'INVALID' }).success).toBe(false)
  })
})

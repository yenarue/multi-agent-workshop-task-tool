# Task & Comment 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Task CRUD + 상태 관리 + 코멘트 기능을 기존 인증 보일러플레이트 위에 구현한다.

**Architecture:** Server Components + Server Actions 패턴을 기존 코드와 동일하게 유지한다. 모든 뮤테이션은 Server Action → `revalidatePath` 로 처리하며, 클라이언트 상태는 최소화한다. 폼은 `useActionState` + `FormState` 패턴을 사용한다.

**Tech Stack:** Next.js 16, Prisma 6 (SQLite), Zod 3, Tailwind CSS 4, Vitest 4, TypeScript 5

## Global Constraints

- `params`, `searchParams`는 Next.js 16에서 `Promise<T>` — 반드시 `await` 해야 한다
- Server Action에 추가 인자를 넘길 때 `.bind(null, arg)` 사용 — 함수 시그니처에 bound arg가 FormData 앞에 온다
- `'server-only'` 임포트는 queries 파일 최상단에 추가한다
- Zod 스키마: `trim()` 먼저, 그 다음 길이 검증
- 권한 체크는 항상 Server Action 내부에서 수행 (UI 체크는 UX 보조용)
- 커밋 메시지 접두사: `feat:` / `test:` / `chore:`

---

## 파일 맵

| 파일 | 작업 |
|---|---|
| `prisma/schema.prisma` | MODIFY — Task, Comment 모델 추가, User 관계 추가 |
| `prisma/seed.ts` | MODIFY — 데모 Task 추가 |
| `src/features/tasks/validation.ts` | CREATE — Zod 스키마 |
| `src/features/tasks/validation.test.ts` | CREATE — 유닛 테스트 |
| `src/features/tasks/types.ts` | CREATE — TaskSummary, TaskDetail 타입 |
| `src/features/tasks/queries.ts` | CREATE — getTaskList, getTaskById |
| `src/features/users/queries.ts` | MODIFY — getAllUsers 추가 |
| `src/features/tasks/actions.ts` | CREATE — createTask, updateTask, deleteTask, changeTaskStatus |
| `src/features/comments/actions.ts` | CREATE — addComment, deleteComment |
| `src/features/tasks/components/TaskStatusBadge.tsx` | CREATE — 상태 배지 |
| `src/features/tasks/components/TaskCard.tsx` | CREATE — 목록 카드 |
| `src/app/(protected)/tasks/page.tsx` | CREATE — Task 목록 (탭) |
| `src/app/(protected)/layout.tsx` | MODIFY — Tasks 내비 링크 추가 |
| `src/features/tasks/components/TaskForm.tsx` | CREATE — 생성/수정 공용 폼 |
| `src/app/(protected)/tasks/new/page.tsx` | CREATE — 생성 페이지 |
| `src/features/tasks/components/TaskActions.tsx` | CREATE — 상태변경·삭제 버튼 |
| `src/features/tasks/components/CommentList.tsx` | CREATE — 코멘트 섹션 |
| `src/app/(protected)/tasks/[id]/page.tsx` | CREATE — 상세 페이지 |
| `src/app/(protected)/tasks/[id]/edit/page.tsx` | CREATE — 수정 페이지 |
| `src/features/tasks/queries.ts` | MODIFY — getDashboardStats 추가 (Task 9) |
| `src/app/(protected)/dashboard/page.tsx` | MODIFY — 통계 + 최근 Task 표시 (Task 9) |

---

## Task 1: DB 스키마 마이그레이션 + 시드

**Files:**
- Modify: `prisma/schema.prisma`
- Modify: `prisma/seed.ts`

**Interfaces:**
- Produces: `Task`, `Comment`, `TaskStatus` — Prisma Client 타입으로 모든 후속 Task에서 사용

- [ ] **Step 1: schema.prisma 수정**

`prisma/schema.prisma`를 다음으로 교체한다:

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

model User {
  id           String   @id @default(cuid())
  email        String   @unique
  passwordHash String
  name         String?
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  createdTasks  Task[]    @relation("CreatedTasks")
  assignedTasks Task[]    @relation("AssignedTasks")
  comments      Comment[]
}

model Task {
  id          String     @id @default(cuid())
  title       String
  description String?
  status      TaskStatus @default(PENDING)
  creatorId   String
  assigneeId  String?
  createdAt   DateTime   @default(now())
  updatedAt   DateTime   @updatedAt

  creator  User      @relation("CreatedTasks",  fields: [creatorId],  references: [id])
  assignee User?     @relation("AssignedTasks", fields: [assigneeId], references: [id])
  comments Comment[]
}

enum TaskStatus {
  PENDING
  IN_PROGRESS
  DONE
}

model Comment {
  id        String   @id @default(cuid())
  body      String
  taskId    String
  authorId  String
  createdAt DateTime @default(now())

  task   Task @relation(fields: [taskId],   references: [id], onDelete: Cascade)
  author User @relation(fields: [authorId], references: [id])
}
```

- [ ] **Step 2: 마이그레이션 실행**

```bash
npx prisma migrate dev --name add-task-comment
```

Expected output: `Your database is now in sync with your schema.`

- [ ] **Step 3: Prisma Client 재생성 확인**

마이그레이션 실행 시 자동 재생성되지만, 다음으로 확인:

```bash
npx prisma generate
```

Expected output: `Generated Prisma Client`

- [ ] **Step 4: seed.ts 수정**

`prisma/seed.ts`를 다음으로 교체한다:

```typescript
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  const passwordHash = await bcrypt.hash('password123', 10)
  const demo = await prisma.user.upsert({
    where: { email: 'demo@example.com' },
    update: {},
    create: { email: 'demo@example.com', name: '데모 유저', passwordHash },
  })
  console.log('✅ 데모 유저 준비 완료: demo@example.com / password123')

  await prisma.task.deleteMany({ where: { creatorId: demo.id } })
  await prisma.task.createMany({
    data: [
      { title: '기획서 작성', description: '다음 분기 기획서를 작성한다', status: 'PENDING', creatorId: demo.id },
      { title: '개발 환경 구성', status: 'IN_PROGRESS', creatorId: demo.id, assigneeId: demo.id },
      { title: '디자인 검토', status: 'DONE', creatorId: demo.id },
    ],
  })
  console.log('✅ 데모 Task 3개 준비 완료')
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e)
    await prisma.$disconnect()
    process.exit(1)
  })
```

- [ ] **Step 5: 시드 실행**

```bash
npm run db:seed
```

Expected output:
```
✅ 데모 유저 준비 완료: demo@example.com / password123
✅ 데모 Task 3개 준비 완료
```

- [ ] **Step 6: 커밋**

```bash
git add prisma/schema.prisma prisma/seed.ts prisma/migrations/
git commit -m "feat: add Task and Comment models to schema"
```

---

## Task 2: Task 유효성 검사 + 타입

**Files:**
- Create: `src/features/tasks/validation.ts`
- Create: `src/features/tasks/validation.test.ts`
- Create: `src/features/tasks/types.ts`

**Interfaces:**
- Produces:
  - `taskCreateSchema` — `{ title: string, description?: string, assigneeId?: string }`
  - `taskUpdateSchema` — taskCreateSchema와 동일
  - `taskStatusSchema` — `{ status: 'PENDING' | 'IN_PROGRESS' | 'DONE' }`
  - `TaskSummary` — 목록 페이지용 타입
  - `TaskDetail` — 상세 페이지용 타입 (comments 포함)

- [ ] **Step 1: 테스트 파일 작성**

`src/features/tasks/validation.test.ts` 를 생성한다:

```typescript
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
```

- [ ] **Step 2: 테스트 실행 — 실패 확인**

```bash
npm test -- validation.test
```

Expected: FAIL — `Cannot find module './validation'`

- [ ] **Step 3: validation.ts 구현**

`src/features/tasks/validation.ts` 를 생성한다:

```typescript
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
```

- [ ] **Step 4: 테스트 실행 — 통과 확인**

```bash
npm test -- validation.test
```

Expected: PASS — 9 tests passed

- [ ] **Step 5: types.ts 생성**

`src/features/tasks/types.ts` 를 생성한다:

```typescript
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
```

- [ ] **Step 6: 커밋**

```bash
git add src/features/tasks/
git commit -m "feat: add task validation schemas and types"
```

---

## Task 3: Task 쿼리 + getAllUsers

**Files:**
- Create: `src/features/tasks/queries.ts`
- Modify: `src/features/users/queries.ts`

**Interfaces:**
- Consumes: `TaskSummary`, `TaskDetail` from `./types`
- Produces:
  - `getTaskList(filter: 'all' | 'mine', userId: string): Promise<TaskSummary[]>`
  - `getTaskById(id: string): Promise<TaskDetail | null>`
  - `getAllUsers(): Promise<{ id: string; name: string | null; email: string }[]>` — Task 생성/수정 폼의 담당자 선택용

- [ ] **Step 1: tasks/queries.ts 생성**

`src/features/tasks/queries.ts` 를 생성한다:

```typescript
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
```

- [ ] **Step 2: users/queries.ts 에 getAllUsers 추가**

`src/features/users/queries.ts` 의 기존 내용에 `getAllUsers` 를 추가한다:

```typescript
import 'server-only'
import { cache } from 'react'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/features/auth/session'

export const getCurrentUser = cache(async () => {
  const session = await getSession()
  if (!session) return null
  return prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, name: true, createdAt: true },
  })
})

export const getAllUsers = cache(async () => {
  return prisma.user.findMany({
    select: { id: true, name: true, email: true },
    orderBy: { name: 'asc' },
  })
})
```

- [ ] **Step 3: 타입 체크**

```bash
npx tsc --noEmit
```

Expected: 에러 없음

- [ ] **Step 4: 커밋**

```bash
git add src/features/tasks/queries.ts src/features/users/queries.ts
git commit -m "feat: add task and user queries"
```

---

## Task 4: Server Actions (Task + Comment)

**Files:**
- Create: `src/features/tasks/actions.ts`
- Create: `src/features/comments/actions.ts`

**Interfaces:**
- Consumes:
  - `taskCreateSchema`, `taskUpdateSchema`, `taskStatusSchema` from `./validation`
  - `getCurrentUser` from `@/features/users/queries`
  - `FormState` from `@/lib/forms`
- Produces:
  - `createTask(_prev: FormState, formData: FormData): Promise<FormState>` — 생성 후 `/tasks/[id]` 로 redirect
  - `updateTask(_prev: FormState, formData: FormData): Promise<FormState>` — 수정 후 `/tasks/[id]` 로 redirect. FormData에 `taskId` hidden 필드 포함
  - `deleteTask(taskId: string, _formData: FormData): Promise<void>` — 삭제 후 `/tasks` 로 redirect
  - `changeTaskStatus(taskId: string, newStatus: string, _formData: FormData): Promise<void>`
  - `addComment(_prev: FormState, formData: FormData): Promise<FormState>` — FormData에 `taskId` hidden 필드 포함
  - `deleteComment(commentId: string, taskId: string, _formData: FormData): Promise<void>`

- [ ] **Step 1: tasks/actions.ts 생성**

`src/features/tasks/actions.ts` 를 생성한다:

```typescript
'use server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/features/users/queries'
import { taskCreateSchema, taskUpdateSchema, taskStatusSchema } from './validation'
import type { FormState } from '@/lib/forms'

export async function createTask(_prev: FormState, formData: FormData): Promise<FormState> {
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
```

- [ ] **Step 2: comments/actions.ts 생성**

`src/features/comments/actions.ts` 를 생성한다:

```typescript
'use server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/features/users/queries'
import type { FormState } from '@/lib/forms'

const commentSchema = z.object({
  body: z.string().trim().min(1, '코멘트를 입력하세요').max(1000, '코멘트는 1000자 이하여야 합니다'),
})

export async function addComment(_prev: FormState, formData: FormData): Promise<FormState> {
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
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const comment = await prisma.comment.findUnique({ where: { id: commentId } })
  if (!comment || comment.authorId !== user.id) return

  await prisma.comment.delete({ where: { id: commentId } })
  revalidatePath(`/tasks/${taskId}`)
}
```

- [ ] **Step 3: 타입 체크**

```bash
npx tsc --noEmit
```

Expected: 에러 없음

- [ ] **Step 4: 커밋**

```bash
git add src/features/tasks/actions.ts src/features/comments/
git commit -m "feat: add task and comment server actions"
```

---

## Task 5: Task 목록 페이지

**Files:**
- Create: `src/features/tasks/components/TaskStatusBadge.tsx`
- Create: `src/features/tasks/components/TaskCard.tsx`
- Create: `src/app/(protected)/tasks/page.tsx`
- Modify: `src/app/(protected)/layout.tsx`

**Interfaces:**
- Consumes:
  - `getTaskList(filter, userId)` from `@/features/tasks/queries`
  - `getCurrentUser()` from `@/features/users/queries`
  - `TaskSummary` from `@/features/tasks/types`
- Produces: `/tasks` 라우트 — 전체/내 Task 탭, TaskCard 목록

- [ ] **Step 1: TaskStatusBadge 컴포넌트 생성**

`src/features/tasks/components/TaskStatusBadge.tsx` 를 생성한다:

```tsx
import type { TaskStatus } from '@prisma/client'
import { cn } from '@/lib/utils'

const labels: Record<TaskStatus, string> = {
  PENDING: '대기',
  IN_PROGRESS: '진행',
  DONE: '완료',
}

const colors: Record<TaskStatus, string> = {
  PENDING: 'bg-gray-100 text-gray-700',
  IN_PROGRESS: 'bg-blue-100 text-blue-700',
  DONE: 'bg-green-100 text-green-700',
}

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  return (
    <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', colors[status])}>
      {labels[status]}
    </span>
  )
}
```

- [ ] **Step 2: TaskCard 컴포넌트 생성**

`src/features/tasks/components/TaskCard.tsx` 를 생성한다:

```tsx
import Link from 'next/link'
import type { TaskSummary } from '../types'
import { TaskStatusBadge } from './TaskStatusBadge'

export function TaskCard({ task }: { task: TaskSummary }) {
  return (
    <Link href={`/tasks/${task.id}`} className="block rounded-lg border p-4 hover:bg-gray-50">
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium">{task.title}</p>
        <TaskStatusBadge status={task.status} />
      </div>
      <p className="mt-1 text-xs text-gray-500">
        등록자: {task.creator.name ?? task.creator.email}
        {task.assignee && ` · 담당: ${task.assignee.name ?? task.assignee.email}`}
        {' · '}코멘트 {task._count.comments}
      </p>
    </Link>
  )
}
```

- [ ] **Step 3: Task 목록 페이지 생성**

`src/app/(protected)/tasks/page.tsx` 를 생성한다:

```tsx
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
```

- [ ] **Step 4: layout.tsx 에 Tasks 링크 추가**

`src/app/(protected)/layout.tsx` 에서 내비게이션에 Tasks 링크를 추가한다. 기존 `<Link href="/dashboard">` 다음 줄에 추가:

```tsx
// 변경 전 (기존 코드):
<div className="flex gap-4 text-sm">
  <Link href="/dashboard" className="font-medium hover:underline">
    대시보드
  </Link>
  <Link href="/settings" className="font-medium hover:underline">
    설정
  </Link>
</div>

// 변경 후:
<div className="flex gap-4 text-sm">
  <Link href="/dashboard" className="font-medium hover:underline">
    대시보드
  </Link>
  <Link href="/tasks" className="font-medium hover:underline">
    Tasks
  </Link>
  <Link href="/settings" className="font-medium hover:underline">
    설정
  </Link>
</div>
```

- [ ] **Step 5: 타입 체크**

```bash
npx tsc --noEmit
```

Expected: 에러 없음

- [ ] **Step 6: 커밋**

```bash
git add src/features/tasks/components/TaskStatusBadge.tsx src/features/tasks/components/TaskCard.tsx src/app/\(protected\)/tasks/page.tsx src/app/\(protected\)/layout.tsx
git commit -m "feat: add task list page with tab navigation"
```

---

## Task 6: Task 생성 페이지

**Files:**
- Create: `src/features/tasks/components/TaskForm.tsx`
- Create: `src/app/(protected)/tasks/new/page.tsx`

**Interfaces:**
- Consumes:
  - `createTask` from `@/features/tasks/actions`
  - `getAllUsers()` from `@/features/users/queries`
  - `FormState` from `@/lib/forms`
- Produces: `/tasks/new` 라우트 — 제목·설명·담당자(선택) 입력 폼

- [ ] **Step 1: TaskForm 컴포넌트 생성**

`src/features/tasks/components/TaskForm.tsx` 를 생성한다:

```tsx
'use client'
import { useActionState } from 'react'
import type { FormState } from '@/lib/forms'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Label } from '@/components/ui/Label'
import { FieldError } from '@/components/ui/FieldError'

type User = { id: string; name: string | null; email: string }

type Props = {
  action: (state: FormState, formData: FormData) => Promise<FormState>
  defaultValues?: {
    taskId?: string
    title?: string
    description?: string
    assigneeId?: string
  }
  users: User[]
  submitLabel?: string
}

export function TaskForm({ action, defaultValues, users, submitLabel = '저장' }: Props) {
  const [state, formAction, pending] = useActionState(action, undefined)
  return (
    <form action={formAction} className="space-y-4">
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      {defaultValues?.taskId && (
        <input type="hidden" name="taskId" value={defaultValues.taskId} />
      )}
      <div>
        <Label htmlFor="title">제목 *</Label>
        <Input id="title" name="title" required defaultValue={defaultValues?.title} />
        <FieldError messages={state?.fieldErrors?.title} />
      </div>
      <div>
        <Label htmlFor="description">설명</Label>
        <textarea
          id="description"
          name="description"
          rows={4}
          defaultValue={defaultValues?.description}
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        />
      </div>
      <div>
        <Label htmlFor="assigneeId">담당자</Label>
        <select
          id="assigneeId"
          name="assigneeId"
          defaultValue={defaultValues?.assigneeId ?? ''}
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        >
          <option value="">없음</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name ?? u.email}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? '저장 중...' : submitLabel}
      </Button>
    </form>
  )
}
```

- [ ] **Step 2: 생성 페이지 생성**

`src/app/(protected)/tasks/new/page.tsx` 를 생성한다:

```tsx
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
```

- [ ] **Step 3: 타입 체크**

```bash
npx tsc --noEmit
```

Expected: 에러 없음

- [ ] **Step 4: 커밋**

```bash
git add src/features/tasks/components/TaskForm.tsx src/app/\(protected\)/tasks/new/
git commit -m "feat: add task creation page"
```

---

## Task 7: Task 상세 페이지

**Files:**
- Create: `src/features/tasks/components/TaskActions.tsx`
- Create: `src/features/tasks/components/CommentList.tsx`
- Create: `src/app/(protected)/tasks/[id]/page.tsx`

**Interfaces:**
- Consumes:
  - `getTaskById(id)` from `@/features/tasks/queries`
  - `getCurrentUser()` from `@/features/users/queries`
  - `deleteTask`, `changeTaskStatus` from `@/features/tasks/actions`
  - `addComment`, `deleteComment` from `@/features/comments/actions`
  - `TaskDetail` from `@/features/tasks/types`
- Produces: `/tasks/[id]` 라우트 — Task 정보, 상태 변경·삭제 버튼, 코멘트 스레드

- [ ] **Step 1: TaskActions 컴포넌트 생성**

`src/features/tasks/components/TaskActions.tsx` 를 생성한다. 이 컴포넌트는 Server Component이다 (`'use client'` 없음):

```tsx
import Link from 'next/link'
import type { TaskStatus } from '@prisma/client'
import { Button } from '@/components/ui/Button'
import { changeTaskStatus, deleteTask } from '@/features/tasks/actions'

const STATUS_LABELS: Record<TaskStatus, string> = {
  PENDING: '대기',
  IN_PROGRESS: '진행',
  DONE: '완료',
}

const ALL_STATUSES: TaskStatus[] = ['PENDING', 'IN_PROGRESS', 'DONE']

type Props = {
  taskId: string
  currentStatus: TaskStatus
  creatorId: string
  assigneeId: string | null
  currentUserId: string
}

export function TaskActions({ taskId, currentStatus, creatorId, assigneeId, currentUserId }: Props) {
  const canModify = creatorId === currentUserId || assigneeId === currentUserId
  const canDelete = creatorId === currentUserId

  return (
    <div className="flex flex-wrap gap-2">
      {canModify &&
        ALL_STATUSES.filter((s) => s !== currentStatus).map((status) => (
          <form key={status} action={changeTaskStatus.bind(null, taskId, status)}>
            <Button type="submit" className="bg-gray-100 text-gray-700 hover:bg-gray-200">
              {STATUS_LABELS[status]}로 변경
            </Button>
          </form>
        ))}
      {canModify && (
        <Link
          href={`/tasks/${taskId}/edit`}
          className="inline-flex items-center justify-center rounded-md border px-4 py-2 text-sm font-medium hover:bg-gray-50"
        >
          수정
        </Link>
      )}
      {canDelete && (
        <form action={deleteTask.bind(null, taskId)}>
          <Button type="submit" className="bg-red-600 hover:bg-red-700">
            삭제
          </Button>
        </form>
      )}
    </div>
  )
}
```

- [ ] **Step 2: CommentList 컴포넌트 생성**

`src/features/tasks/components/CommentList.tsx` 를 생성한다:

```tsx
'use client'
import { useActionState } from 'react'
import { addComment, deleteComment } from '@/features/comments/actions'
import type { TaskDetail } from '@/features/tasks/types'
import { Button } from '@/components/ui/Button'
import { FieldError } from '@/components/ui/FieldError'

type Comment = TaskDetail['comments'][number]

type Props = {
  taskId: string
  comments: Comment[]
  currentUserId: string
}

export function CommentList({ taskId, comments, currentUserId }: Props) {
  const [state, formAction, pending] = useActionState(addComment, undefined)

  return (
    <section className="space-y-4">
      <h2 className="font-semibold">코멘트 ({comments.length})</h2>
      <div className="space-y-3">
        {comments.map((comment) => (
          <div key={comment.id} className="rounded-md border p-3 text-sm">
            <div className="mb-1 flex items-center justify-between">
              <span className="font-medium">{comment.author.name ?? comment.author.email}</span>
              <span className="text-xs text-gray-400">
                {new Date(comment.createdAt).toLocaleDateString('ko-KR')}
              </span>
            </div>
            <p className="whitespace-pre-wrap text-gray-700">{comment.body}</p>
            {comment.authorId === currentUserId && (
              <form action={deleteComment.bind(null, comment.id, taskId)} className="mt-1">
                <button type="submit" className="text-xs text-red-500 hover:underline">
                  삭제
                </button>
              </form>
            )}
          </div>
        ))}
      </div>
      <form action={formAction} className="space-y-2">
        <input type="hidden" name="taskId" value={taskId} />
        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
        {state?.success && <p className="text-sm text-green-600">{state.success}</p>}
        <textarea
          name="body"
          rows={3}
          placeholder="코멘트를 입력하세요..."
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        />
        <FieldError messages={state?.fieldErrors?.body} />
        <Button type="submit" disabled={pending}>
          {pending ? '등록 중...' : '코멘트 추가'}
        </Button>
      </form>
    </section>
  )
}
```

- [ ] **Step 3: Task 상세 페이지 생성**

`src/app/(protected)/tasks/[id]/page.tsx` 를 생성한다:

```tsx
import { notFound } from 'next/navigation'
import { getCurrentUser } from '@/features/users/queries'
import { getTaskById } from '@/features/tasks/queries'
import { TaskStatusBadge } from '@/features/tasks/components/TaskStatusBadge'
import { TaskActions } from '@/features/tasks/components/TaskActions'
import { CommentList } from '@/features/tasks/components/CommentList'

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [task, user] = await Promise.all([getTaskById(id), getCurrentUser()])
  if (!task || !user) notFound()

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-8">
      <div>
        <h1 className="text-xl font-bold">{task.title}</h1>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-gray-500">
          <TaskStatusBadge status={task.status} />
          <span>등록자: {task.creator.name ?? task.creator.email}</span>
          {task.assignee && <span>담당: {task.assignee.name ?? task.assignee.email}</span>}
        </div>
      </div>
      {task.description && (
        <p className="whitespace-pre-wrap text-gray-700">{task.description}</p>
      )}
      <TaskActions
        taskId={task.id}
        currentStatus={task.status}
        creatorId={task.creatorId}
        assigneeId={task.assigneeId}
        currentUserId={user.id}
      />
      <hr />
      <CommentList taskId={task.id} comments={task.comments} currentUserId={user.id} />
    </main>
  )
}
```

- [ ] **Step 4: 타입 체크**

```bash
npx tsc --noEmit
```

Expected: 에러 없음

- [ ] **Step 5: 커밋**

```bash
git add src/features/tasks/components/TaskActions.tsx src/features/tasks/components/CommentList.tsx src/app/\(protected\)/tasks/\[id\]/page.tsx
git commit -m "feat: add task detail page with comments"
```

---

## Task 8: Task 수정 페이지

**Files:**
- Create: `src/app/(protected)/tasks/[id]/edit/page.tsx`

**Interfaces:**
- Consumes:
  - `getTaskById(id)` from `@/features/tasks/queries`
  - `getCurrentUser()` from `@/features/users/queries`
  - `getAllUsers()` from `@/features/users/queries`
  - `updateTask` from `@/features/tasks/actions`
  - `TaskForm` from `@/features/tasks/components/TaskForm`
- Produces: `/tasks/[id]/edit` 라우트 — 기존 값으로 채워진 수정 폼. 권한 없는 유저는 notFound

- [ ] **Step 1: 수정 페이지 생성**

`src/app/(protected)/tasks/[id]/edit/page.tsx` 를 생성한다:

```tsx
import { notFound } from 'next/navigation'
import { getCurrentUser, getAllUsers } from '@/features/users/queries'
import { getTaskById } from '@/features/tasks/queries'
import { TaskForm } from '@/features/tasks/components/TaskForm'
import { updateTask } from '@/features/tasks/actions'

export default async function EditTaskPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [task, user, users] = await Promise.all([getTaskById(id), getCurrentUser(), getAllUsers()])
  if (!task || !user) notFound()

  const canEdit = task.creatorId === user.id || task.assigneeId === user.id
  if (!canEdit) notFound()

  return (
    <main className="mx-auto max-w-md space-y-4 p-8">
      <h1 className="text-xl font-bold">Task 수정</h1>
      <TaskForm
        action={updateTask}
        users={users}
        defaultValues={{
          taskId: task.id,
          title: task.title,
          description: task.description ?? undefined,
          assigneeId: task.assigneeId ?? undefined,
        }}
        submitLabel="저장"
      />
    </main>
  )
}
```

- [ ] **Step 2: 전체 테스트 실행**

```bash
npm test
```

Expected: PASS — 전체 테스트 통과 (validation tests 포함)

- [ ] **Step 3: 타입 체크**

```bash
npx tsc --noEmit
```

Expected: 에러 없음

- [ ] **Step 4: 빌드 확인**

```bash
npm run build
```

Expected: `✓ Compiled successfully`

- [ ] **Step 5: 커밋**

```bash
git add src/app/\(protected\)/tasks/\[id\]/edit/
git commit -m "feat: add task edit page"
```

---

## Task 9: 대시보드 개선

**의존성:** Task 3 (queries.ts 존재), Task 5 (TaskStatusBadge 존재) 이후 실행

**Files:**
- Modify: `src/features/tasks/queries.ts`
- Modify: `src/app/(protected)/dashboard/page.tsx`

**Interfaces:**
- Consumes:
  - `prisma` from `@/lib/prisma`
  - `TaskStatusBadge` from `@/features/tasks/components/TaskStatusBadge`
  - `getCurrentUser()` from `@/features/users/queries`
- Produces:
  - `getDashboardStats(userId: string): Promise<{ my: StatusCount, all: StatusCount, recentTasks: RecentTask[] }>`
  - `StatusCount = { PENDING: number, IN_PROGRESS: number, DONE: number }`
  - `RecentTask = { id, title, status, createdAt, creator: { id, name, email } }`

- [ ] **Step 1: getDashboardStats 쿼리 추가**

`src/features/tasks/queries.ts` 에 다음을 추가한다 (기존 내용은 유지):

```typescript
type StatusCount = { PENDING: number; IN_PROGRESS: number; DONE: number }

function toStatusCount(stats: { status: string; _count: number }[]): StatusCount {
  return {
    PENDING: stats.find((s) => s.status === 'PENDING')?._count ?? 0,
    IN_PROGRESS: stats.find((s) => s.status === 'IN_PROGRESS')?._count ?? 0,
    DONE: stats.find((s) => s.status === 'DONE')?._count ?? 0,
  }
}

export const getDashboardStats = cache(async (userId: string) => {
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
```

- [ ] **Step 2: 대시보드 페이지 교체**

`src/app/(protected)/dashboard/page.tsx` 를 다음으로 교체한다:

```tsx
import Link from 'next/link'
import { getCurrentUser } from '@/features/users/queries'
import { getDashboardStats } from '@/features/tasks/queries'
import { TaskStatusBadge } from '@/features/tasks/components/TaskStatusBadge'
import type { TaskStatus } from '@prisma/client'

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
                  <p className="text-xs text-gray-500">
                    {task.creator.name ?? task.creator.email}
                  </p>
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
```

- [ ] **Step 3: 타입 체크**

```bash
npx tsc --noEmit
```

Expected: 에러 없음

- [ ] **Step 4: 커밋**

```bash
git add src/features/tasks/queries.ts src/app/\(protected\)/dashboard/page.tsx
git commit -m "feat: update dashboard with task stats and recent list"
```

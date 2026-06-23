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
      {defaultValues?.taskId && <input type="hidden" name="taskId" value={defaultValues.taskId} />}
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

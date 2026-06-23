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

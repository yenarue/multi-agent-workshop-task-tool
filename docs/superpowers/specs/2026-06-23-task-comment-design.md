# Task & Comment 기능 설계

**날짜:** 2026-06-23
**범위:** Task CRUD + 상태 관리 + 코멘트 + 등록자/담당자 권한

---

## 1. 데이터 모델

`prisma/schema.prisma`에 다음 모델을 추가한다.

```prisma
model Task {
  id          String     @id @default(cuid())
  title       String
  description String?
  status      TaskStatus @default(PENDING)
  creatorId   String
  assigneeId  String?
  createdAt   DateTime   @default(now())
  updatedAt   DateTime   @updatedAt

  creator   User      @relation("CreatedTasks",  fields: [creatorId],  references: [id])
  assignee  User?     @relation("AssignedTasks", fields: [assigneeId], references: [id])
  comments  Comment[]
}

enum TaskStatus {
  PENDING      // 대기
  IN_PROGRESS  // 진행
  DONE         // 완료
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

`User` 모델에 relation 필드를 추가한다.

```prisma
model User {
  // ...기존 필드...
  createdTasks  Task[]    @relation("CreatedTasks")
  assignedTasks Task[]    @relation("AssignedTasks")
  comments      Comment[]
}
```

**설계 결정:**
- SQLite는 native enum 미지원 — Prisma 레벨 enum 사용 (string으로 저장)
- `onDelete: Cascade` — Task 삭제 시 하위 Comment 자동 삭제
- `assigneeId`는 optional — Task 생성 후 나중에 지정 가능

---

## 2. 라우팅

모든 경로는 기존 `(protected)` route group 하위에 위치한다 (인증 가드 자동 적용).

```
src/app/(protected)/tasks/
├── page.tsx            # 목록 (전체 탭 + 내 Task 탭)
├── new/page.tsx        # Task 생성 폼
└── [id]/
    ├── page.tsx        # Task 상세 + 코멘트
    └── edit/page.tsx   # Task 수정 폼
```

**탭 전환:** URL 쿼리 파라미터 `?tab=mine` 사용. 서버에서 필터링하므로 클라이언트 상태 불필요.

---

## 3. 권한

| 액션 | 조건 |
|---|---|
| Task 조회 | 모든 로그인 사용자 |
| Task 생성 | 모든 로그인 사용자 |
| Task 수정 (제목·설명·담당자) | 등록자 또는 담당자 |
| Task 삭제 | 등록자만 |
| 상태 변경 | 등록자 또는 담당자 |
| 코멘트 작성 | 모든 로그인 사용자 |
| 코멘트 삭제 | 코멘트 작성자만 |

권한 체크는 Server Action 내부에서 수행한다. UI의 버튼 노출 여부는 UX용 보조 수단이며, 서버 체크가 항상 우선한다.

---

## 4. 상태 전이

```
PENDING ⇌ IN_PROGRESS ⇌ DONE  (임의 전이, 건너뛰기 포함)
```

- 현재 상태와 동일한 값으로의 요청은 서버에서 거부
- UI: 현재 상태 제외한 나머지 2개 버튼 노출

---

## 5. 기능 폴더 구조

기존 `features/auth`, `features/users` 패턴을 따른다.

```
src/features/tasks/
├── actions.ts           # Server Actions: createTask, updateTask, deleteTask, changeTaskStatus
├── queries.ts           # getTaskList(filter), getTaskById(id)
├── validation.ts        # Zod 스키마
├── types.ts             # TaskWithRelations 등 공유 타입
└── components/
    ├── TaskCard.tsx         # 목록 카드 (제목, 상태 배지, 담당자)
    ├── TaskStatusBadge.tsx  # 상태 배지 (색상 구분)
    ├── TaskForm.tsx         # 생성/수정 공용 폼
    ├── TaskActions.tsx      # 상태 변경·수정·삭제 버튼 그룹
    └── CommentList.tsx      # 코멘트 목록 + 입력 폼

src/features/comments/
├── actions.ts           # addComment, deleteComment
└── queries.ts           # getCommentsByTaskId
```

---

## 6. 데이터 흐름 (예시: 상태 변경)

```
TaskActions 버튼 클릭
  → features/tasks/actions.ts: changeTaskStatus(taskId, newStatus)
    → getCurrentUser() 로 현재 유저 확인
    → task 조회 → 등록자 or 담당자 여부 확인
    → newStatus === task.status면 거부
    → prisma.task.update({ status: newStatus })
    → revalidatePath('/tasks/[id]')
```

---

## 7. 범위 외 (이번 구현 제외)

- 실시간 업데이트 (WebSocket / polling)
- Task 검색·필터링 (상태별, 담당자별)
- 파일 첨부
- 알림 (이메일 등)
- User 계정 삭제 시 Task/Comment 참조 처리 — 현재 `settings` 페이지의 계정 삭제 기능과의 충돌은 이번 구현에서 다루지 않음 (향후 `onDelete: Restrict` 또는 소프트 딜리트 도입 시 별도 설계 필요)

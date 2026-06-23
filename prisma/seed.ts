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

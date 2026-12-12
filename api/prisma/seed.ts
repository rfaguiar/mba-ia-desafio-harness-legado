import { Prisma, PrismaClient, Role } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

type SeedUser = { name: string; email: string; password: string; role: Role }

async function ensureUser({ password, ...user }: SeedUser) {
  const existing = await prisma.user.findUnique({ where: { email: user.email } })
  if (existing) return existing
  return prisma.user.create({ data: { ...user, passwordHash: await bcrypt.hash(password, 10) } })
}

type SeedTicket = Prisma.TicketUncheckedCreateInput & { id: string }

async function ensureTicket(ticket: SeedTicket) {
  // O título reconhece os chamados de um banco semeado antes de os identificadores serem fixos.
  const existing = await prisma.ticket.findFirst({
    where: { OR: [{ id: ticket.id }, { customerId: ticket.customerId, title: ticket.title }] },
  })
  if (!existing) await prisma.ticket.create({ data: ticket })
}

async function main() {
  const admin = await ensureUser({
    name: 'Admin',
    email: 'admin@balcao.dev',
    password: 'Admin@123',
    role: 'admin',
  })

  const agent = await ensureUser({
    name: 'Ana Atendente',
    email: 'agente@balcao.dev',
    password: 'Agente@123',
    role: 'agent',
  })

  const customer = await ensureUser({
    name: 'Carlos Cliente',
    email: 'cliente@balcao.dev',
    password: 'Cliente@123',
    role: 'customer',
  })

  await ensureTicket({
    id: '5eed0000-0000-4000-8000-000000000001',
    title: 'Não consigo emitir a segunda via do boleto',
    description: 'Quando clico em segunda via aparece uma tela em branco. Preciso pagar até sexta.',
    customerId: customer.id,
  })

  await ensureTicket({
    id: '5eed0000-0000-4000-8000-000000000002',
    title: 'Erro ao salvar o perfil',
    description: 'Ao alterar o telefone no perfil aparece a mensagem "erro inesperado".',
    status: 'in_progress',
    category: 'technical',
    priority: 'medium',
    triageStatus: 'done',
    customerId: customer.id,
    assigneeId: agent.id,
    replies: {
      create: [
        {
          id: '5eed0000-0000-4000-8000-000000000021',
          authorId: agent.id,
          body: 'Oi, Carlos! Já estamos olhando o problema.',
        },
      ],
    },
  })

  await ensureTicket({
    id: '5eed0000-0000-4000-8000-000000000003',
    title: 'Dúvida sobre troca de senha',
    description: 'Qual o tamanho mínimo de senha que o sistema aceita?',
    status: 'resolved',
    category: 'account',
    priority: 'low',
    triageStatus: 'done',
    customerId: customer.id,
    assigneeId: agent.id,
    replies: {
      create: [
        {
          id: '5eed0000-0000-4000-8000-000000000031',
          authorId: agent.id,
          body: 'A senha precisa ter pelo menos 8 caracteres.',
        },
        {
          id: '5eed0000-0000-4000-8000-000000000032',
          authorId: customer.id,
          body: 'Obrigado!',
        },
      ],
    },
  })

  console.log(`seed ok: ${admin.email}, ${agent.email}, ${customer.email}`)
}

main()
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())

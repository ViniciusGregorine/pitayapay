// Fills the dev database with sample transactions so the panel can be tested without sending messages to the bot.
// Usage: npm run db:seed [-- --telegram-id=<id>] [-- --remove]
// Sample rows are marked in rawText, so re-running replaces only them and --remove deletes only them.
import { parseArgs } from 'node:util'
import { PrismaClient } from '@prisma/client'
import { CATEGORIES, formatCents } from '@pitayapay/shared'

const SAMPLE_MARKER = '[exemplo]'
const MONTH_COUNT = 6

// Every month, from the oldest to the current one; null skips that month. Values in reais.
const RECURRING = [
  { day: 3, type: 'expense', category: 'Combustível', description: 'Diesel para o trator', text: 'gastei {v} de diesel', amounts: [380, 420, 350, 460, 510, 390] },
  { day: 10, type: 'expense', category: 'Mão de obra', description: 'Diárias de ajudante', text: 'paguei {v} de diária pro ajudante', amounts: [900, 900, 1200, 1500, 1500, 1200] },
  { day: 12, type: 'expense', category: 'Alimentação', description: 'Mercado para a equipe', text: 'gastei {v} no mercado pra equipe', amounts: [210, 185, 240, 260, 230, 198.9] },
  { day: 15, type: 'income', category: 'Vendas / Receitas', description: 'Venda de pitaya na feira', text: 'vendi {v} de pitaya na feira', amounts: [null, 850, 1600, 2900, 3400, 2750] },
  { day: 21, type: 'expense', category: 'Transporte', description: 'Frete até a feira', text: 'paguei {v} de frete', amounts: [null, 120, 120, 150, 150, 150] },
  { day: 26, type: 'income', category: 'Vendas / Receitas', description: 'Venda de banana para o mercadinho', text: 'vendi {v} de banana pro mercadinho', amounts: [600, 650, 700, 640, 720, 680] },
]

// One-off entries. They cover every category, two entries on the same day, a long description,
// a large and a very small value, and an early investment that takes the balance below zero.
const ONE_OFF = [
  { monthsAgo: 5, day: 2, type: 'expense', category: 'Insumos agrícolas', description: 'Mudas de pitaya (200 unidades)', text: 'comprei 200 mudas de pitaya por {v}', amount: 3000 },
  { monthsAgo: 5, day: 2, type: 'expense', category: 'Insumos agrícolas', description: 'Adubo orgânico e calcário', text: 'gastei {v} de adubo e calcário', amount: 1850 },
  { monthsAgo: 5, day: 20, type: 'expense', category: 'Manutenção de equipamentos', description: 'Conserto do sistema de irrigação', text: 'consertei a irrigação, deu {v}', amount: 1250 },
  { monthsAgo: 4, day: 8, type: 'expense', category: 'Impostos e taxas', description: 'ITR — parcela única', text: 'paguei {v} de ITR', amount: 420 },
  { monthsAgo: 4, day: 22, type: 'income', category: 'Serviços recebidos', description: 'Aluguel do trator para o vizinho', text: 'recebi {v} do aluguel do trator', amount: 600 },
  { monthsAgo: 3, day: 18, type: 'expense', category: 'Manutenção de equipamentos', description: 'Revisão completa do trator: troca de óleo, filtros, pneus dianteiros e embreagem', text: 'revisão do trator ficou {v}', amount: 12500 },
  { monthsAgo: 3, day: 25, type: 'expense', category: 'Outros', description: 'Mensalidade do sindicato rural', text: 'paguei {v} do sindicato', amount: 85 },
  { monthsAgo: 2, day: 14, type: 'income', category: 'Vendas / Receitas', description: 'Venda da safra de pitaya para o mercado da cidade', text: 'vendi a safra de pitaya por {v}', amount: 18750 },
  { monthsAgo: 2, day: 27, type: 'expense', category: 'Transporte', description: 'Frete da safra até a cidade', text: 'frete da safra {v}', amount: 650 },
  { monthsAgo: 1, day: 6, type: 'expense', category: 'Impostos e taxas', description: 'Emissão de nota fiscal de produtor', text: 'paguei {v} da nota de produtor', amount: 4.5 },
  { monthsAgo: 1, day: 20, type: 'income', category: 'Serviços recebidos', description: 'Consultoria de poda para outro produtor', text: 'recebi {v} pela consultoria de poda', amount: 350 },
  { monthsAgo: 0, day: 1, type: 'expense', category: 'Insumos agrícolas', description: 'Defensivo biológico', text: 'gastei {v} de defensivo biológico', amount: 290 },
  { monthsAgo: 0, day: 4, type: 'income', category: 'Vendas / Receitas', description: 'Venda de pitaya para a cooperativa', text: 'vendi {v} de pitaya pra cooperativa', amount: 2400 },
]

const prisma = new PrismaClient()

// Dates are stored at UTC midnight, like the ones the bot saves.
function utcDate(monthsAgo, day, today) {
  return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - monthsAgo, day))
}

function toSample({ type, category, description, text }, amountReais, date, userId) {
  const amountCents = Math.round(amountReais * 100)
  const typedAmount = formatCents(amountCents).replace(/R\$\s/, '')
  return { userId, type, amountCents, date, category, description, rawText: `${SAMPLE_MARKER} ${text.replace('{v}', typedAmount)}` }
}

// Dates are relative to today, so the chart and the period filters always have recent data. Future days are skipped.
function buildSamples(userId, today = new Date()) {
  const todayUtc = utcDate(0, today.getUTCDate(), today)
  const recurring = RECURRING.flatMap((entry) =>
    entry.amounts.map((amount, index) => {
      const monthsAgo = MONTH_COUNT - 1 - index
      return amount === null ? null : toSample(entry, amount, utcDate(monthsAgo, entry.day, today), userId)
    }),
  )
  const oneOff = ONE_OFF.map((entry) => toSample(entry, entry.amount, utcDate(entry.monthsAgo, entry.day, today), userId))

  return [...recurring, ...oneOff].filter((sample) => sample && sample.date <= todayUtc)
}

async function findTargetUser(telegramId) {
  if (telegramId) {
    const user = await prisma.user.findUnique({ where: { telegramId } })
    if (!user) throw new Error(`Nenhum usuário com telegramId ${telegramId}.`)
    return user
  }
  const users = await prisma.user.findMany()
  if (users.length === 1) return users[0]
  if (users.length === 0) throw new Error('Nenhum usuário no banco. Envie /start ao bot no Telegram e rode de novo.')
  const list = users.map((u) => `  ${u.telegramId} (${u.name})`).join('\n')
  throw new Error(`Há ${users.length} usuários; escolha um com --telegram-id=<id>:\n${list}`)
}

function balanceSummary(samples) {
  const sorted = [...samples].sort((a, b) => a.date - b.date)
  let balance = 0
  let lowest = 0
  for (const s of sorted) {
    balance += s.type === 'income' ? s.amountCents : -s.amountCents
    lowest = Math.min(lowest, balance)
  }
  return { balance, lowest, from: sorted[0].date, to: sorted.at(-1).date }
}

async function main() {
  const { values } = parseArgs({ options: { 'telegram-id': { type: 'string' }, remove: { type: 'boolean' } } })
  const user = await findTargetUser(values['telegram-id'])

  const { count: removed } = await prisma.transaction.deleteMany({
    where: { userId: user.id, rawText: { startsWith: SAMPLE_MARKER } },
  })
  if (values.remove) {
    console.log(`${removed} lançamentos de exemplo removidos de ${user.name} (${user.telegramId}).`)
    return
  }

  const samples = buildSamples(user.id)
  const unknown = samples.filter((s) => !CATEGORIES.includes(s.category))
  if (unknown.length > 0) throw new Error(`Categoria fora da lista: ${unknown.map((s) => s.category).join(', ')}`)

  await prisma.transaction.createMany({ data: samples })
  const { balance, lowest, from, to } = balanceSummary(samples)
  const day = (date) => date.toISOString().slice(0, 10)
  console.log(`${samples.length} lançamentos de exemplo criados para ${user.name} (${user.telegramId}); ${removed} exemplos anteriores substituídos.`)
  console.log(`Período ${day(from)} a ${day(to)}; saldo dos exemplos ${formatCents(balance)}; menor saldo ${formatCents(lowest)}.`)
}

try {
  await main()
} catch (error) {
  console.error(`Falha ao gerar dados de exemplo: ${error.message}`)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}

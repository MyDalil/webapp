import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { parseCharges } from './imports'

describe('facturation Vercel (FOCUS, JSONL)', () => {
  it('total par service, ligne AI Gateway écartée, lignes illisibles ignorées', () => {
    const jsonl = [
      { ServiceName: 'Function Invocations', BilledCost: '1.20', BillingCurrency: 'USD' },
      { ServiceName: 'Function Invocations', BilledCost: '0.80', BillingCurrency: 'USD' },
      { ServiceName: 'AI Gateway', BilledCost: '4', BillingCurrency: 'USD' },
      { ServiceName: 'Neon Postgres', BilledCost: '19', BillingCurrency: 'USD' },
      { ServiceName: 'Pro Plan', BilledCost: '0', BillingCurrency: 'USD' },
    ]
      .map((x) => JSON.stringify(x))
      .concat(['pas du json', ''])
      .join('\n')
    expect(parseCharges(jsonl)).toEqual([
      { service: 'Function Invocations', devise: 'USD', montant: 2 },
      { service: 'Neon Postgres', devise: 'USD', montant: 19 },
    ])
  })
})

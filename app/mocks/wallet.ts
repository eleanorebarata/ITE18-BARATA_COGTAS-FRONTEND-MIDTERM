import { read, write } from './storage'
import type { WalletTransaction } from '~/types/api'

const KEY = 'csu_mock_wallets'
type Wallets = Record<string, { balance: number; transactions: WalletTransaction[] }>

const load = () => read<Wallets>(KEY, {})

export function getWallet(driverId: string) {
  return load()[driverId] ?? { balance: 0, transactions: [] }
}

function addTransaction(driverId: string, txn: Omit<WalletTransaction, 'id' | 'at'>, signed: number) {
  const all = load()
  const wallet = all[driverId] ?? { balance: 0, transactions: [] }
  wallet.balance = Math.round((wallet.balance + signed) * 100) / 100
  wallet.transactions.unshift({ ...txn, id: `t-${Date.now()}`, at: new Date().toISOString() })
  all[driverId] = wallet
  write(KEY, all)
}

export function creditDriver(driverId: string, txn: Omit<WalletTransaction, 'id' | 'at' | 'type'>) {
  addTransaction(driverId, { ...txn, type: 'payment' }, txn.amount)
}

// Called when a paid booking is cancelled. Marks the booking as refunded.
export function refundIfPaid(b: any) {
    if (b.paymentStatus === 'Pending confirmation') {
    b.paymentStatus = 'Unpaid'
    return
  }
  if (b.paymentStatus !== 'Paid' || !b.driver?.id) return
  addTransaction(
    b.driver.id,
    {
      bookingId: b.id,
      type: 'refund',
      amount: b.paidAmount ?? 0,
      via: b.paidVia ?? 'Online',
      passenger: b.passengerName ?? 'Passenger',
      route: `${b.pickup} to ${b.destination}`
    },
    -(b.paidAmount ?? 0)
  )
  b.paymentStatus = 'Refunded due'
}
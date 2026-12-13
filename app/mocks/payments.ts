import { fail } from './errors'
import { driverProfile } from './drivers'
import { findBooking, patchBooking } from './bookings'
import { creditDriver, getWallet } from './wallet'
import { read, write } from './storage'


const GCASH_KEY = 'csu_mock_driver_gcash'
const REFS_KEY = 'csu_mock_used_refs'
type Gcash = { accountName: string; number: string; qr: string | null }

const allGcash = () => read<Record<string, Gcash>>(GCASH_KEY, {})

// ----- Driver: their own GCash account -----
export function getMyGcash(userId: string) {
  driverProfile(userId)
  return allGcash()[userId] ?? null
}

export function saveMyGcash(userId: string, body: any) {
  driverProfile(userId)
  const fields: Record<string, string> = {}

  const accountName = String(body?.accountName ?? '').trim()
  if (accountName.length < 2 || accountName.length > 60) fields.accountName = 'Enter the name on your GCash account (2 to 60 letters)'

  const number = String(body?.number ?? '').trim()
  if (!/^09\d{9}$/.test(number)) fields.number = 'Enter your 11-digit GCash number, like 09171234567'

  const qr = body?.qr ?? null
  if (qr !== null && (typeof qr !== 'string' || !qr.startsWith('data:image/') || qr.length > 600_000)) {
    fields.qr = 'Choose a smaller image'
  }
  if (Object.keys(fields).length) throw fail(422, 'VALIDATION', 'Check the highlighted fields.', fields)

  const all = allGcash()
  all[userId] = { accountName, number, qr }
  write(GCASH_KEY, all)
  return all[userId]
}

// ----- Passenger -----
function payableBooking(userId: string, bookingId: string) {
  const b = findBooking(bookingId)
  if (!b) throw fail(404, 'NOT_FOUND', 'Booking not found.')
  if (b.passengerId && b.passengerId !== userId) throw fail(403, 'FORBIDDEN', 'This is not your booking.')
  if (b.paymentMethod !== 'online') throw fail(409, 'NOT_ONLINE', 'This booking is paid in cash.')
  if ((b.status !== 'Accepted' && b.status !== 'Completed') || !b.driver) {
    throw fail(409, 'NOT_PAYABLE', 'You can pay once a driver accepts the booking.')
  }
  return b
}

// Only the passenger of an accepted booking can see the driver's GCash details.
export function paymentInfo(userId: string, bookingId: string) {
  const b = payableBooking(userId, bookingId)
  return { gcash: allGcash()[b.driver.id] ?? null }
}

export function submitPayment(userId: string, bookingId: string, body: any) {
  const b = payableBooking(userId, bookingId)
  if (b.paymentStatus === 'Paid') throw fail(409, 'ALREADY_PAID', 'This booking is already paid.')
  if (b.paymentStatus === 'Pending confirmation') throw fail(409, 'ALREADY_SENT', 'Your payment is waiting for the driver to confirm.')
  if (!allGcash()[b.driver.id]) throw fail(409, 'NO_GCASH', 'This driver has not added a GCash account yet.')

  const fields: Record<string, string> = {}
  const reference = String(body?.reference ?? '').replace(/\s/g, '')
  const used = read<string[]>(REFS_KEY, [])
  if (!/^\d{10,16}$/.test(reference)) fields.reference = 'Enter the reference number from your GCash receipt (digits only)'
  else if (used.includes(reference)) fields.reference = 'This reference number was already used'

  const amount = Number(body?.amount)
  const min = b.fareMin ?? 0
  const max = b.fareMax ?? 0
  if (!Number.isFinite(amount) || amount < min || amount > max) {
    fields.amount = `Enter an amount from ${min} to ${max} pesos`
  }
  if (Object.keys(fields).length) throw fail(422, 'VALIDATION', 'Check the highlighted fields.', fields)

  write(REFS_KEY, [...used, reference])
  return patchBooking(b.id, {
    paymentStatus: 'Pending confirmation',
    paidAmount: amount,
    paidVia: 'GCash',
    paidRef: reference,
    paymentNote: ''
  })
}

// ----- Driver confirms that the money arrived in their GCash -----
export function confirmPayment(userId: string, bookingId: string, body: any) {
  driverProfile(userId)
  const b = findBooking(bookingId)
  if (!b) throw fail(404, 'NOT_FOUND', 'Booking not found.')
  if (b.driver?.id !== userId) throw fail(403, 'FORBIDDEN', 'This is not your ride.')
  if (b.paymentStatus !== 'Pending confirmation') throw fail(409, 'NOTHING_TO_CONFIRM', 'There is no payment waiting for confirmation.')

  if (body?.received === true) {
    creditDriver(userId, {
      bookingId: b.id,
      amount: b.paidAmount,
      via: 'GCash',
      ref: b.paidRef,
      passenger: b.passengerName ?? 'Passenger',
      route: `${b.pickup} to ${b.destination}`
    })
    return patchBooking(b.id, { paymentStatus: 'Paid' })
  }

  // Not received: let the passenger try again with the right reference.
  write(REFS_KEY, read<string[]>(REFS_KEY, []).filter(r => r !== b.paidRef))
  return patchBooking(b.id, {
    paymentStatus: 'Unpaid',
    paidAmount: undefined,
    paidRef: undefined,
    paymentNote: 'The driver could not find this payment. Check the reference number and send it again, or pay in cash.'
  })
}

export function driverWallet(userId: string) {
  driverProfile(userId)
  return getWallet(userId)
}
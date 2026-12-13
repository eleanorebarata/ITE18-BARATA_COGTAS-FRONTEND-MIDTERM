import type { Booking, DriverWallet, GcashAccount } from '~/types/api'

export function usePaymentService() {
  const api = useApi()
  return {
    // passenger
    info: (bookingId: string) => api<{ gcash: GcashAccount | null }>(`/bookings/${bookingId}/payment-info`),
    submit: (bookingId: string, body: { amount: number; reference: string }) =>
      api<Booking>(`/bookings/${bookingId}/pay`, { method: 'POST', body }),

    // driver
    myGcash: () => api<GcashAccount | null>('/driver/gcash'),
    saveGcash: (body: GcashAccount) => api<GcashAccount>('/driver/gcash', { method: 'PUT', body }),
    confirm: (bookingId: string, received: boolean) =>
      api<Booking>(`/driver/bookings/${bookingId}/payment`, { method: 'POST', body: { received } }),
    wallet: () => api<DriverWallet>('/driver/wallet')
  }
}
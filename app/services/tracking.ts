import type { LatLng, TrackingInfo, PassengerLocationInfo } from '~/types/api'

export interface PassengerTrackingInfo {
  active: boolean
  pickup: (LatLng & { name: string }) | null
  passenger: (LatLng & { updatedAt: string }) | null
  serverNow: string
}

export function useTrackingService() {
  const api = useApi()

  return {
    // Driver shares with the passenger
    send: (p: { lat: number; lng: number }) => api<{ ok: boolean }>('/driver/location', { method: 'POST', body: p }),
    stop: () => api<{ ok: boolean }>('/driver/location', { method: 'DELETE' }),
    forBooking: (bookingId: string) => api<TrackingInfo>(`/bookings/${bookingId}/location`),

    // Passenger shares with the driver
    sendPassenger: (bookingId: string, p: { lat: number; lng: number }) =>
      api<{ ok: boolean }>(`/bookings/${bookingId}/passenger-location`, { method: 'POST', body: p }),
    stopPassenger: (bookingId: string) =>
      api<{ ok: boolean }>(`/bookings/${bookingId}/passenger-location`, { method: 'DELETE' }),
    forDriver: (bookingId: string) =>
      api<PassengerTrackingInfo>(`/driver/bookings/${bookingId}/passenger-location`),
    // Used by DriverPassengerMap.vue (added on main)
    passengerForBooking: (bookingId: string) =>
      api<PassengerLocationInfo>(`/bookings/${bookingId}/passenger-location`),

    // mock-only testing helpers
    devMove: (bookingId: string) => api<{ ok: boolean }>(`/dev/bookings/${bookingId}/move-driver`, { method: 'POST' }),
    devPassengerNearby: (bookingId: string) =>
      api<{ ok: boolean }>(`/dev/bookings/${bookingId}/passenger-nearby`, { method: 'POST' })
  }
}


import type {
  TrackingInfo,
  PassengerLocationInfo
} from '~/types/api'

export function useTrackingService() {
  const api = useApi()

  return {
    // Existing driver location sharing
    send: (p: { lat: number; lng: number }) =>
      api<{ ok: boolean }>('/driver/location', {
        method: 'POST',
        body: p
      }),

    stop: () =>
      api<{ ok: boolean }>('/driver/location', {
        method: 'DELETE'
      }),

    // Existing passenger-side driver tracking
    forBooking: (bookingId: string) =>
      api<TrackingInfo>(`/bookings/${bookingId}/location`),

    // New driver-side passenger tracking
    passengerForBooking: (bookingId: string) =>
      api<PassengerLocationInfo>(
        `/bookings/${bookingId}/passenger-location`
      ),

    // Existing mock testing helper
    devMove: (bookingId: string) =>
      api<{ ok: boolean }>(
        `/dev/bookings/${bookingId}/move-driver`,
        { method: 'POST' }
      )
  }
}

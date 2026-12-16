<script setup lang="ts">
import type { Booking } from '~/types/api'
import { usePaymentService } from '~/services/payments'
//driver Schedule tab
//Driver confirms "received" or "not received"
const props = defineProps<{ booking: Booking }>()
const emit = defineEmits<{ done: [] }>()

const service = usePaymentService()
const busy = ref(false)
const error = ref('')

async function answer(received: boolean) {
  busy.value = true
  error.value = ''
  try {
    await service.confirm(props.booking.id, received)
    emit('done')
  } catch (e) {
    error.value = toApiError(e).message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div v-if="booking.paymentStatus === 'Pending confirmation'" style="background: #fdf3cc; padding: 12px; border-radius: 10px; margin-top: 12px">
    <p style="margin: 0 0 8px">
      The passenger says they sent <strong>&#8369;{{ booking.paidAmount }}</strong> to your GCash.
      Reference <strong>{{ booking.paidRef }}</strong>. Please check your GCash app.
    </p>
    <p v-if="error" role="alert" style="color: #8a1c1c">{{ error }}</p>
    <div class="card-actions">
      <button type="button" class="btn-primary" :disabled="busy" @click="answer(true)">Yes, I received it</button>
      <button type="button" :disabled="busy" @click="answer(false)">I did not receive it</button>
    </div>
  </div>
</template>
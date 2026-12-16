<script setup lang="ts">
import type { Booking, GcashAccount } from '~/types/api'
import { usePaymentService } from '~/services/payments'
//passenger ride details
//Shows driver GCash name, number and QR; submits the reference number
const props = defineProps<{ booking: Booking }>()
const emit = defineEmits<{ paid: [] }>()

const service = usePaymentService()
const gcash = ref<GcashAccount | null>(null)
const infoLoaded = ref(false)
const amount = ref<number>(props.booking.fareMax ?? 0)
const reference = ref('')
const busy = ref(false)
const error = ref('')
const copied = ref(false)
const errors = reactive({ amount: '', reference: '' })

const peso = (n: number) => `\u20B1${n.toLocaleString('en-PH')}`
const method = computed(() => props.booking.paymentMethod ?? 'cash')
const status = computed(() => props.booking.paymentStatus ?? 'Unpaid')
const canPay = computed(
  () => method.value === 'online' && status.value === 'Unpaid' &&
    (props.booking.status === 'Accepted' || props.booking.status === 'Completed')
)

async function loadInfo() {
  if (!canPay.value) return
  try {
    gcash.value = (await service.info(props.booking.id)).gcash
    error.value = ''
  } catch (e) {
    error.value = toApiError(e).message
  } finally {
    infoLoaded.value = true
  }
}
onMounted(loadInfo)
watch(canPay, loadInfo)

async function copyNumber() {
  try {
    await navigator.clipboard.writeText(gcash.value?.number ?? '')
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  } catch {
    // Copying is optional: the number is shown on screen.
  }
}

async function submit() {
  errors.amount = ''
  errors.reference = ''
  error.value = ''
  busy.value = true
  try {
    await service.submit(props.booking.id, { amount: Number(amount.value), reference: reference.value })
    reference.value = ''
    emit('paid')
  } catch (e) {
    const err = toApiError(e)
    errors.amount = err.fields?.amount ?? ''
    errors.reference = err.fields?.reference ?? ''
    if (!err.fields) error.value = err.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section v-if="booking.status !== 'Declined'" class="card" style="margin-top: 16px">
    <h2 style="margin-top: 0; font-size: 18px">Payment</h2>
    <div class="box">
      <span class="k">Method</span>
      <span class="v">{{ method === 'online' ? 'GCash' : 'Cash to the driver' }}</span>
    </div>

    <p v-if="method === 'cash'" class="meta">Pay the driver in cash when you arrive. Please prepare the exact fare if you can.</p>

    <template v-else>
      <p v-if="status === 'Paid'" role="status" style="color: #17613d">
        Payment confirmed: {{ peso(booking.paidAmount ?? 0) }} sent to the driver's GCash.
        <span class="meta" style="display: block">Reference {{ booking.paidRef }}</span>
      </p>

      <p v-else-if="status === 'Pending confirmation'" role="status" style="background: #fdf3cc; padding: 12px; border-radius: 8px">
        You sent {{ peso(booking.paidAmount ?? 0) }} (reference {{ booking.paidRef }}). Waiting for the driver to confirm they received it.
      </p>

      <p v-else-if="status === 'Refund due'" role="status" style="background: #fbeaea; color: #8a1c1c; padding: 12px; border-radius: 8px">
        This booking was cancelled after you paid {{ peso(booking.paidAmount ?? 0) }} (reference {{ booking.paidRef }}).
        Ask your driver to send the money back to your GCash.
      </p>

      <p v-else-if="booking.status === 'Pending'" class="meta">You can pay with GCash once a driver accepts your booking.</p>
      <p v-else-if="booking.status === 'Cancelled'" class="meta">This booking was cancelled, so nothing is due.</p>

      <template v-if="canPay">
        <p v-if="booking.paymentNote" role="alert" style="background: #fbeaea; color: #8a1c1c; padding: 12px; border-radius: 8px">
          {{ booking.paymentNote }}
        </p>
        <p v-if="error" role="alert" style="color: #8a1c1c">{{ error }}</p>
        <p v-if="!infoLoaded && !error">Loading the driver's GCash details...</p>

        <p v-else-if="infoLoaded && !gcash && !error" role="status" style="background: #fdf3cc; padding: 12px; border-radius: 8px">
          This driver has not added a GCash account yet. Please ask the driver, or pay in cash.
        </p>

        <template v-else-if="gcash">
          <p class="meta">Step 1. Send the fare to the driver in your GCash app. Use <strong>Send Money</strong> with the number below, or <strong>Scan QR</strong>.</p>

          <div class="box"><span class="k">Account name</span><span class="v">{{ gcash.accountName }}</span></div>
          <div class="box">
            <span class="k">GCash number</span>
            <span class="v">{{ gcash.number }} <button type="button" style="min-height: 32px; padding: 0 10px; margin-left: 6px" @click="copyNumber">{{ copied ? 'Copied' : 'Copy' }}</button></span>
          </div>

          <div v-if="gcash.qr" style="text-align: center; margin: 12px 0">
            <img :src="gcash.qr" alt="The driver's GCash QR code" style="max-width: 240px; width: 100%; border-radius: 12px; background: #fff; padding: 8px" />
            <p class="meta">On a computer, scan this with your phone's GCash app. On a phone, take a screenshot and use Scan QR, then Upload from gallery.</p>
          </div>

          <p class="meta">Step 2. After paying, enter the amount and the reference number from your GCash receipt.</p>
          <form @submit.prevent="submit">
            <label for="pay-amount">Amount you sent (estimated fare {{ peso(booking.fareMin ?? 0) }} to {{ peso(booking.fareMax ?? 0) }})</label>
            <input id="pay-amount" v-model.number="amount" type="number" :min="booking.fareMin" :max="booking.fareMax" step="1" style="display: block; width: 100%" />
            <small v-if="errors.amount" style="color: #9b1c1c">{{ errors.amount }}</small>

            <label for="pay-ref" style="margin-top: 12px">GCash reference number</label>
            <input id="pay-ref" v-model="reference" type="text" inputmode="numeric" maxlength="20" placeholder="e.g. 1234567890123" style="display: block; width: 100%" />
            <small v-if="errors.reference" style="color: #9b1c1c">{{ errors.reference }}</small>

            <button type="submit" class="btn-primary btn-block" :disabled="busy" style="margin-top: 12px">
              {{ busy ? 'Sending...' : 'I have paid' }}
            </button>
          </form>
        </template>
      </template>
    </template>
  </section>
</template>
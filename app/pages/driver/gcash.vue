<script setup lang="ts">
import { usePaymentService } from '~/services/payments'
import { fitToDataUrl } from '~/utils/image'

definePageMeta({ middleware: ['auth', 'role'], role: 'driver' })

const service = usePaymentService()
const accountName = ref('')
const number = ref('')
const qr = ref<string | null>(null)
const loading = ref(true)
const saving = ref(false)
const message = ref('')
const error = ref('')
const errors = reactive({ accountName: '', number: '', qr: '' })

onMounted(async () => {
  try {
    const g = await service.myGcash()
    if (g) {
      accountName.value = g.accountName
      number.value = g.number
      qr.value = g.qr
    }
  } catch (e) {
    error.value = toApiError(e).message
  } finally {
    loading.value = false
  }
})

async function onFile(ev: Event) {
  const file = (ev.target as HTMLInputElement).files?.[0]
  if (!file) return
  errors.qr = ''
  if (!file.type.startsWith('image/')) {
    errors.qr = 'Choose an image file.'
    return
  }
  try {
    qr.value = await fitToDataUrl(file)
  } catch (e) {
    errors.qr = (e as Error).message
  }
}

async function save() {
  errors.accountName = ''
  errors.number = ''
  errors.qr = ''
  error.value = ''
  message.value = ''
  saving.value = true
  try {
    await service.saveGcash({ accountName: accountName.value, number: number.value.trim(), qr: qr.value })
    message.value = 'Saved. Passengers who pick GCash will see these details after you accept their ride.'
  } catch (e) {
    const err = toApiError(e)
    errors.accountName = err.fields?.accountName ?? ''
    errors.number = err.fields?.number ?? ''
    errors.qr = err.fields?.qr ?? ''
    if (!err.fields) error.value = err.message
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <main class="page">
    <NuxtLink to="/driver/account" class="back">&larr; Account</NuxtLink>
    <p class="eyebrow">Driver</p>
    <h1>My GCash</h1>
    <p class="meta">Passengers who pay online send the fare to this GCash account. They see these details only after you accept their ride.</p>

    <p v-if="loading">Loading...</p>
    <form v-else class="card" @submit.prevent="save">
      <label for="g-name">Name on your GCash account</label>
      <input id="g-name" v-model="accountName" type="text" autocomplete="name" style="display: block; width: 100%" />
      <small v-if="errors.accountName" style="color: #9b1c1c">{{ errors.accountName }}</small>

      <label for="g-number" style="margin-top: 12px">GCash number</label>
      <input id="g-number" v-model="number" type="tel" inputmode="numeric" maxlength="11" placeholder="09171234567" style="display: block; width: 100%" />
      <small v-if="errors.number" style="color: #9b1c1c">{{ errors.number }}</small>

      <label for="g-qr" style="margin-top: 12px">GCash QR code (optional)</label>
      <p class="meta" style="margin: 0 0 6px">In the GCash app, open Receive Money, take a screenshot of your QR, and upload it here.</p>
            <input id="g-qr" class="qr-file" type="file" accept="image/*" @change="onFile" />
      <small v-if="errors.qr" style="color: #9b1c1c">{{ errors.qr }}</small>

      <div v-if="qr" style="margin-top: 12px; text-align: center">
        <img :src="qr" alt="Your GCash QR code" style="max-width: 220px; width: 100%; border-radius: 12px; background: #fff; padding: 8px" />
        <div><button type="button" @click="qr = null">Remove QR</button></div>
      </div>

      <p v-if="error" role="alert" style="color: #8a1c1c">{{ error }}</p>
      <p v-if="message" role="status" style="color: #17613d">{{ message }}</p>
<button type="submit" class="btn-primary btn-block" :disabled="saving" style="margin-top: 20px">
        {{ saving ? 'Saving...' : 'Save' }}
      </button>
    </form>
  </main>
  </template>
  <style scoped>
.qr-file {
  display: block;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  margin-bottom: 8px;
  padding: 10px;
  border: 1px dashed #9ca3af;
  border-radius: 12px;
  background: #fff;
  font-size: 0.9rem;
}
.qr-file::file-selector-button {
  margin-right: 10px;
  padding: 8px 14px;
  border: 0;
  border-radius: 999px;
  background: #166534;
  color: #fff;
  font-weight: 600;
  cursor: pointer;
}
</style>

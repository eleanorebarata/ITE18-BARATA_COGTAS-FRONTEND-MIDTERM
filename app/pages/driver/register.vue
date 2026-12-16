<script setup lang="ts">
import { z } from 'zod'
import { useDriverService } from '~/services/driver'
import { fitToDataUrl } from '~/utils/image'

const service = useDriverService()

const regTabs = [
  { to: '/register', label: 'Passenger' },
  { to: '/driver/register', label: 'Driver' }
]

const form = reactive<Record<string, string>>({
  name: '', email: '', contact: '', plateNumber: '', vehicleType: '', password: ''
})
const errors = reactive<Record<string, string>>({})
const banner = ref('')
const done = ref('')
const loading = ref(false)

const plateProof = ref('')
const plateInput = ref<HTMLInputElement | null>(null)

function removePlatePhoto() {
  plateProof.value = ''
  if (plateInput.value) plateInput.value.value = ''
}

async function onPlatePhoto(ev: Event) {
  const file = (ev.target as HTMLInputElement).files?.[0]
  if (!file) return
  delete errors.plateProof
  if (!file.type.startsWith('image/')) {
    errors.plateProof = 'Choose an image file.'
    return
  }
  try {
    plateProof.value = await fitToDataUrl(file, 900)
  } catch (e) {
    errors.plateProof = (e as Error).message
  }
}

const fields = [
  { key: 'name', label: 'Full name', type: 'text', auto: 'name' },
  { key: 'email', label: 'Email', type: 'email', auto: 'email' },
  { key: 'contact', label: 'Contact number (09XXXXXXXXX)', type: 'tel', auto: 'tel' },
  { key: 'plateNumber', label: 'Plate number', type: 'text', auto: 'off' },
  { key: 'password', label: 'Password (8+ characters)', type: 'password', auto: 'new-password' }
]

const schema = z.object({
  name: z.string().trim().min(2, 'Enter your full name'),
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email'),
  contact: z.string().trim().regex(/^09\d{9}$/, 'Use an 11-digit number starting with 09'),
  plateNumber: z.string().refine(isValidPlate, 'Use 5 to 10 letters, numbers, spaces, or dashes'),
  vehicleType: z.string().refine(v => v === 'Tricycle' || v === 'Bao-bao', 'Choose a vehicle type'),
  password: z.string().min(8, 'Password must be at least 8 characters')
})

async function submit() {
  banner.value = ''
  Object.keys(errors).forEach(k => delete errors[k])

  form.plateNumber = normalizePlate(form.plateNumber ?? '')
  const result = schema.safeParse(form)
  if (!result.success) {
    for (const issue of result.error.issues) {
      const key = String(issue.path[0])
      errors[key] ??= issue.message
    }
    return
  }

    if (!plateProof.value) {
    errors.plateProof = 'Upload a clear photo of your plate'
    return
  }

  loading.value = true
  try {
    const res = await service.register({
      name: form.name!.trim(),
      email: form.email!.trim(),
      contact: form.contact!.trim(),
      plateNumber: form.plateNumber,
      plateProof: plateProof.value,
      vehicleType: form.vehicleType!,
      password: form.password!
    })
    done.value = res.message
  } catch (e) {
    const err = toApiError(e)
    if (err.fields) Object.assign(errors, err.fields)
    banner.value = err.message
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main style="max-width: 420px">
        <AuthBrand />
    <NuxtLink to="/driver/login" class="back">&larr; Back to login</NuxtLink>
    <p class="eyebrow">Join CSU Mobility</p>
    <h1>Create account</h1>
    <AuthTabs :tabs="regTabs" />

    <div v-if="done" role="status" style="background: #e6f2ea; padding: 16px; border-radius: 10px">
      <p style="margin-top: 0">{{ done }}</p>
      <NuxtLink to="/driver/login">Go to driver login</NuxtLink>
    </div>

    <template v-else>
      <p v-if="banner" role="alert" style="background: #fbeaea; color: #9b1c1c; padding: 12px; border-radius: 10px">{{ banner }}</p>

      <form novalidate class="form-grid" @submit.prevent="submit">
        <div v-for="f in fields" :key="f.key">
          <label :for="f.key">{{ f.label }} <span aria-hidden="true" style="color: #9b1c1c">*</span></label>
          <input :id="f.key" v-model="form[f.key]" :type="f.type" :autocomplete="f.auto"
                 :aria-invalid="!!errors[f.key]" style="width: 100%" />
          <small v-if="f.key === 'plateNumber' && !errors.plateNumber" style="color: #5b6b61">
            Use the plate or franchise number shown on your vehicle.
          </small>
          <small v-if="errors[f.key]" style="color: #9b1c1c">{{ errors[f.key] }}</small>
        </div>

        <div>
          <label for="vehicleType">Vehicle type <span aria-hidden="true" style="color: #9b1c1c">*</span></label>
          <select id="vehicleType" v-model="form.vehicleType" :aria-invalid="!!errors.vehicleType" style="width: 100%">
            <option value="">Choose vehicle type</option>
            <option value="Tricycle">Tricycle</option>
            <option value="Bao-bao">Bao-bao</option>
          </select>
          <small v-if="errors.vehicleType" style="color: #9b1c1c">{{ errors.vehicleType }}</small>
        </div>
        <div>
          <label for="plateProof">Photo of your plate or OR/CR <span aria-hidden="true" style="color: #9b1c1c">*</span></label>
          <small style="display: block; color: #5b6b61; margin-bottom: 8px">
            The admin compares this photo with the plate number you typed.
          </small>

          <input id="plateProof" ref="plateInput" class="photo-input" type="file" accept="image/*"
                 :aria-invalid="!!errors.plateProof" @change="onPlatePhoto" />

          <label v-if="!plateProof" for="plateProof" class="photo-drop">
            <span class="photo-plus" aria-hidden="true"></span>
            <span>Add a photo</span>
          </label>

          <div v-else class="photo-preview">
            <img :src="plateProof" alt="Your plate photo" />
            <button type="button" class="photo-remove" aria-label="Remove photo" @click="removePlatePhoto">&times;</button>
          </div>

          <small v-if="errors.plateProof" style="color: #9b1c1c">{{ errors.plateProof }}</small>
        </div>

        <button type="submit" class="btn-primary full" :disabled="loading">
          {{ loading ? 'Sending...' : 'Register' }}
        </button>
      </form>
    </template>
  </main>
</template>
<style scoped>
.photo-input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  overflow: hidden;
}
.photo-drop {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 64px;
  border: 2px dashed #86a794;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.7);
  color: #166534;
  font-weight: 700;
  cursor: pointer;
}
.photo-drop:hover {
  background: #fff;
}
.photo-plus {
  position: relative;
  flex: none;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: #166534;
}
.photo-plus::before,
.photo-plus::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  background: #fff;
  border-radius: 2px;
  transform: translate(-50%, -50%);
}
.photo-plus::before {
  width: 12px;
  height: 2.5px;
}
.photo-plus::after {
  width: 2.5px;
  height: 12px;
}
.photo-input:focus-visible + .photo-drop {
  outline: 3px solid #166534;
  outline-offset: 2px;
}
.photo-preview {
  position: relative;
  display: inline-block;
  max-width: 100%;
}
.photo-preview img {
  display: block;
  max-width: 100%;
  max-height: 180px;
  border-radius: 12px;
}
.photo-remove {
  position: absolute;
  top: -10px;
  right: -10px;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 2px solid #fff;
  border-radius: 50%;
  background: #9b1c1c;
  color: #fff;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
}
</style>

<script setup lang="ts">
import { useProfileService } from '~/services/profile'
//both account pages
//Name, photo upload (resized to 400px), plate status, warnings
defineProps<{ roleLabel: string }>()

const auth = useAuthStore()
const service = useProfileService()
const avatar = useAvatar()

const editing = ref(false)
const busy = ref(false)
const processingPhoto = ref(false)

const message = ref('')
const banner = ref('')

const errors = reactive<Record<string, string>>({})

const form = reactive({
  name: '',
  contact: ''
})

const savedContact = ref('')
const fileInput = ref<HTMLInputElement>()

// undefined = photo not changed
// null = remove photo
// string = new photo

const pending = ref<string | null | undefined>(undefined)

const initial = computed(() =>
  (auth.user?.name ?? '?').charAt(0).toUpperCase()
)

const preview = computed(() =>
  pending.value === undefined
    ? avatar.value
    : pending.value
)


/* =========================================
   LOAD SAVED PROFILE
========================================= */

onMounted(async () => {
  try {
    const p = await service.get()

    savedContact.value = p.contact
    avatar.value = p.avatar
  } catch {
    // The card still works without the saved photo.
  }
})


/* =========================================
   RESIZE AND COMPRESS PROFILE PHOTO
========================================= */

async function resizeToDataUrl(
  file: File,
  maxSize = 400,
  quality = 0.85
): Promise<string> {

  const objectUrl = URL.createObjectURL(file)

  try {
    const image = await new Promise<HTMLImageElement>(
      (resolve, reject) => {

        const img = new Image()

        img.onload = () => resolve(img)

        img.onerror = () => {
          reject(
            new Error(
              'Could not open this picture. Please choose a JPG or PNG image.'
            )
          )
        }

        img.src = objectUrl
      }
    )

    const originalWidth = image.naturalWidth
    const originalHeight = image.naturalHeight

    if (!originalWidth || !originalHeight) {
      throw new Error('This picture is invalid.')
    }

    // Preserve the original image proportions.

    const scale = Math.min(
      maxSize / originalWidth,
      maxSize / originalHeight,
      1
    )

    const width = Math.max(
      1,
      Math.round(originalWidth * scale)
    )

    const height = Math.max(
      1,
      Math.round(originalHeight * scale)
    )

    const canvas = document.createElement('canvas')

    canvas.width = width
    canvas.height = height

    const context = canvas.getContext('2d')

    if (!context) {
      throw new Error('Could not process this picture.')
    }

    // Prevent transparent areas from becoming black
    // when converting PNG images to JPEG.

    context.fillStyle = '#ffffff'

    context.fillRect(
      0,
      0,
      width,
      height
    )

    context.imageSmoothingEnabled = true
    context.imageSmoothingQuality = 'high'

    context.drawImage(
      image,
      0,
      0,
      width,
      height
    )

    // Convert the compressed image into a Data URL
    // compatible with the existing profile service.

    const dataUrl = canvas.toDataURL(
      'image/jpeg',
      quality
    )

    if (!dataUrl.startsWith('data:image/')) {
      throw new Error('Could not convert this picture.')
    }

    return dataUrl

  } finally {

    URL.revokeObjectURL(objectUrl)

  }
}


/* =========================================
   CLEAR VALIDATION ERRORS
========================================= */

function clearErrors() {
  Object.keys(errors).forEach(k => {
    delete errors[k]
  })

  banner.value = ''
}


/* =========================================
   EDIT PROFILE
========================================= */

function startEdit() {
  clearErrors()

  message.value = ''

  form.name = auth.user?.name ?? ''
  form.contact = savedContact.value

  pending.value = undefined

  editing.value = true
}


/* =========================================
   CANCEL EDITING
========================================= */

function cancel() {
  if (busy.value || processingPhoto.value) return

  clearErrors()

  pending.value = undefined

  editing.value = false
}


/* =========================================
   SELECT PROFILE PHOTO
========================================= */

async function onFile(e: Event) {

  const input = e.target as HTMLInputElement

  const file = input.files?.[0]

  input.value = ''

  if (!file || busy.value || processingPhoto.value) {
    return
  }

  delete errors.avatar

  if (!file.type.startsWith('image/')) {

    errors.avatar = 'Choose a picture (JPG or PNG).'

    return
  }

  if (file.size > 8 * 1024 * 1024) {

    errors.avatar =
      'That picture is too big. Choose one under 8 MB.'

    return
  }

  processingPhoto.value = true

  try {

    pending.value = await resizeToDataUrl(file)

  } catch (err: unknown) {

    errors.avatar =
      err instanceof Error
        ? err.message
        : 'Could not read this picture.'

  } finally {

    processingPhoto.value = false

  }
}


/* =========================================
   REMOVE PROFILE PHOTO
========================================= */

function removePhoto() {
  if (busy.value || processingPhoto.value) return

  delete errors.avatar

  pending.value = null
}


/* =========================================
   SAVE PROFILE
========================================= */

async function save() {

  if (busy.value || processingPhoto.value) return

  clearErrors()

  busy.value = true

  try {

    const body: {
      name: string
      contact: string
      avatar?: string | null
    } = {
      name: form.name.trim(),
      contact: form.contact.trim()
    }

    if (pending.value !== undefined) {
      body.avatar = pending.value
    }

    const updated = await service.update(body)

    if (auth.user) {

      auth.user = {
        ...auth.user,
        name: updated.name
      }

    }

    savedContact.value = updated.contact

    avatar.value = updated.avatar

    pending.value = undefined

    editing.value = false

    message.value = 'Profile saved.'

  } catch (e) {

    const err = toApiError(e)

    if (err.fields) {
      Object.assign(errors, err.fields)
    }

    banner.value = err.message

  } finally {

    busy.value = false

  }
}
</script>

<template>

  <div class="card profile">

    <!-- PROFILE AVATAR -->

    <div
      class="big-avatar"
      style="overflow: hidden; padding: 0"
      :aria-hidden="!preview"
    >

      <img
        v-if="preview"
        :src="preview"
        alt="Your profile picture"
        style="
          width: 100%;
          height: 100%;
          object-fit: cover;
        "
      />

      <template v-else>
        {{ initial }}
      </template>

    </div>


    <!-- PROFILE VIEW MODE -->

    <template v-if="!editing">

      <span class="tag">
        {{
          auth.status === 'suspended'
            ? 'Suspended'
            : 'Active'
        }}
      </span>

      <h1 style="margin: 8px 0 0; font-size: 1.4rem">
        {{ auth.user?.name }}
      </h1>

      <p class="meta" style="font-size: 0.85rem">
        {{ roleLabel }}
      </p>

      <p class="meta">
        {{ auth.user?.email }}
      </p>

      <p v-if="savedContact" class="meta">
        {{ savedContact }}
      </p>

      <slot />

      <p
        v-if="message"
        role="status"
        style="
          background: #e6f2ea;
          padding: 10px;
          border-radius: 8px;
          margin: 12px 0 0;
        "
      >
        {{ message }}
      </p>

      <button
        type="button"
        class="btn-outline"
        style="margin-top: 14px"
        @click="startEdit"
      >
        Edit profile
      </button>

    </template>


    <!-- PROFILE EDIT MODE -->

    <form
      v-else
      novalidate
      style="text-align: left; margin-top: 14px"
      @submit.prevent="save"
    >

      <!-- ERROR BANNER -->

      <p
        v-if="banner"
        role="alert"
        style="
          background: #fbeaea;
          color: #9b1c1c;
          padding: 10px;
          border-radius: 8px;
        "
      >
        {{ banner }}
      </p>


      <!-- PHOTO ACTIONS -->

      <div
        class="card-actions"
        style="
          justify-content: center;
          margin-bottom: 12px;
        "
      >

        <button
          type="button"
          :disabled="busy || processingPhoto"
          @click="fileInput?.click()"
        >
          {{
            processingPhoto
              ? 'Processing photo...'
              : preview
                ? 'Change photo'
                : 'Add photo'
          }}
        </button>

        <button
          v-if="preview"
          type="button"
          class="btn-danger"
          :disabled="busy || processingPhoto"
          @click="removePhoto"
        >
          Remove photo
        </button>

      </div>


      <!-- HIDDEN FILE INPUT -->

      <input
        ref="fileInput"
        type="file"
        accept="image/*"
        :disabled="busy || processingPhoto"
        hidden
        @change="onFile"
      />


      <!-- PHOTO ERROR -->

      <p
        v-if="errors.avatar"
        role="alert"
        style="
          color: #9b1c1c;
          text-align: center;
        "
      >
        {{ errors.avatar }}
      </p>


      <!-- FULL NAME -->

      <div style="margin-bottom: 12px">

        <label for="p-name">
          Full name
        </label>

        <input
          id="p-name"
          v-model="form.name"
          class="search"
          autocomplete="name"
          :aria-invalid="!!errors.name"
          :disabled="busy"
        />

        <small
          v-if="errors.name"
          style="color: #9b1c1c"
        >
          {{ errors.name }}
        </small>

      </div>


      <!-- CONTACT NUMBER -->

      <div style="margin-bottom: 12px">

        <label for="p-contact">
          Contact number
        </label>

        <input
          id="p-contact"
          v-model="form.contact"
          class="search"
          inputmode="numeric"
          placeholder="09123456789"
          autocomplete="tel"
          :aria-invalid="!!errors.contact"
          :disabled="busy"
        />

        <small
          v-if="errors.contact"
          style="color: #9b1c1c"
        >
          {{ errors.contact }}
        </small>

      </div>


      <!-- EMAIL ADDRESS -->

      <div>

        <label for="p-email">
          Email
        </label>

        <input
          id="p-email"
          :value="auth.user?.email"
          class="search"
          disabled
        />

        <small class="meta">
          Email cannot be changed here.
        </small>

      </div>


      <!-- SAVE AND CANCEL BUTTONS -->

      <div class="card-actions">

        <button
          type="submit"
          class="btn-primary"
          :disabled="busy || processingPhoto"
        >
          {{ busy ? 'Saving...' : 'Save changes' }}
        </button>

        <button
          type="button"
          :disabled="busy || processingPhoto"
          @click="cancel"
        >
          Cancel
        </button>

      </div>

    </form>

  </div>

</template>

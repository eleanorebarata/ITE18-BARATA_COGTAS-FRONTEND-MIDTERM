
<script setup lang="ts">
import { useDriverService } from '~/services/driver'

definePageMeta({ middleware: ['auth', 'role'], role: 'driver' })

const auth = useAuthStore()
const service = useDriverService()

const { data: profile } = await useAsyncData(
  'driver-profile',
  () => service.profile(),
  { server: false }
)

async function logout() {
  auth.logout()
  await navigateTo('/auth/driver-login')
}
</script>

<template>
  <main class="page">

    <!-- DRIVER PROFILE -->
    <ProfileCard role-label="Driver account">
      <template v-if="profile">
        <p class="meta">
          {{ profile.vehicleType }}
          &middot;
          Plate
          <strong>{{ profile.plateNumber }}</strong>
        </p>

        <span
          class="tag"
          :style="profile.plateVerified
            ? ''
            : 'background: #fdf3cc; color: #5c4400'"
        >
          {{ profile.plateVerified
            ? 'Plate verified'
            : 'Plate waiting for verification'
          }}
        </span>
      </template>
    </ProfileCard>

    <!-- ACCOUNT OPTIONS -->
    <div class="card flush">

      <!-- MY REPORTS -->
             <NuxtLink to="/driver/wallet" class="row">
                  <NuxtLink to="/driver/gcash" class="row">
        <span class="ico-circle"><AppIcon name="tag" :size="20" /></span>
        <span class="grow">My GCash<span class="meta" style="display: block; font-weight: 400">Number and QR code for passengers</span></span>
        <AppIcon name="chevron" :size="18" class="chev" />
      </NuxtLink>
      
        <span class="ico-circle"><AppIcon name="tag" :size="20" /></span>
        <span class="grow">My wallet<span class="meta" style="display: block; font-weight: 400">Online payments from passengers</span></span>
        <AppIcon name="chevron" :size="18" class="chev" />
      </NuxtLink>

      <NuxtLink to="/reports" class="row">
        <span class="ico-circle">
          <AppIcon name="flag" :size="20" />
        </span>

        <span class="grow">
          My reports
          <span
            class="meta"
            style="display: block; font-weight: 400"
          >
            Reports you sent about passengers
          </span>
        </span>

        <AppIcon name="chevron" :size="18" class="chev" />
      </NuxtLink>

      <!-- ROUTES AND FARES -->
      <NuxtLink to="/routes" class="row">
        <span class="ico-circle">
          <AppIcon name="tag" :size="20" />
        </span>

        <span class="grow">
          Routes and fares
          <span
            class="meta"
            style="display: block; font-weight: 400"
          >
            See the fare rules
          </span>
        </span>

        <AppIcon name="chevron" :size="18" class="chev" />
      </NuxtLink>

      <!-- MOBILE LOGOUT ONLY -->
      <button
        type="button"
        class="row danger mobile-account-logout"
        @click="logout"
      >
        <span
          class="ico-circle"
          style="background: #fbeaea; color: #9b1c1c"
        >
          <AppIcon name="logout" :size="20" />
        </span>

        <span class="grow">
          Log out
          <span
            class="meta"
            style="display: block; font-weight: 400"
          >
            End this session securely
          </span>
        </span>

        <AppIcon name="chevron" :size="18" class="chev" />
      </button>

    </div>
  </main>
</template>

<style scoped>
/* Hide account logout on desktop */
.mobile-account-logout {
  display: none !important;
}

/* Show account logout on mobile */
@media (max-width: 767px) {
  .mobile-account-logout {
    display: flex !important;
    width: 100%;
  }
}
</style>

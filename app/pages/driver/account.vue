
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
  <main class="page driver-account-page">

    <!-- DRIVER PROFILE -->
    <ProfileCard role-label="Driver account">
      <template v-if="profile">
        <p class="meta">
          {{ profile.vehicleType }}
          &middot;
          Plate <strong>{{ profile.plateNumber }}</strong>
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
    <section class="card flush account-options">

      <NuxtLink to="/driver/gcash" class="row">
        <span class="ico-circle">
          <AppIcon name="qr-code" :size="20" />
        </span>
        <span class="grow">
          My GCash
          <span class="meta option-description">
            Number and QR code for passengers
          </span>
        </span>
        <AppIcon name="chevron" :size="18" class="chev" />
      </NuxtLink>

      <NuxtLink to="/driver/wallet" class="row">
        <span class="ico-circle">
          <AppIcon name="wallet" :size="20" />
        </span>
        <span class="grow">
          My Wallet
          <span class="meta option-description">
            View your online earnings and payment history
          </span>
        </span>
        <AppIcon name="chevron" :size="18" class="chev" />
      </NuxtLink>

      <NuxtLink to="/reports" class="row">
        <span class="ico-circle">
          <AppIcon name="flag" :size="20" />
        </span>
        <span class="grow">
          My reports
          <span class="meta option-description">
            Reports you sent about passengers
          </span>
        </span>
        <AppIcon name="chevron" :size="18" class="chev" />
      </NuxtLink>

      <NuxtLink to="/routes" class="row">
        <span class="ico-circle">
          <AppIcon name="map" :size="20" />
        </span>
        <span class="grow">
          Routes and fares
          <span class="meta option-description">
            See the fare rules
          </span>
        </span>
        <AppIcon name="chevron" :size="18" class="chev" />
      </NuxtLink>

      <!-- MOBILE LOGOUT -->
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
          <span class="meta option-description">
            End this session securely
          </span>
        </span>

        <AppIcon name="chevron" :size="18" class="chev" />
      </button>

    </section>
  </main>
</template>

<style scoped>
.account-options {
  overflow: hidden;
  border-radius: 20px;
}

.option-description {
  display: block;
  font-weight: 400;
  margin-top: 4px;
  line-height: 1.5;
}

.mobile-account-logout {
  display: none !important;
}

@media (max-width: 767px) {
  .mobile-account-logout {
    display: flex !important;
    width: 100%;
  }
}
</style>

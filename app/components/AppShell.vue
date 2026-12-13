
<script setup lang="ts">
import { useProfileService } from '~/services/profile'

type Tab = {
  to: string
  label: string
  icon: string
  exact?: boolean
  also?: string[]
  query?: Record<string, string>
}

const props = defineProps<{
  tabs: Tab[]
  home: string
  loginTo: string
  minimal?: boolean
  driver?: boolean
}>()

const auth = useAuthStore()
const route = useRoute()
const avatar = useAvatar()
const profileService = useProfileService()

const initial = computed(() =>
  (auth.user?.name ?? '?').charAt(0).toUpperCase()
)

const within = (path: string, base: string) =>
  path === base || path.startsWith(base + '/')

const isActive = (t: Tab) => {
  if (t.query) {
    const currentTab = route.query.tab || 'requests'
    return route.path === t.to && currentTab === t.query.tab
  }

  return t.exact
    ? route.path === t.to
    : [t.to, ...(t.also ?? [])].some(b => within(route.path, b))
}

const accountTab = computed(() =>
  props.tabs.find(t => t.label === 'Account')
)

const topTabs = computed(() =>
  props.tabs.filter(t => t.label !== 'Account')
)

const profileTo = computed(() =>
  accountTab.value?.to ?? props.home
)

const profileActive = computed(() =>
  accountTab.value ? isActive(accountTab.value) : false
)

async function loadAvatar() {
  avatar.value = null

  if (!auth.user) return

  try {
    avatar.value = (await profileService.get()).avatar
  } catch {
    // Keep the letter avatar.
  }
}

onMounted(loadAvatar)
watch(() => auth.user?.id, loadAvatar)

async function logout() {
  auth.logout()
  await navigateTo(props.loginTo)
}

function tabTo(t: Tab) {
  if (!t.query) return t.to

  return {
    path: t.to,
    query: t.query
  }
}
</script>

<template>
  <div
    class="shell"
    :class="{
      'is-app': minimal && !driver,
      'is-driver': driver
    }"
  >

    <!-- DRIVER DESKTOP SIDEBAR -->
    <aside v-if="driver" class="driver-sidebar">

      <NuxtLink :to="home" class="driver-brand">
        <BrandMark />

        <span class="brand-text">
          <strong>CSU Mobility</strong>
          <small>Caraga State University</small>
        </span>
      </NuxtLink>

      <p class="sidebar-label">WORKSPACE</p>

      <nav class="driver-side-nav" aria-label="Driver navigation">

        <NuxtLink
          v-for="t in tabs"
          :key="t.label"
          :to="tabTo(t)"
          :class="{ 'is-active': isActive(t) }"
          :aria-current="isActive(t) ? 'page' : undefined"
        >
          <AppIcon :name="t.icon" :size="20" />
          <span>{{ t.label }}</span>
        </NuxtLink>

      </nav>

      <!-- DRIVER PROFILE AND LOGOUT -->
      <div class="driver-sidebar-bottom">

        <div class="driver-sidebar-profile">
          <strong>{{ auth.user?.name || 'Test Driver' }}</strong>
          <span>Driver account</span>
        </div>

        <button
          type="button"
          class="driver-sidebar-logout"
          @click="logout"
        >
          <AppIcon name="logout" :size="18" />
          <span>Log out</span>
        </button>

      </div>
    </aside>

    <!-- ORIGINAL HEADER FOR OTHER ROLES -->
    <header v-if="!driver" class="appbar">

      <NuxtLink :to="home" class="brand">
        <BrandMark />

        <span class="brand-text">
          <strong>CSU Mobility</strong>
          <small>Caraga State University</small>
        </span>
      </NuxtLink>

      <nav class="topnav" aria-label="Main">
        <NuxtLink
          v-for="t in topTabs"
          :key="t.to"
          :to="tabTo(t)"
          :class="{ 'is-active': isActive(t) }"
        >
          {{ t.label }}
        </NuxtLink>
      </nav>

      <div class="appbar-right" :class="{ 'mobile-hide': minimal }">

        <NuxtLink
          :to="profileTo"
          class="profile-link"
          :class="{ 'is-active': profileActive }"
          aria-label="My account"
        >
          <span class="avatar" aria-hidden="true" style="overflow: hidden">
            <img
              v-if="avatar"
              :src="avatar"
              alt=""
              style="width: 100%; height: 100%; object-fit: cover"
            />
            <template v-else>{{ initial }}</template>
          </span>

          <span class="who">{{ auth.user?.name }}</span>
        </NuxtLink>

        <button
          type="button"
          class="btn-ghost"
          aria-label="Log out"
          @click="logout"
        >
          <AppIcon name="logout" :size="18" />
          <span>Log out</span>
        </button>

      </div>
    </header>

    <!-- PAGE CONTENT -->
    <div class="content">
      <slot />
    </div>

    <!-- MOBILE BOTTOM NAVIGATION -->
    <nav class="tabbar" aria-label="Main">

      <NuxtLink
        v-for="t in tabs"
        :key="t.label"
        :to="tabTo(t)"
        :class="{ 'is-active': isActive(t) }"
        :aria-current="isActive(t) ? 'page' : undefined"
      >
        <span class="tab-ico">
          <AppIcon :name="t.icon" :size="20" />
        </span>

        <span>{{ t.label }}</span>
      </NuxtLink>

    </nav>

  </div>
</template>

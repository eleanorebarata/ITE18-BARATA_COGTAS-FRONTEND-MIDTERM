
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
  props.tabs.find(t => ['Account', 'Profile'].includes(t.label))
)

const notificationsTab = computed(() =>
  props.tabs.find(t => t.label === 'Notifications')
)

const topTabs = computed(() =>
  props.tabs.filter(t => !['Account', 'Profile'].includes(t.label))
)

const profileTo = computed(() =>
  accountTab.value?.to ?? props.home
)

const profileActive = computed(() =>
  accountTab.value ? isActive(accountTab.value) : false
)

function tabTo(t: Tab) {
  if (!t.query) return t.to

  return {
    path: t.to,
    query: t.query
  }
}

const notificationsTo = computed(() =>
  notificationsTab.value
    ? tabTo(notificationsTab.value)
    : '/user/notifications'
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

    <!-- PASSENGER HEADER -->
    <header v-if="!driver" class="appbar">

      <!-- BRAND -->
      <NuxtLink :to="home" class="brand">
        <BrandMark />

        <span class="brand-text">
          <strong>CSU Mobility</strong>
          <small>Caraga State University</small>
        </span>
      </NuxtLink>

      <!-- DESKTOP NAVIGATION -->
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

      <!-- DESKTOP PROFILE -->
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

      <!-- MOBILE HEADER ACTIONS -->
      <div v-if="minimal" class="mobile-header-actions">

        <!-- WHITE OUTLINE NOTIFICATION BELL -->
        <NuxtLink
          :to="notificationsTo"
          class="header-icon-button"
          aria-label="Notifications"
        >
          <AppIcon name="bell" :size="26" />
        </NuxtLink>

        <!-- PROFILE AVATAR -->
        <NuxtLink
          :to="profileTo"
          class="header-profile-avatar"
          aria-label="My profile"
        >
          <img
            v-if="avatar"
            :src="avatar"
            alt="Profile picture"
          />

          <span v-else>
            {{ initial }}
          </span>
        </NuxtLink>

      </div>

    </header>

    <!-- PAGE CONTENT -->
    <div class="content">
      <slot />
    </div>

  
<!-- DRIVER MOBILE BOTTOM NAVIGATION -->
<nav
  v-if="driver"
  class="tabbar driver-tabbar"
  aria-label="Driver navigation"
>
  <NuxtLink
    v-for="t in tabs"
    :key="t.label"
    :to="tabTo(t)"
    :class="{ 'is-active': isActive(t) }"
    :aria-current="isActive(t) ? 'page' : undefined"
  >
    <span class="tab-ico">
      <AppIcon :name="t.icon" :size="21" />
    </span>

    <span class="tab-label">{{ t.label }}</span>
  </NuxtLink>
</nav>

<!-- PASSENGER MOBILE BOTTOM NAVIGATION -->
<nav
  v-if="!driver"
  class="tabbar passenger-tabbar"
  aria-label="Passenger navigation"
>
  <NuxtLink
    v-for="t in tabs"
    :key="t.label"
    :to="tabTo(t)"
    :class="{
      'is-active': isActive(t),
      'tab-book': t.label === 'Book'
    }"
    :aria-current="isActive(t) ? 'page' : undefined"
    :aria-label="t.label"
  >
    <template v-if="t.label === 'Book'">
      <span class="book-floating-icon">
        <span class="book-plus"></span>
      </span>

      <span class="tab-label">Book</span>
    </template>

    <template v-else>
      <span class="tab-ico">
        <AppIcon
          :name="t.label === 'Activity' ? 'history' : t.icon"
          :size="22"
        />
      </span>

      <span class="tab-label">{{ t.label }}</span>
    </template>
  </NuxtLink>
</nav>

      

  </div>
</template>

<style>scoped>
/* MOBILE HEADER */
.mobile-header-actions {
  display: none;
}

@media (max-width: 768px) {

  .mobile-header-actions {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    margin-left: auto;
    flex-shrink: 0;
  }

  /* NOTIFICATION BELL */
  .header-icon-button {
    width: 42px;
    height: 42px;
    min-width: 42px;

    display: flex;
    align-items: center;
    justify-content: center;

    color: #ffffff !important;
    text-decoration: none;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .header-icon-button :deep(svg) {
    color: #ffffff !important;
    stroke: #ffffff !important;
    opacity: 1 !important;
    stroke-width: 2.2px !important;
    fill: none !important;
  }

  .header-icon-button:active {
    background: rgba(255, 255, 255, 0.15);
  }

  /* PROFILE AVATAR */
  .header-profile-avatar {
    width: 42px;
    height: 42px;
    min-width: 42px;

    display: flex;
    align-items: center;
    justify-content: center;

    overflow: hidden;
    border-radius: 50%;

    background: #17613d;
    border: 2px solid #ffffff;

    color: #ffffff;
    font-size: 16px;
    font-weight: 700;
    text-decoration: none;
  }

  .header-profile-avatar img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .appbar .brand {
    flex: 1;
    min-width: 0;
  }

  /* PASSENGER BOTTOM NAVIGATION */
  .passenger-tabbar {
    position: fixed !important;
    left: 12px !important;
    right: 12px !important;
    bottom: max(12px, env(safe-area-inset-bottom)) !important;

    height: 76px !important;
    padding: 7px 8px 8px !important;

    display: grid !important;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    align-items: end;

    background: #ffffff !important;
    border: 1px solid rgba(23, 97, 61, 0.08);
    border-radius: 28px !important;

    box-shadow: 0 8px 30px rgba(20, 55, 38, 0.12) !important;

    z-index: 1000;
    overflow: visible !important;
  }

  .passenger-tabbar > a {
    position: relative;
    min-width: 0;
    height: 100%;

    display: flex !important;
    flex-direction: column;
    align-items: center;
    justify-content: flex-end;

    gap: 3px;
    padding: 0 2px 2px;

    color: #68736d;
    text-decoration: none;
    font-size: 12px;
    font-weight: 500;
    white-space: nowrap;
    overflow: visible;
  }

  /* NORMAL ICONS */
  .passenger-tabbar .tab-ico {
    width: 38px;
    height: 34px;

    display: flex;
    align-items: center;
    justify-content: center;

    border-radius: 22px;
    color: #68736d;

    transition: background 0.2s ease, color 0.2s ease;
  }

  /* ACTIVE NAVIGATION */
  .passenger-tabbar > a.is-active:not(.tab-book) .tab-ico {
    background: #17613d;
    color: #ffffff;
  }

  .passenger-tabbar > a.is-active:not(.tab-book) {
    color: #17613d;
    font-weight: 700;
  }

  .passenger-tabbar .tab-label {
    line-height: 16px;
  }

  /* CENTER BOOK BUTTON */
  .passenger-tabbar > a.tab-book {
    position: relative;
    justify-content: flex-end;
    gap: 3px;
    overflow: visible;
    color: #68736d;
  }

  .book-floating-icon {
    position: absolute;
    left: 50%;
    top: -26px;
    transform: translateX(-50%);

    width: 68px;
    height: 68px;

    display: flex;
    align-items: center;
    justify-content: center;

    background: #17613d;
    border: 5px solid #ffffff;
    border-radius: 50%;

    box-shadow:
      0 5px 14px rgba(23, 97, 61, 0.25),
      0 2px 5px rgba(0, 0, 0, 0.08);

    transition: transform 0.2s ease;
  }

  /* WHITE PLUS SIGN */
  .book-plus {
    position: relative;
    display: block;
    width: 25px;
    height: 25px;
  }

  .book-plus::before,
  .book-plus::after {
    content: "";
    position: absolute;
    display: block;
    background: #ffffff;
    border-radius: 2px;
  }

  .book-plus::before {
    width: 25px;
    height: 3px;
    top: 11px;
    left: 0;
  }

  .book-plus::after {
    width: 3px;
    height: 25px;
    top: 0;
    left: 11px;
  }

  .passenger-tabbar > a.tab-book:active .book-floating-icon {
    transform: translateX(-50%) scale(0.94);
  }

  /* PAGE CONTENT CLEARANCE */
  .is-app .content {
    padding-bottom: 110px;
  }
}


/* =========================================
   DRIVER MOBILE BOTTOM NAVIGATION
========================================= */


/* =========================================
   DRIVER MOBILE BOTTOM NAVIGATION
========================================= */

.driver-tabbar {
  display: none;
}

@media (max-width: 768px) {

  .shell.is-driver .driver-sidebar {
    display: none !important;
  }

  .shell.is-driver .driver-tabbar {
    position: fixed !important;
    display: flex !important;
    visibility: visible !important;
    opacity: 1 !important;

    left: 12px !important;
    right: 12px !important;
    bottom: max(12px, env(safe-area-inset-bottom)) !important;

    width: auto !important;
    height: 76px !important;

    align-items: center;
    justify-content: space-around;

    padding: 7px 5px !important;

    background: #ffffff !important;
    border: 1px solid #e2e9e4;
    border-radius: 22px;

    box-shadow: 0 8px 28px rgba(25, 60, 40, 0.12);

    z-index: 9999 !important;
  }

  /* Individual navigation items */
  .shell.is-driver .driver-tabbar > a {
    flex: 1;
    min-width: 0;
    height: 100%;

    display: flex !important;
    flex-direction: column;
    align-items: center;
    justify-content: center;

    gap: 5px;

    background: transparent !important;
    color: #78847c !important;

    text-decoration: none;
    font-size: 11px;
    font-weight: 600;

    border-radius: 12px;
    box-shadow: none !important;
  }

  /* Icon container */
  .shell.is-driver .driver-tabbar .tab-ico {
    width: 38px;
    height: 34px;

    display: flex;
    align-items: center;
    justify-content: center;

    color: #78847c !important;
    background: transparent !important;
    border-radius: 20px;
  }

  /* Active icon only */
  .shell.is-driver .driver-tabbar > a.is-active {
    background: transparent !important;
    color: #17613d !important;
    font-weight: 700;
  }

  .shell.is-driver .driver-tabbar > a.is-active .tab-ico {
    background: #e8f2eb !important;
    color: #17613d !important;
  }

  .shell.is-driver .driver-tabbar .tab-label {
    line-height: 15px;
  }

  /* Content clearance */
  .shell.is-driver .content {
    margin-left: 0 !important;
    padding-bottom: 115px !important;
  }
}

</style>

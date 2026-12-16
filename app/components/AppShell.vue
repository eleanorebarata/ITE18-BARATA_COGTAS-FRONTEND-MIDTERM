<script setup lang="ts">
import { useProfileService } from '~/services/profile'
//Header, bottom tab bar (phone), side navigation (desktop), logout
//passenger and driver layouts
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

const campusLogo = '/csu-logo.png'

const isBookingPage = computed(() =>
  !props.driver &&
  route.path.replace(/\/$/, '') === '/user/book'
)

const initials = computed(() =>
  (auth.user?.name || 'Passenger')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(name => name.charAt(0).toUpperCase())
    .join('')
)

let avatarRequest = 0

async function loadAvatar() {
  const request = ++avatarRequest

  if (props.driver) return

  avatar.value = null

  if (!auth.user) return

  try {
    const profile = await profileService.get()

    if (request === avatarRequest) {
      avatar.value = profile.avatar
    }
  } catch {
    // Display initials when no profile photo is available.
  }
}

onMounted(loadAvatar)

watch(() => auth.user?.id, loadAvatar)

onBeforeUnmount(() => {
  avatarRequest++
})

const within = (path: string, base: string) =>
  path === base || path.startsWith(base + '/')

const isActive = (t: Tab) => {
  if (t.query) {
    const currentTab = route.query.tab || 'requests'

    return route.path === t.to &&
      currentTab === t.query.tab
  }

  return t.exact
    ? route.path === t.to
    : [t.to, ...(t.also ?? [])].some(b =>
        within(route.path, b)
      )
}

const passengerSidebarTabs = computed(() => {
  const groups = [
    ['Home'],
    ['Places', 'Place'],
    ['Book'],
    ['Activity'],
    ['Profile', 'Account']
  ]

  return groups
    .map(labels =>
      props.tabs.find(t => labels.includes(t.label))
    )
    .filter((t): t is Tab => t !== undefined)
})

function tabTo(t: Tab) {
  if (!t.query) return t.to

  return {
    path: t.to,
    query: t.query
  }
}

function passengerLabel(t: Tab) {
  if (['Account', 'Profile'].includes(t.label)) {
    return 'Profile'
  }

  if (t.label === 'Place') {
    return 'Places'
  }

  return t.label
}

async function logout() {
  if (!props.driver) {
    avatarRequest++
    avatar.value = null
  }

  auth.logout()

  await navigateTo(props.loginTo)
}
</script>

<template>
  <div
    class="shell"
    :class="{
      'is-app': minimal && !driver,
      'is-driver': driver,
      'passenger-shell': !driver,
      'is-booking': isBookingPage
    }"
  >

    <!-- =====================================
         EXISTING DRIVER SIDEBAR
    ====================================== -->

    <aside
      v-if="driver"
      class="driver-sidebar"
    >
      <NuxtLink
        :to="home"
        class="driver-brand"
      >
        <BrandMark />

        <span class="brand-text">
          <strong>CSU Mobility</strong>
          <small>Caraga State University</small>
        </span>
      </NuxtLink>

      <p class="sidebar-label">
        WORKSPACE
      </p>

      <nav
        class="driver-side-nav"
        aria-label="Driver navigation"
      >
        <NuxtLink
          v-for="t in tabs"
          :key="t.label"
          :to="tabTo(t)"
          :class="{ 'is-active': isActive(t) }"
          :aria-current="
            isActive(t) ? 'page' : undefined
          "
        >
          <AppIcon
            :name="t.icon"
            :size="20"
          />

          <span>{{ t.label }}</span>
        </NuxtLink>
      </nav>

      <div class="driver-sidebar-bottom">

        <div class="driver-sidebar-profile">
          <strong>
            {{ auth.user?.name || 'Test Driver' }}
          </strong>

          <span>Driver account</span>
        </div>

        <button
          type="button"
          class="driver-sidebar-logout"
          @click="logout"
        >
          <AppIcon
            name="logout"
            :size="18"
          />

          <span>Log out</span>
        </button>

      </div>
    </aside>

    <!-- =====================================
         PASSENGER MOBILE HEADER
         HIDDEN DURING BOOKING
    ====================================== -->

   <header
  v-if="!isBookingPage"
  class="appbar passenger-header"
  :class="{ 'driver-mobile-header': driver }"
>
      <NuxtLink
        :to="home"
        class="brand"
      >
        <img
          :src="campusLogo"
          class="passenger-campus-logo"
          alt="Caraga State University logo"
        />

        <span class="brand-text">
          <strong>CSU Mobility</strong>
          <small>Caraga State University</small>
        </span>
      </NuxtLink>
    </header>

    <!-- =====================================
         PASSENGER DESKTOP SIDEBAR
    ====================================== -->

    <aside
      v-if="!driver"
      class="passenger-sidebar"
    >

      <!-- CSU LOGO -->

      <NuxtLink
        :to="home"
        class="passenger-brand"
      >
        <img
          :src="campusLogo"
          class="passenger-campus-logo"
          alt="Caraga State University logo"
        />

        <span class="passenger-brand-text">
          <strong>CSU Mobility</strong>
          <small>Caraga State University</small>
        </span>
      </NuxtLink>

      <!-- DESKTOP NAVIGATION -->

      <nav
        class="passenger-side-nav"
        aria-label="Passenger desktop navigation"
      >
        <NuxtLink
          v-for="t in passengerSidebarTabs"
          :key="t.label"
          :to="tabTo(t)"
          :class="{ 'is-active': isActive(t) }"
          :aria-current="
            isActive(t) ? 'page' : undefined
          "
        >

          <!-- BOOKING ICON -->

          <svg
            v-if="t.label === 'Book'"
            class="sidebar-book-icon"
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <rect
              x="3"
              y="5"
              width="18"
              height="16"
              rx="2"
            />

            <path d="M16 3v4" />
            <path d="M8 3v4" />
            <path d="M3 10h18" />
          </svg>

          <AppIcon
            v-else
            :name="
              t.label === 'Activity'
                ? 'history'
                : t.icon
            "
            :size="20"
          />

          <span>
            {{ passengerLabel(t) }}
          </span>

        </NuxtLink>
      </nav>

      <!-- SIDEBAR FOOTER -->

      <div class="passenger-sidebar-bottom">

        <!-- LOGOUT -->

        <button
          type="button"
          class="passenger-sidebar-logout"
          @click="logout"
        >
          <AppIcon
            name="logout"
            :size="19"
          />

          <span>Log out</span>
        </button>

        <div class="sidebar-divider"></div>

        <!-- PASSENGER PROFILE -->

        <div class="sidebar-account">

          <span
            class="sidebar-initials"
            :class="{ 'has-photo': !!avatar }"
          >
            <img
              v-if="avatar"
              :src="avatar"
              class="sidebar-profile-photo"
              alt="Your profile picture"
            />

            <template v-else>
              {{ initials }}
            </template>
          </span>

          <div class="sidebar-account-text">
            <strong>
              {{ auth.user?.name || 'Passenger' }}
            </strong>

            <small>Passenger account</small>
          </div>

        </div>
      </div>
    </aside>

    <!-- =====================================
         MAIN CONTENT
    ====================================== -->

    <div class="content">
      <slot />
    </div>

    <!-- =====================================
         EXISTING DRIVER MOBILE NAVIGATION
    ====================================== -->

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
        :aria-current="
          isActive(t) ? 'page' : undefined
        "
      >
        <span class="tab-ico">
          <AppIcon
            :name="t.icon"
            :size="21"
          />
        </span>

        <span class="tab-label">
          {{ t.label }}
        </span>
      </NuxtLink>
    </nav>

    <!-- =====================================
         PASSENGER MOBILE NAVIGATION
         HIDDEN DURING BOOKING
    ====================================== -->

    <nav
      v-if="!driver && !isBookingPage"
      class="tabbar passenger-tabbar"
      aria-label="Passenger navigation"
    >
      <NuxtLink
        v-for="t in passengerSidebarTabs"
        :key="t.label"
        :to="tabTo(t)"
        :class="{
          'is-active': isActive(t),
          'tab-book': t.label === 'Book'
        }"
        :aria-current="
          isActive(t) ? 'page' : undefined
        "
        :aria-label="passengerLabel(t)"
      >

        <!-- FLOATING BOOK BUTTON -->

        <template v-if="t.label === 'Book'">

          <span class="book-floating-icon">
            <span class="book-plus"></span>
          </span>

          <span class="tab-label">
            Book
          </span>

        </template>

        <!-- OTHER NAVIGATION ITEMS -->

        <template v-else>

          <span class="tab-ico">
            <AppIcon
              :name="
                t.label === 'Activity'
                  ? 'history'
                  : t.icon
              "
              :size="22"
            />
          </span>

          <span class="tab-label">
            {{ passengerLabel(t) }}
          </span>

        </template>

      </NuxtLink>
    </nav>

  </div>
</template>
<style scoped>

/* =========================================
   PASSENGER SHELL
========================================= */

.shell.passenger-shell {
  --sidebar-width: 220px;
  --sidebar-green: #17613d;
  --sidebar-gold: #f2ce65;

  display: block !important;

  width: 100% !important;
  max-width: none !important;

  height: auto !important;
  min-height: 100dvh;

  margin: 0 !important;
  padding: 0 !important;

  overflow: visible !important;
  transform: none !important;

  background: #f5f7f4;

  box-sizing: border-box;
}

.passenger-sidebar {
  display: none;
}

/* =========================================
   ORIGINAL CSU CAMPUS LOGO
========================================= */

.passenger-campus-logo {
  display: block !important;

  width: 36px;
  height: 44px;
  min-width: 36px;

  object-fit: contain;

  background: transparent !important;

  border: none !important;
  border-radius: 0 !important;

  padding: 0 !important;

  flex-shrink: 0;

  box-shadow: none !important;
}

/* =========================================
   MOBILE HEADER
========================================= */

.passenger-shell > .passenger-header {
  position: relative !important;

  top: auto !important;
  bottom: auto !important;
  left: auto !important;
  right: auto !important;

  display: flex !important;

  align-items: center !important;
  justify-content: flex-start !important;

  width: 100% !important;
  max-width: none !important;

  margin: 0 !important;

  box-sizing: border-box;

  z-index: 40;
}

.passenger-header .brand {
  display: flex !important;

  align-items: center;

  min-width: 0;

  text-decoration: none;
}

/* =========================================
   DESKTOP AND TABLET
========================================= */

@media (min-width: 768px) {

  /* HIDE MOBILE HEADER */

  .passenger-shell > .passenger-header {
    display: none !important;
  }

  /* FIXED FULL-HEIGHT GREEN SIDEBAR */

  .passenger-shell > .passenger-sidebar {
    position: fixed !important;

    top: 0 !important;
    bottom: 0 !important;
    left: 0 !important;
    right: auto !important;

    display: flex !important;
    flex-direction: column !important;

    width: var(--sidebar-width) !important;

    height: 100dvh !important;
    min-height: 0 !important;
    max-height: 100dvh !important;

    margin: 0 !important;
    padding: 22px 20px 20px !important;

    background: var(--sidebar-green) !important;

    color: #ffffff;

    border: none !important;
    border-radius: 0 !important;

    transform: none !important;
    transition: none !important;

    visibility: visible !important;
    opacity: 1 !important;

    box-sizing: border-box;

    overflow: hidden !important;

    z-index: 1000;
  }

  /* SIDEBAR BRAND */

  .passenger-brand {
    display: flex;

    align-items: center;

    gap: 10px;

    width: 100%;

    min-width: 0;

    margin: 0 0 25px;
    padding: 0;

    color: #ffffff;

    text-decoration: none;

    flex-shrink: 0;
  }

  .passenger-brand .passenger-campus-logo {
    width: 36px !important;
    height: 44px !important;
    min-width: 36px !important;
  }

  .passenger-brand-text {
    display: flex;
    flex-direction: column;

    gap: 3px;

    min-width: 0;
  }

  .passenger-brand-text strong {
    color: #ffffff;

    font-size: 15px;
    font-weight: 750;

    line-height: 1.2;

    letter-spacing: -0.4px;

    white-space: nowrap;
  }

  .passenger-brand-text small {
    color: #dbe9df;

    font-size: 10px;
    font-weight: 400;

    line-height: 1.3;

    white-space: nowrap;
  }

  /* SIDEBAR NAVIGATION */

  .passenger-side-nav {
    display: flex !important;
    flex-direction: column !important;

    gap: 5px;

    flex: 1 1 auto;

    min-height: 0;

    overflow-y: auto;
    overflow-x: hidden;

    scrollbar-width: thin;
  }

  .passenger-side-nav > a {
    display: flex !important;

    align-items: center !important;

    gap: 12px;

    width: 100%;

    min-height: 39px !important;

    padding: 9px 12px !important;

    color: #f1f7f3 !important;

    background: transparent !important;

    border: none !important;
    border-radius: 10px !important;

    font-size: 13px !important;
    font-weight: 500 !important;

    line-height: 1.4;

    white-space: nowrap;

    text-decoration: none;

    box-sizing: border-box;

    flex-shrink: 0;

    transition:
      background 0.2s ease,
      color 0.2s ease;
  }

  .passenger-side-nav > a :deep(svg),
  .sidebar-book-icon {
    display: block !important;

    width: 19px !important;
    height: 19px !important;
    min-width: 19px !important;

    color: inherit !important;

    stroke: currentColor !important;

    flex-shrink: 0;
  }

  .sidebar-book-icon {
    fill: none !important;
  }

  .passenger-side-nav > a:hover {
    background:
      rgba(255, 255, 255, 0.09) !important;
  }

  .passenger-side-nav > a.is-active {
    color: #ffffff !important;

    background:
      rgba(255, 255, 255, 0.16) !important;

    font-weight: 650 !important;
  }

  /* SIDEBAR FOOTER */

  .passenger-sidebar-bottom {
    display: flex;
    flex-direction: column;

    gap: 15px;

    width: 100%;

    margin-top: auto;

    padding-top: 16px;

    flex-shrink: 0;
  }

  .passenger-sidebar-logout {
    display: flex !important;

    align-items: center;
    justify-content: flex-start;

    gap: 12px;

    width: 100%;

    min-height: 38px !important;

    padding: 8px 10px !important;

    color: #ffffff !important;

    background: transparent !important;

    border: none !important;
    border-radius: 8px !important;

    font-family: inherit;

    font-size: 13px !important;
    font-weight: 500 !important;

    box-shadow: none !important;

    cursor: pointer;
  }

  .passenger-sidebar-logout :deep(svg) {
    width: 19px;
    height: 19px;

    color: inherit;

    stroke: currentColor;

    flex-shrink: 0;
  }

  .passenger-sidebar-logout:hover {
    background:
      rgba(255, 255, 255, 0.1) !important;
  }

  .sidebar-divider {
    width: 100%;
    height: 1px;

    background:
      rgba(255, 255, 255, 0.18);
  }

  /* PASSENGER ACCOUNT */

  .sidebar-account {
    display: flex;

    align-items: center;

    gap: 10px;

    min-width: 0;
  }

  .sidebar-initials {
    display: flex;

    align-items: center;
    justify-content: center;

    width: 34px;
    height: 34px;
    min-width: 34px;

    background: var(--sidebar-gold);

    color: #174e32;

    border-radius: 50%;

    font-size: 12px;
    font-weight: 750;

    flex-shrink: 0;

    overflow: hidden;

    box-sizing: border-box;
  }

  /* DYNAMIC PROFILE PICTURE */

  .sidebar-initials.has-photo {
    background: transparent;

    border:
      2px solid rgba(255, 255, 255, 0.65);
  }

  .sidebar-profile-photo {
    display: block;

    width: 100%;
    height: 100%;

    object-fit: cover;
    object-position: center;

    border-radius: 50%;
  }

  .sidebar-account-text {
    display: flex;
    flex-direction: column;

    gap: 3px;

    min-width: 0;
  }

  .sidebar-account-text strong {
    color: #ffffff;

    font-size: 12px;
    font-weight: 650;

    line-height: 1.4;

    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .sidebar-account-text small {
    color: #dbe9df;

    font-size: 11px;

    line-height: 1.4;
  }

  /* KEYBOARD ACCESSIBILITY */

  .passenger-brand:focus-visible,
  .passenger-side-nav > a:focus-visible,
  .passenger-sidebar-logout:focus-visible {
    outline: 2px solid var(--sidebar-gold);
    outline-offset: -2px;
  }

  /* MAIN CONTENT */

  .passenger-shell > .content {
    display: block !important;

    width: calc(
      100% - var(--sidebar-width)
    ) !important;

    max-width: none !important;
    min-width: 0 !important;

    min-height: 100dvh;

    margin:
      0 0 0 var(--sidebar-width) !important;

    padding: 0 !important;

    overflow: visible !important;

    box-sizing: border-box;
  }

  .passenger-shell > .passenger-tabbar {
    display: none !important;
  }
}

/* =========================================
   TABLET
========================================= */

@media (768px <= width < 1024px) {

  .shell.passenger-shell {
    --sidebar-width: 190px;
  }

  .passenger-shell > .passenger-sidebar {
    padding: 20px 12px 16px !important;
  }

  .passenger-brand {
    gap: 8px;
  }

  .passenger-brand .passenger-campus-logo {
    width: 30px !important;
    height: 38px !important;
    min-width: 30px !important;
  }

  .passenger-brand-text strong {
    font-size: 14px;
  }

  .passenger-brand-text small {
    font-size: 9px;
  }

  .passenger-side-nav > a {
    min-height: 43px !important;

    padding: 10px !important;
  }
}

/* =========================================
   SHORT DESKTOP SCREENS
========================================= */

@media (min-width: 768px) and (max-height: 550px) {

  .passenger-shell > .passenger-sidebar {
    padding-top: 14px !important;
    padding-bottom: 12px !important;
  }

  .passenger-brand {
    margin-bottom: 14px;
  }

  .passenger-side-nav {
    gap: 3px;
  }

  .passenger-side-nav > a {
    min-height: 34px !important;

    padding: 6px 10px !important;
  }

  .passenger-sidebar-bottom {
    gap: 8px;

    padding-top: 8px;
  }
}

/* =========================================
   MOBILE
========================================= */

@media (width < 768px) {

  .passenger-shell > .passenger-header {
    display: flex !important;

    position: relative !important;

    top: auto !important;

    min-height: 64px;

    padding: 12px 18px !important;
  }

  .passenger-header .brand {
    gap: 10px;

    flex: 1;

    min-width: 0;
  }

  .passenger-header .brand .passenger-campus-logo {
    width: 34px !important;
    height: 40px !important;
    min-width: 34px !important;

    object-fit: contain;

    flex-shrink: 0;
  }

  .passenger-header .brand-text {
    min-width: 0;
  }

  .passenger-header .brand-text strong {
    font-size: 16px;
  }

  .passenger-header .brand-text small {
    font-size: 11px;
  }

  .passenger-shell > .passenger-sidebar {
    display: none !important;
  }

  .passenger-shell > .content {
    width: 100% !important;

    margin: 0 !important;

    padding-bottom: 110px !important;
  }

  /* FLOATING MOBILE NAVIGATION */

  .passenger-tabbar {
    position: fixed !important;

    left: 12px !important;
    right: 12px !important;

    bottom: max(
      12px,
      env(safe-area-inset-bottom)
    ) !important;

    height: 76px !important;

    padding: 7px 8px 8px !important;

    display: grid !important;

    grid-template-columns:
      repeat(5, minmax(0, 1fr));

    align-items: end;

    background: #ffffff !important;

    border:
      1px solid rgba(23, 97, 61, 0.08);

    border-radius: 28px !important;

    box-shadow:
      0 8px 30px
      rgba(20, 55, 38, 0.12) !important;

    z-index: 1000;

    overflow: visible !important;
  }

  .passenger-tabbar > a {
    position: relative;

    display: flex !important;
    flex-direction: column;

    align-items: center;
    justify-content: flex-end;

    gap: 3px;

    min-width: 0;
    height: 100%;

    padding: 0 2px 2px;

    color: #68736d;

    font-size: 12px;
    font-weight: 500;

    text-decoration: none;

    white-space: nowrap;
    overflow: visible;
  }

  .passenger-tabbar .tab-ico {
    display: flex;

    align-items: center;
    justify-content: center;

    width: 38px;
    height: 34px;

    border-radius: 22px;

    color: #68736d;
  }

  .passenger-tabbar
  > a.is-active:not(.tab-book) .tab-ico {
    background: #17613d;

    color: #ffffff;
  }

  .passenger-tabbar
  > a.is-active:not(.tab-book) {
    color: #17613d;

    font-weight: 700;
  }

  .passenger-tabbar .tab-label {
    line-height: 16px;
  }

  /* FLOATING BOOK BUTTON */

  .passenger-tabbar > a.tab-book {
    position: relative;

    justify-content: flex-end;

    overflow: visible;
  }

  .book-floating-icon {
    position: absolute;

    top: -26px;
    left: 50%;

    transform: translateX(-50%);

    display: flex;

    align-items: center;
    justify-content: center;

    width: 68px;
    height: 68px;

    background: #17613d;

    border: 5px solid #ffffff;
    border-radius: 50%;

    box-shadow:
      0 5px 14px rgba(23, 97, 61, 0.25),
      0 2px 5px rgba(0, 0, 0, 0.08);

    transition: transform 0.2s ease;
  }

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

  .passenger-tabbar
  > a.tab-book:active .book-floating-icon {
    transform:
      translateX(-50%) scale(0.94);
  }
}

/* =========================================
   MOBILE BOOKING MODE
========================================= */

@media (width < 768px) {

  /*
    Hide the original CSU Mobility header.

    The booking page has its own green
    Back to activity header.
  */

  .shell.passenger-shell.is-booking
  > .passenger-header {
    display: none !important;
  }

  /*
    Hide the floating bottom navigation
    throughout all three booking steps.
  */

  .shell.passenger-shell.is-booking
  > .passenger-tabbar {
    display: none !important;
  }

  /*
    Remove the bottom space previously
    reserved for the floating navigation.
  */

  .shell.passenger-shell.is-booking
  > .content {
    display: block !important;

    width: 100% !important;
    max-width: none !important;

    min-height: 100dvh;

    margin: 0 !important;
    padding: 0 !important;

    overflow: visible !important;

    box-sizing: border-box;
  }
}

/* =========================================
   EXISTING DRIVER MOBILE STYLES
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

    bottom: max(
      12px,
      env(safe-area-inset-bottom)
    ) !important;

    width: auto !important;
    height: 76px !important;

    align-items: center;
    justify-content: space-around;

    padding: 7px 5px !important;

    background: #ffffff !important;

    border: 1px solid #e2e9e4;
    border-radius: 22px;

    box-shadow:
      0 8px 28px rgba(25, 60, 40, 0.12);

    z-index: 9999 !important;
  }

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

  .shell.is-driver .driver-tabbar > a.is-active {
    background: transparent !important;
    color: #17613d !important;

    font-weight: 700;
  }

  .shell.is-driver
  .driver-tabbar > a.is-active .tab-ico {
    background: #e8f2eb !important;
    color: #17613d !important;
  }

  .shell.is-driver .driver-tabbar .tab-label {
    line-height: 15px;
  }

  .shell.is-driver .content {
    margin-left: 0 !important;
    padding-bottom: 115px !important;
  }
}

/* DRIVER MOBILE HEADER */

.shell.is-driver > .driver-mobile-header {
  display: none !important;
}

@media (max-width: 768px) {
  .shell.is-driver > .driver-mobile-header {
    display: flex !important;
    position: relative !important;
    inset: auto !important;

    align-items: center;
    justify-content: flex-start;

    width: 100% !important;
    max-width: none !important;
    min-height: 64px;

    margin: 0 !important;
    padding: 12px 18px !important;

    background: linear-gradient(110deg, #17613d, #124b35);
    color: #ffffff;

    box-sizing: border-box;
    flex-shrink: 0;
    z-index: 40;
  }

  .driver-mobile-header .brand {
    display: flex !important;
    align-items: center;
    gap: 10px;
    text-decoration: none;
  }

  .driver-mobile-header .passenger-campus-logo {
    width: 34px !important;
    height: 40px !important;
    min-width: 34px !important;
    object-fit: contain;
  }

  .driver-mobile-header .brand-text {
    display: flex;
    flex-direction: column;
  }

  .driver-mobile-header .brand-text strong {
    color: #ffffff;
    font-size: 16px;
    font-weight: 700;
    line-height: 1.2;
  }

  .driver-mobile-header .brand-text small {
    color: #dbe9df;
    font-size: 11px;
    line-height: 1.3;
  }
}

</style>
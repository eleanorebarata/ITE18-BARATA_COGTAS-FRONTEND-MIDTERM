
<script setup lang="ts">
import { useProfileService } from '~/services/profile'

type NavItem = {
  to: string
  label: string
  icon: string
  exact?: boolean
  also?: string[]
}

const props = defineProps<{
  links: NavItem[]
  portal: string
  home: string
  loginTo: string
}>()

const auth = useAuthStore()
const route = useRoute()
const avatar = useAvatar()
const profileService = useProfileService()
const drawer = ref<HTMLDialogElement>()

const isActive = (item: NavItem) => {
  if (item.exact) {
    return route.path === item.to
  }

  return [item.to, ...(item.also ?? [])].some(
    path =>
      route.path === path ||
      route.path.startsWith(path + '/')
  )
}

const pageTitle = computed(
  () => props.links.find(isActive)?.label ?? props.portal
)

const initials = computed(() =>
  (auth.user?.name ?? '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(word => word.charAt(0).toUpperCase())
    .join('')
)

function openMenu() {
  drawer.value?.showModal()
}

function closeMenu() {
  drawer.value?.close()
}

function onBackdrop(event: MouseEvent) {
  if (event.target === drawer.value) {
    closeMenu()
  }
}

function handleResize() {
  if (window.innerWidth >= 768) {
    closeMenu()
  }
}

async function loadAvatar() {
  if (props.portal !== 'Driver') return

  avatar.value = null

  if (!auth.user) return

  try {
    avatar.value = (await profileService.get()).avatar
  } catch {
    // Display initials if the profile image is unavailable.
  }
}

async function logout() {
  closeMenu()
  auth.logout()
  await navigateTo(props.loginTo)
}

watch(() => route.path, closeMenu)
watch(() => auth.user?.id, loadAvatar)

onMounted(() => {
  loadAvatar()
  window.addEventListener('resize', handleResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
})
</script>

<template>
  <div class="portal-shell">

    <!-- Accessibility: Skip Navigation -->
    <a href="#portal-content" class="skip-link">
      Skip to content
    </a>

    <!-- Desktop Sidebar -->
    <aside class="portal-sidebar desktop-sidebar">

      <!-- CSU Branding -->
      <NuxtLink :to="home" class="sidebar-brand">
        <BrandMark />

        <div class="brand-details">
          <strong>CSU Mobility</strong>
          <small>Caraga State University</small>
        </div>
      </NuxtLink>

      <div class="portal-label">
        {{ portal }} Portal
      </div>

      <!-- Navigation Links -->
      <nav
        class="sidebar-nav"
        :aria-label="portal + ' navigation'"
      >
        <NuxtLink
          v-for="item in links"
          :key="item.to"
          :to="item.to"
          class="nav-link"
          :class="{ 'is-active': isActive(item) }"
          :aria-current="isActive(item) ? 'page' : undefined"
        >
          <AppIcon :name="item.icon" :size="20" />

          <span>{{ item.label }}</span>
        </NuxtLink>
      </nav>

      <!-- Sidebar Footer -->
      <div class="sidebar-footer">
        <div class="sidebar-profile">
          <span class="profile-avatar">
            <img
              v-if="portal === 'Driver' && avatar"
              :src="avatar"
              alt=""
            />

            <template v-else>
              {{ initials }}
            </template>
          </span>

          <div class="profile-details">
            <strong>{{ auth.user?.name }}</strong>
            <small>{{ portal }}</small>
          </div>
        </div>

        <button
          type="button"
          class="logout-button"
          @click="logout"
        >
          <AppIcon name="logout" :size="20" />
          <span>Log out</span>
        </button>
      </div>
    </aside>

    <!-- Main Workspace -->
    <div class="portal-main">

      <!-- Page Header -->
      <header class="portal-header">
        <button
          type="button"
          class="menu-button"
          aria-label="Open navigation menu"
          aria-haspopup="dialog"
          @click="openMenu"
        >
          <AppIcon name="menu" :size="24" />
        </button>

        <div class="header-title">
          <small>{{ portal }} Portal</small>
          <strong>{{ pageTitle }}</strong>
        </div>

        <span class="header-avatar">
          <img
            v-if="portal === 'Driver' && avatar"
            :src="avatar"
            alt=""
          />

          <template v-else>
            {{ initials }}
          </template>
        </span>
      </header>

      <!-- Existing Page Content -->
      <div
        id="portal-content"
        class="content portal-content"
        tabindex="-1"
      >
        <slot />
      </div>
    </div>

    <!-- Mobile Sidebar Drawer -->
    <dialog
      ref="drawer"
      class="mobile-drawer"
      :aria-label="portal + ' navigation menu'"
      @click="onBackdrop"
    >
      <aside class="portal-sidebar mobile-sidebar">

        <div class="mobile-brand">
          <NuxtLink
            :to="home"
            class="sidebar-brand"
            @click="closeMenu"
          >
            <BrandMark />

            <div class="brand-details">
              <strong>CSU Mobility</strong>
              <small>Caraga State University</small>
            </div>
          </NuxtLink>

          <button
            type="button"
            class="close-button"
            aria-label="Close navigation menu"
            @click="closeMenu"
          >
            <AppIcon name="close" :size="22" />
          </button>
        </div>

        <div class="portal-label">
          {{ portal }} Portal
        </div>

        <nav
          class="sidebar-nav"
          :aria-label="portal + ' mobile navigation'"
        >
          <NuxtLink
            v-for="item in links"
            :key="item.to"
            :to="item.to"
            class="nav-link"
            :class="{ 'is-active': isActive(item) }"
            :aria-current="isActive(item) ? 'page' : undefined"
            @click="closeMenu"
          >
            <AppIcon :name="item.icon" :size="20" />

            <span>{{ item.label }}</span>
          </NuxtLink>
        </nav>

        <div class="sidebar-footer">
          <div class="sidebar-profile">
            <span class="profile-avatar">
              <img
                v-if="portal === 'Driver' && avatar"
                :src="avatar"
                alt=""
              />

              <template v-else>
                {{ initials }}
              </template>
            </span>

            <div class="profile-details">
              <strong>{{ auth.user?.name }}</strong>
              <small>{{ portal }}</small>
            </div>
          </div>

          <button
            type="button"
            class="logout-button"
            @click="logout"
          >
            <AppIcon name="logout" :size="20" />
            <span>Log out</span>
          </button>
        </div>
      </aside>
    </dialog>
  </div>
</template>

<style scoped>
/* ==============================
   CSU DESIGN TOKENS
================================ */

.portal-shell {
  --portal-green: #1b6b3a;
  --portal-green-dark: #14522c;
  --portal-green-light: #e6f2ea;
  --portal-gold: #f2b705;
  --portal-maroon: #8a1c1c;
  --portal-canvas: #f7f8f6;
  --portal-white: #ffffff;
  --portal-ink: #1f2937;
  --portal-ink-soft: #4b5563;
  --sidebar-width: 256px;

  display: flex;
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--portal-canvas);
  color: var(--portal-ink);
  font-family: 'Inter', sans-serif;
}

/* ==============================
   DESKTOP SIDEBAR
================================ */

.portal-sidebar {
  display: flex;
  flex-direction: column;
  width: var(--sidebar-width);
  flex-shrink: 0;
  height: 100vh;
  height: 100dvh;
  padding: 24px 12px 16px;
  background: var(--portal-green);
  color: var(--portal-white);
  box-sizing: border-box;
  overflow-y: auto;
}

.desktop-sidebar {
  position: sticky;
  top: 0;
}

/* ==============================
   BRANDING
================================ */

.sidebar-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px;
  color: var(--portal-white);
  text-decoration: none;
}

.brand-details {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.brand-details strong {
  font-family: 'Poppins', sans-serif;
  font-size: 16px;
  font-weight: 700;
}

.brand-details small {
  font-size: 10px;
  color: #ffffff;
}

.portal-label {
  margin: 24px 8px 12px;
  padding-top: 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.25);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 1px;
  text-transform: uppercase;
}

/* ==============================
   NAVIGATION
================================ */

.sidebar-nav {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.nav-link {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 48px;
  padding: 12px;
  border-radius: 8px;
  box-sizing: border-box;
  color: var(--portal-white);
  font-size: 14px;
  font-weight: 500;
  text-decoration: none;
  transition: background 0.2s ease;
}

.nav-link:hover {
  background: var(--portal-green-dark);
}

.nav-link.is-active {
  background: var(--portal-green-dark);
  font-weight: 600;
}

.nav-link.is-active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 10px;
  bottom: 10px;
  width: 4px;
  border-radius: 4px;
  background: var(--portal-gold);
}

/* ==============================
   SIDEBAR FOOTER
================================ */

.sidebar-footer {
  margin-top: auto;
  padding-top: 24px;
}

.sidebar-profile {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.25);
}

.profile-avatar,
.header-avatar {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: 50%;
  background: var(--portal-green-light);
  color: var(--portal-green);
  font-size: 14px;
  font-weight: 700;
  overflow: hidden;
}

.profile-avatar img,
.header-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.profile-details {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.profile-details strong {
  font-size: 13px;
  overflow-wrap: anywhere;
}

.profile-details small {
  font-size: 12px;
  color: #ffffff;
}

.logout-button {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 44px;
  padding: 12px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--portal-white);
  font-family: inherit;
  font-size: 14px;
  text-align: left;
  cursor: pointer;
}

.logout-button:hover {
  background: var(--portal-maroon);
}

/* ==============================
   MAIN WORKSPACE
================================ */

.portal-main {
  flex: 1;
  min-width: 0;
}

.portal-header {
  position: sticky;
  top: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  gap: 16px;
  min-height: 72px;
  padding: 12px 24px;
  box-sizing: border-box;
  background: var(--portal-white);
  border-bottom: 1px solid #dfe5e0;
}

.header-title {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.header-title small {
  font-size: 11px;
  color: var(--portal-ink-soft);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.header-title strong {
  font-family: 'Poppins', sans-serif;
  font-size: 18px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.header-avatar {
  margin-left: auto;
}

.portal-content {
  min-width: 0;
  padding-top: 24px;
  padding-bottom: 32px;
}

/* ==============================
   MOBILE MENU
================================ */

.menu-button,
.close-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  padding: 0;
  border: none;
  border-radius: 8px;
  background: transparent;
  cursor: pointer;
}

.menu-button {
  display: none;
  color: var(--portal-green);
}

.menu-button:hover {
  background: var(--portal-green-light);
}

.close-button {
  color: var(--portal-white);
}

.close-button:hover {
  background: var(--portal-green-dark);
}

.mobile-drawer {
  position: fixed;
  inset: 0 auto 0 0;
  width: min(280px, 90vw);
  height: 100vh;
  height: 100dvh;
  max-width: 90vw;
  max-height: 100dvh;
  margin: 0;
  padding: 0;
  border: none;
  background: var(--portal-green);
  overflow: hidden;
}

.mobile-drawer::backdrop {
  background: rgba(0, 0, 0, 0.5);
}

.mobile-sidebar {
  width: 100%;
}

.mobile-brand {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.mobile-brand .sidebar-brand {
  flex: 1;
  min-width: 0;
}

.mobile-drawer[open] {
  animation: slide-in 0.25s ease-out;
}

@keyframes slide-in {
  from {
    transform: translateX(-100%);
  }

  to {
    transform: translateX(0);
  }
}

/* ==============================
   ACCESSIBILITY
================================ */

.skip-link {
  position: fixed;
  top: -100px;
  left: 16px;
  z-index: 100;
  padding: 12px 16px;
  border-radius: 8px;
  background: var(--portal-white);
  color: var(--portal-green-dark);
}

.skip-link:focus {
  top: 8px;
}

.portal-sidebar a:focus-visible,
.portal-sidebar button:focus-visible {
  outline: 2px solid var(--portal-gold);
  outline-offset: 2px;
}

.menu-button:focus-visible {
  outline: 2px solid var(--portal-green);
  outline-offset: 2px;
}

/* ==============================
   RESPONSIVE BREAKPOINTS
================================ */

/* Tablets */
@media (min-width: 768px) and (max-width: 1023px) {
  .portal-shell {
    --sidebar-width: 240px;
  }
}

/* Mobile Phones */
@media (max-width: 767px) {
  .desktop-sidebar {
    display: none;
  }

  .menu-button {
    display: inline-flex;
  }

  .portal-header {
    min-height: 64px;
    padding: 8px 12px;
    gap: 8px;
  }

  .header-title strong {
    font-size: 16px;
  }

  .portal-content {
    padding-top: 16px;
    padding-bottom: 24px;
  }
}

/* Small Mobile Phones */
@media (max-width: 359px) {
  .brand-details strong {
    font-size: 14px;
  }

  .brand-details small {
    font-size: 9px;
  }

  .header-avatar {
    width: 32px;
    height: 32px;
  }
}

/* Reduced Motion Preference */
@media (prefers-reduced-motion: reduce) {
  .mobile-drawer[open] {
    animation: none;
  }

  .nav-link {
    transition: none;
  }
}
</style>


<script setup lang="ts">
import { useDriverService } from '~/services/driver'

definePageMeta({
  layout: 'driver',
  middleware: ['auth', 'role'],
  role: 'driver'
})

const auth = useAuthStore()
const service = useDriverService()

const {
  data: profile,
  pending,
  error,
  refresh
} = await useAsyncData(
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
  <main class="driver-account">

    <!-- Welcome Banner -->
    <section class="account-banner">
      <p class="eyebrow">DRIVER WORKSPACE</p>

      <h1>My Account</h1>

      <p class="banner-description">
        Manage your personal information, vehicle
        details, and driver account.
      </p>
    </section>

    <div class="account-grid">

      <!-- Personal Profile -->
      <section class="account-section">
        <div class="section-heading">
          <span class="section-icon">
            <AppIcon name="user" :size="22" />
          </span>

          <div>
            <h2>Personal information</h2>
            <p>View and update your profile.</p>
          </div>
        </div>

        <div class="profile-wrapper">
          <ProfileCard role-label="Driver account" />
        </div>
      </section>

      <!-- Vehicle Information -->
      <section class="account-section">
        <div class="section-heading">
          <span class="section-icon">
            <AppIcon name="tag" :size="22" />
          </span>

          <div>
            <h2>Vehicle information</h2>
            <p>Your registered transportation details.</p>
          </div>
        </div>

        <!-- Loading State -->
        <div v-if="pending" class="state-message" role="status">
          Loading vehicle information...
        </div>

        <!-- Error State -->
        <div v-else-if="error" class="error-message" role="alert">
          <strong>Unable to load vehicle information.</strong>

          <button
            type="button"
            class="retry-button"
            @click="refresh()"
          >
            Try again
          </button>
        </div>

        <!-- Vehicle Details -->
        <template v-else-if="profile">
          <div class="vehicle-details">

            <div class="detail-item">
              <span class="detail-label">
                Vehicle type
              </span>

              <strong>
                {{ profile.vehicleType }}
              </strong>
            </div>

            <div class="detail-item">
              <span class="detail-label">
                Registered plate number
              </span>

              <div class="plate-number">
                {{ profile.plateNumber }}
              </div>
            </div>

            <div class="detail-item">
              <span class="detail-label">
                Verification status
              </span>

              <span
                class="verification-badge"
                :class="
                  profile.plateVerified
                    ? 'verified'
                    : 'pending'
                "
              >
                <span class="status-dot"></span>

                {{
                  profile.plateVerified
                    ? 'Plate verified'
                    : 'Pending verification'
                }}
              </span>
            </div>
          </div>

          <!-- Verification Notice -->
          <div
            class="verification-notice"
            :class="
              profile.plateVerified
                ? 'notice-success'
                : 'notice-warning'
            "
            role="status"
          >
            <AppIcon name="flag" :size="20" />

            <div>
              <strong>
                {{
                  profile.plateVerified
                    ? 'Your vehicle is verified'
                    : 'Verification required'
                }}
              </strong>

              <p>
                {{
                  profile.plateVerified
                    ? 'Your plate number has been verified by the administrator.'
                    : 'Please wait for administrator approval before accepting ride requests.'
                }}
              </p>
            </div>
          </div>
        </template>

        <div v-else class="state-message">
          No vehicle information available.
        </div>
      </section>
    </div>

    <!-- Driver Resources -->
    <section class="resources-section">
      <div class="section-heading">
        <span class="section-icon">
          <AppIcon name="grid" :size="22" />
        </span>

        <div>
          <h2>Driver resources</h2>
          <p>Access your reports and transportation information.</p>
        </div>
      </div>

      <div class="resource-grid">

        <!-- My Reports -->
<NuxtLink to="/driver/reports" class="resource-card">
          <span class="resource-icon">
            <AppIcon name="flag" :size="24" />
          </span>

          <div class="resource-content">
            <h3>My reports</h3>

            <p>
              View reports you submitted about passengers.
            </p>
          </div>

          <AppIcon
            name="chevron"
            :size="18"
            class="resource-arrow"
          />
        </NuxtLink>

        <!-- Routes and Fares -->
        <NuxtLink
    to="/driver/routes"
          class="resource-card"
        >
          <span class="resource-icon gold-icon">
            <AppIcon name="tag" :size="24" />
          </span>

          <div class="resource-content">
            <h3>Routes and fares</h3>

            <p>
              View campus routes and estimated fare rules.
            </p>
          </div>

          <AppIcon
            name="chevron"
            :size="18"
            class="resource-arrow"
          />
        </NuxtLink>

        <!-- Ride Management -->
        <NuxtLink
          to="/driver/requests"
          class="resource-card"
        >
          <span class="resource-icon">
            <AppIcon name="inbox" :size="24" />
          </span>

          <div class="resource-content">
            <h3>Ride management</h3>

            <p>
              Manage requests, scheduled rides, and history.
            </p>
          </div>

          <AppIcon
            name="chevron"
            :size="18"
            class="resource-arrow"
          />
        </NuxtLink>
      </div>
    </section>

    <!-- Account Session -->
    <section class="session-section">
      <div class="section-heading">
        <span class="section-icon danger-icon">
          <AppIcon name="logout" :size="22" />
        </span>

        <div>
          <h2>Account session</h2>
          <p>Manage your current login session.</p>
        </div>
      </div>

      <div class="logout-card">
        <div>
          <h3>Log out of your account</h3>

          <p>
            End your current session and return to
            the driver login page.
          </p>
        </div>

        <button
          type="button"
          class="logout-button"
          @click="logout"
        >
          <AppIcon name="logout" :size="18" />
          Log out
        </button>
      </div>
    </section>

    <!-- Footer -->
    <footer class="account-footer">
      <strong>CSU Main Campus Mobility</strong>

      <p>
        Motor Transport Route &amp; Fare Information System
      </p>
    </footer>
  </main>
</template>

<style scoped>
/* ========================================
   CSU DESIGN SYSTEM
======================================== */

.driver-account {
  --green: #1b6b3a;
  --green-dark: #14522c;
  --green-light: #e6f2ea;
  --gold: #f2b705;
  --gold-light: #fdf3cc;
  --maroon: #8a1c1c;
  --maroon-light: #f8e6e6;
  --canvas: #f7f8f6;
  --white: #ffffff;
  --ink: #1f2937;
  --ink-soft: #4b5563;
  --border: #e0e5e1;

  width: 100%;
  min-width: 0;
  padding: 8px 16px 32px;
  box-sizing: border-box;
  font-family: 'Inter', sans-serif;
  color: var(--ink);
}

/* ========================================
   ACCOUNT BANNER
======================================== */

.account-banner {
  position: relative;
  overflow: hidden;
  padding: 28px;
  margin-bottom: 24px;
  border-radius: 16px;
  background: var(--green);
  color: var(--white);
}

.account-banner::after {
  content: '';
  position: absolute;
  top: -80px;
  right: -40px;
  width: 240px;
  height: 240px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.05);
  pointer-events: none;
}

.eyebrow {
  position: relative;
  z-index: 1;
  margin: 0 0 8px;
  color: var(--gold);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 1px;
}

.account-banner h1 {
  position: relative;
  z-index: 1;
  margin: 0 0 8px;
  color: var(--white);
  font-family: 'Poppins', sans-serif;
  font-size: 28px;
  font-weight: 700;
}

.banner-description {
  position: relative;
  z-index: 1;
  margin: 0;
  color: var(--white);
  font-size: 14px;
  line-height: 1.6;
}

/* ========================================
   ACCOUNT GRID
======================================== */

.account-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: 20px;
  margin-bottom: 28px;
}

.account-section,
.resources-section,
.session-section {
  min-width: 0;
  padding: 24px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--white);
  box-shadow: 0 2px 8px rgba(31, 41, 55, 0.04);
}

.resources-section,
.session-section {
  margin-bottom: 24px;
}

/* ========================================
   SECTION HEADINGS
======================================== */

.section-heading {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 24px;
}

.section-heading > div {
  min-width: 0;
}

.section-icon {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: 10px;
  background: var(--green-light);
  color: var(--green);
}

.section-heading h2 {
  margin: 0 0 4px;
  font-family: 'Poppins', sans-serif;
  font-size: 18px;
  font-weight: 600;
  color: var(--ink);
}

.section-heading p {
  margin: 0;
  color: var(--ink-soft);
  font-size: 13px;
  line-height: 1.5;
}

/* ========================================
   EXISTING PROFILE COMPONENT
======================================== */

.profile-wrapper {
  min-width: 0;
}

.profile-wrapper :deep(.profile) {
  width: 100%;
  margin: 0;
  padding: 20px 0;
  border: none;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  box-sizing: border-box;
  text-align: center;
  overflow-wrap: anywhere;
}

.profile-wrapper :deep(.big-avatar) {
  display: grid;
  place-items: center;
  width: 96px;
  height: 96px;
  margin: 0 auto 16px;
  border: 4px solid var(--green-light);
  border-radius: 50%;
  background: var(--green-light);
  color: var(--green);
  font-family: 'Poppins', sans-serif;
  font-size: 32px;
  font-weight: 700;
  box-sizing: border-box;
}

.profile-wrapper :deep(h1) {
  color: var(--ink);
  font-family: 'Poppins', sans-serif;
  font-weight: 600;
}

.profile-wrapper :deep(.meta) {
  color: var(--ink-soft);
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.profile-wrapper :deep(.tag) {
  padding: 6px 12px;
  border-radius: 20px;
  background: var(--green-light);
  color: var(--green-dark);
  font-size: 12px;
  font-weight: 600;
}

.profile-wrapper :deep(button) {
  min-height: 44px;
  border-radius: 8px;
  font-family: inherit;
  cursor: pointer;
}

.profile-wrapper :deep(.btn-outline) {
  padding: 10px 24px;
  border: 1px solid var(--green);
  background: var(--white);
  color: var(--green);
  font-weight: 600;
}

.profile-wrapper :deep(.btn-outline:hover) {
  background: var(--green-light);
}

.profile-wrapper :deep(.btn-primary) {
  border-color: var(--green);
  background: var(--green);
  color: var(--white);
}

.profile-wrapper :deep(.search) {
  width: 100%;
  min-height: 44px;
  padding: 12px;
  border: 1px solid #89958d;
  border-radius: 8px;
  font-family: inherit;
  box-sizing: border-box;
}

.profile-wrapper :deep(label) {
  display: block;
  margin-bottom: 6px;
  color: var(--ink);
  font-size: 14px;
  font-weight: 600;
}

.profile-wrapper :deep(.card-actions) {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

/* ========================================
   VEHICLE INFORMATION
======================================== */

.vehicle-details {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.detail-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--canvas);
}

.detail-label {
  color: var(--ink-soft);
  font-size: 13px;
  font-weight: 500;
}

.detail-item strong {
  color: var(--ink);
  font-size: 16px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.plate-number {
  align-self: flex-start;
  max-width: 100%;
  padding: 10px 16px;
  border: 2px solid var(--ink);
  border-radius: 6px;
  background: var(--white);
  color: var(--ink);
  font-family: 'Poppins', sans-serif;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: 2px;
  overflow-wrap: anywhere;
  box-sizing: border-box;
}

/* ========================================
   VERIFICATION BADGES
======================================== */

.verification-badge {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 600;
}

.verification-badge.verified {
  background: var(--green-light);
  color: var(--green-dark);
}

.verification-badge.pending {
  background: var(--gold-light);
  color: #624c00;
}

.status-dot {
  width: 8px;
  height: 8px;
  flex-shrink: 0;
  border-radius: 50%;
  background: currentColor;
}

/* ========================================
   VERIFICATION NOTICE
======================================== */

.verification-notice {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 16px;
  margin-top: 20px;
  border-radius: 8px;
}

.notice-success {
  background: var(--green-light);
  color: var(--green-dark);
}

.notice-warning {
  background: var(--gold-light);
  color: #624c00;
}

.verification-notice strong {
  font-size: 14px;
}

.verification-notice p {
  margin: 6px 0 0;
  font-size: 13px;
  line-height: 1.6;
}

/* ========================================
   DRIVER RESOURCES
======================================== */

.resource-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.resource-card {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
  padding: 18px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--white);
  color: var(--ink);
  text-decoration: none;
  transition:
    background 0.2s ease,
    border-color 0.2s ease;
}

.resource-card:hover {
  border-color: var(--green);
  background: var(--canvas);
}

.resource-icon {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: 10px;
  background: var(--green-light);
  color: var(--green);
}

.gold-icon {
  background: var(--gold-light);
  color: #795d00;
}

.resource-content {
  flex: 1;
  min-width: 0;
}

.resource-content h3 {
  margin: 0 0 6px;
  font-family: 'Poppins', sans-serif;
  font-size: 15px;
  font-weight: 600;
  color: var(--ink);
  overflow-wrap: anywhere;
}

.resource-content p {
  margin: 0;
  color: var(--ink-soft);
  font-size: 12px;
  line-height: 1.6;
}

.resource-arrow {
  flex-shrink: 0;
  align-self: center;
  color: var(--green);
}

/* ========================================
   ACCOUNT SESSION
======================================== */

.danger-icon {
  background: var(--maroon-light);
  color: var(--maroon);
}

.logout-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 20px;
  border: 1px solid #e8caca;
  border-radius: 12px;
  background: #fffafa;
}

.logout-card h3 {
  margin: 0 0 6px;
  color: var(--maroon);
  font-size: 15px;
  font-weight: 600;
}

.logout-card p {
  margin: 0;
  color: var(--ink-soft);
  font-size: 13px;
  line-height: 1.6;
}

.logout-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  flex-shrink: 0;
  padding: 12px 24px;
  border: 1px solid var(--maroon);
  border-radius: 8px;
  background: var(--white);
  color: var(--maroon);
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.logout-button:hover {
  background: var(--maroon);
  color: var(--white);
}

/* ========================================
   LOADING AND ERROR STATES
======================================== */

.state-message {
  padding: 24px 12px;
  color: var(--ink-soft);
  text-align: center;
  font-size: 14px;
}

.error-message {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  padding: 16px;
  border-radius: 8px;
  background: var(--maroon-light);
  color: var(--maroon);
  font-size: 14px;
}

.retry-button {
  min-height: 44px;
  padding: 10px 16px;
  border: 1px solid var(--maroon);
  border-radius: 8px;
  background: var(--white);
  color: var(--maroon);
  font-family: inherit;
  font-weight: 600;
  cursor: pointer;
}

/* ========================================
   FOOTER
======================================== */

.account-footer {
  padding: 12px;
  color: var(--ink-soft);
  text-align: center;
}

.account-footer strong {
  color: var(--green);
  font-family: 'Poppins', sans-serif;
  font-size: 13px;
  font-weight: 600;
}

.account-footer p {
  margin: 6px 0 0;
  font-size: 11px;
  line-height: 1.6;
}

/* ========================================
   ACCESSIBILITY
======================================== */

button:focus-visible,
a:focus-visible,
.profile-wrapper :deep(button:focus-visible),
.profile-wrapper :deep(input:focus-visible) {
  outline: 2px solid var(--green);
  outline-offset: 3px;
}

button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* ========================================
   TABLET RESPONSIVENESS
======================================== */

@media (max-width: 1200px) {
  .resource-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 1050px) {
  .account-grid {
    grid-template-columns: 1fr;
  }
}

/* ========================================
   MOBILE RESPONSIVENESS
======================================== */

@media (max-width: 767px) {
  .driver-account {
    padding: 4px 8px 24px;
  }

  .account-banner {
    padding: 20px;
    margin-bottom: 16px;
  }

  .account-banner h1 {
    font-size: 24px;
  }

  .banner-description {
    font-size: 13px;
  }

  .account-grid {
    grid-template-columns: 1fr;
    gap: 16px;
    margin-bottom: 16px;
  }

  .account-section,
  .resources-section,
  .session-section {
    padding: 16px;
  }

  .section-heading {
    gap: 10px;
    margin-bottom: 20px;
  }

  .section-heading h2 {
    font-size: 16px;
  }

  .section-heading p {
    font-size: 12px;
  }

  .resource-card {
    padding: 14px;
  }

  .logout-card {
    flex-direction: column;
    align-items: stretch;
    gap: 16px;
    padding: 16px;
  }

  .logout-button {
    width: 100%;
  }
}

/* ========================================
   SMALL MOBILE DEVICES
======================================== */

@media (max-width: 359px) {
  .account-section,
  .resources-section,
  .session-section {
    padding: 12px;
  }

  .resource-icon {
    width: 36px;
    height: 36px;
  }

  .resource-card {
    gap: 8px;
    padding: 12px;
  }

  .plate-number {
    font-size: 18px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .resource-card {
    transition: none;
  }
}
</style>


<script setup lang="ts">
const tabs = [
  {
    to: '/driver/requests',
    label: 'Requests',
    icon: 'inbox',
    query: { tab: 'requests' }
  },
  {
    to: '/driver/requests',
    label: 'Schedule',
    icon: 'calendar',
    query: { tab: 'schedule' }
  },
 {
  to: '/driver/requests',
  label: 'History',
  icon: 'history',
  query: { tab: 'history' }
},
  {
    to: '/driver/account',
    label: 'Account',
    icon: 'user',
    also: ['/reports', '/routes']
  }
]
</script>

<template>
  <AppShell
    :tabs="tabs"
    home="/driver/requests"
    login-to="/auth/driver-login"
    driver
  >
    <slot />
  </AppShell>
</template>

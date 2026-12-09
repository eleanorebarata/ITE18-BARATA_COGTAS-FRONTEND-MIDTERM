
<script setup lang="ts">
const links = [
  {
    to: '/driver/requests',
    label: 'Requests',
    icon: 'inbox'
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
  <PortalSidebar
    :links="links"
    portal="Driver"
    home="/driver/requests"
    login-to="/auth/driver-login"
  >
    <slot />
  </PortalSidebar>
</template>

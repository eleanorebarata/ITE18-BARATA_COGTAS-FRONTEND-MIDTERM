
<script setup lang="ts">
const tabs = [
  { to: '/user/home', label: 'Home', icon: 'home' },
  { to: '/user/places', label: 'Places', icon: 'pin' },
  {
    to: '/user/book',
    label: 'Book',
    icon: 'plus',
    also: ['/user/drivers']
  },
  {
    to: '/user/bookings',
    label: 'Activity',
    icon: 'history'
  },
  {
    to: '/user/account',
    label: 'Profile',
    icon: 'user',
    also: ['/reports', '/routes']
  }
]
</script>

<template>
  <AppShell
    :tabs="tabs"
    home="/user/home"
    login-to="/auth/user-login"
    minimal
  >
    <slot />
  </AppShell>
</template>

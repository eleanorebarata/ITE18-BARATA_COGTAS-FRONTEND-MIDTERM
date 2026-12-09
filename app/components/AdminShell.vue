
<script setup lang="ts">
const links = [
  {
    to: '/admin',
    label: 'Dashboard',
    icon: 'grid',
    exact: true
  },
  {
    to: '/admin/users',
    label: 'Users and drivers',
    icon: 'users'
  },
  {
    to: '/admin/bookings',
    label: 'Bookings',
    icon: 'calendar'
  },
  {
    to: '/admin/reports',
    label: 'Reports',
    icon: 'flag'
  },
  {
    to: '/admin/cancellations',
    label: 'Cancellations',
    icon: 'ban'
  },
  {
    to: '/admin/transport',
    label: 'Transport management',
    icon: 'tag'
  }
]
</script>

<template>
  <PortalSidebar
    :links="links"
    portal="Administration"
    home="/admin"
    login-to="/auth/admin-login"
  >
    <slot />
  </PortalSidebar>
</template>

<script setup lang="ts">
import PassengerRoutesView from '~/components/PassengerRoutesView.vue'
import DriverRoutesView from '~/components/DriverRoutesView.vue'
const auth = useAuthStore()
</script>

<template>
  <DriverRoutesView v-if="auth.role === 'driver'" />
  <PassengerRoutesView v-else />
</template>

<script setup lang="ts">
const props = defineProps<{ hasActiveRide: boolean }>()
const { sharing, error, lastSent, start, stop } = useDriverSharing()

const sentAt = computed(() => (lastSent.value ? new Date(lastSent.value).toLocaleTimeString('en-PH') : ''))
//driver requests
//Share-my-location toggle for the driver (uses useDriverSharing)

// If the ride ends or is cancelled, stop sharing automatically.
watch(() => props.hasActiveRide, (active) => {
  if (!active && sharing.value) stop()
})

// Leaving the page stops sharing, so a passenger never sees an old position as if it were live.
onBeforeUnmount(() => {
  if (sharing.value) stop()
})
</script>

<template>
  <section style="margin-top: 16px; border: 1px solid #d1d5db; border-radius: 12px; padding: 16px">
    <h2 style="margin-top: 0; font-size: 18px">Share my location</h2>

    <p v-if="!hasActiveRide">
      You can share your location once you accept a ride. Passengers see it only while their own ride is accepted.
    </p>

    <template v-else>
      <p v-if="sharing" role="status">
        Sharing your location with the passenger of your accepted ride.
        <span v-if="sentAt">Last sent {{ sentAt }}.</span>
      </p>
      <p v-else>Sharing is off. Turn it on so your passenger can see you arrive.</p>

      <button type="button" :aria-pressed="sharing" style="min-height: 44px; padding: 0 20px" @click="sharing ? stop() : start()">
        {{ sharing ? 'Stop sharing' : 'Share my location' }}
      </button>
    </template>

    <p v-if="error" role="alert" style="color: #8a1c1c">{{ error }}</p>
  </section>
</template>
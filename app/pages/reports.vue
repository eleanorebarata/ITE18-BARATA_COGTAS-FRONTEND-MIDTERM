<script setup lang="ts">
import { useReportService } from '~/services/reports'

definePageMeta({ middleware: ['auth'] })

const auth = useAuthStore()
const service = useReportService()
const { data, pending, error } = await useAsyncData('my-reports', () => service.mine(), { server: false })

const back = computed(() => (auth.role === 'driver' ? '/driver/requests' : '/user/bookings'))
const what: Record<string, string> = { driver: 'a driver', passenger: 'a passenger', review: 'a review' }
const when = (iso: string) => new Date(iso).toLocaleDateString('en-PH', { dateStyle: 'medium' })
</script>

<template>
 <main class="reports-page">
   <NuxtLink :to="back" class="back-button">
  <span class="back-arrow">←</span>
  Back
</NuxtLink>
    <h1>My reports</h1>
    <p>An administrator reviews every report. The status shows where yours stands.</p>

    <p v-if="pending">Loading...</p>
    <p v-else-if="error" role="alert" style="color: #8a1c1c">{{ toApiError(error).message }}</p>
    <p v-else-if="!data?.length">You have not sent any reports.</p>

    <ul v-else style="list-style: none; padding: 0">
      <li v-for="r in data" :key="r.id" style="border: 1px solid #d1d5db; border-radius: 12px; padding: 16px; margin-bottom: 12px">
        <strong>{{ r.status }}</strong>
        <p style="margin: 4px 0 0">About {{ what[r.targetType] }}: {{ r.categoryLabel }}</p>
        <small>Sent {{ when(r.createdAt) }}</small>
      </li>
    </ul>
  </main>
</template>

<style scoped>
.reports-page {
  max-width: 1100px;
  margin: 0 auto;
  padding: 32px;
}

.back-button {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 18px;
  margin-bottom: 24px;
  background: #e1f1e7;
  color: #17613d;
  border-radius: 30px;
  font-size: 15px;
  font-weight: 600;
  text-decoration: none;
  transition: background 0.2s ease;
}

.back-button:hover {
  background: #cce8d7;
}

.back-arrow {
  font-size: 19px;
  line-height: 1;
}

@media (max-width: 768px) {
  .reports-page {
    padding: 20px 16px;
  }
}
</style>
<script setup lang="ts">
import { usePaymentService } from '~/services/payments'

definePageMeta({ middleware: ['auth', 'role'], role: 'driver' })

const service = usePaymentService()
const { data: wallet, error } = await useAsyncData('driver-wallet', () => service.wallet(), { server: false })

const peso = (n: number) => `\u20B1${n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const when = (iso: string) => new Date(iso).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' })
</script>

<template>
  <main class="page">
    <NuxtLink to="/driver/account" class="back">&larr; Account</NuxtLink>
    <p class="eyebrow">Driver</p>
    <h1>My wallet</h1>

    <p v-if="error" role="alert" style="color: #9b1c1c">Could not load your wallet.</p>
    <p v-else-if="!wallet">Loading...</p>

    <template v-else>
      <section class="card">
        <p class="meta" style="margin: 0">Online payments received</p>
        <p style="font-size: 2rem; font-weight: 800; margin: 4px 0 0">{{ peso(wallet.balance) }}</p>
        <p class="meta">Cash fares are paid to you directly and do not appear here.</p>
      </section>

      <h2 style="font-size: 1.05rem">History</h2>
      <p v-if="!wallet.transactions.length" class="empty">No online payments yet.</p>

      <article v-for="t in wallet.transactions" v-else :key="t.id" class="card">
        <div style="display: flex; justify-content: space-between; gap: 8px">
          <strong>{{ t.type === 'payment' ? 'Payment received' : 'Refund' }}</strong>
          <strong :style="{ color: t.type === 'payment' ? '#17613d' : '#8a1c1c' }">
            {{ t.type === 'payment' ? '+' : '-' }}{{ peso(t.amount) }}
          </strong>
        </div>
        <p class="meta" style="margin: 4px 0 0">{{ t.route }}</p>
        <p class="meta" style="margin: 2px 0 0">{{ t.passenger }} &middot; {{ t.via }} &middot; {{ when(t.at) }}</p>
      </article>
    </template>
  </main>
</template>
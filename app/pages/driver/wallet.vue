
<script setup lang="ts">
import { usePaymentService } from '~/services/payments'

definePageMeta({ middleware: ['auth', 'role'], role: 'driver' })

const service = usePaymentService()

const { data: wallet, error, pending } = await useAsyncData(
  'driver-wallet',
  () => service.wallet(),
  { server: false }
)

const peso = (n: number) =>
  `₱${n.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short'
  })
</script>

<template>
  <main class="page wallet-page">

    <!-- BACK -->
    <NuxtLink to="/driver/account" class="back">
      &larr; Account
    </NuxtLink>

    <div class="wallet-heading">
      <p class="eyebrow">DRIVER FINANCES</p>
      <h1>My Wallet</h1>
      <p class="meta">
        Manage and monitor your online earnings.
      </p>
    </div>

    <p v-if="error" role="alert" class="wallet-error">
      Could not load your wallet. Please try again.
    </p>

    <p v-else-if="pending" class="empty">
      Loading wallet...
    </p>

    <template v-else-if="wallet">

      <!-- BALANCE CARD -->
      <section class="balance-card">

        <div class="balance-top">
          <span class="balance-icon">
            <AppIcon name="wallet" :size="23" />
          </span>

          <span class="balance-label">
            AVAILABLE BALANCE
          </span>
        </div>

        <h2 class="balance-amount">
          {{ peso(wallet.balance) }}
        </h2>

        <p class="balance-description">
          Your earnings from online passenger payments.
        </p>

        <div class="balance-footer">
          <AppIcon name="shield-check" :size="16" />
          <span>CSU Mobility Wallet</span>
        </div>

      </section>

      <!-- PAYMENT INFORMATION -->
      <section class="payment-note">
        <span class="note-icon">
          <AppIcon name="info" :size="19" />
        </span>

        <p>
          Cash fares are paid directly to you and
          do not appear in this wallet.
        </p>
      </section>

      <!-- TRANSACTION HISTORY -->
      <div class="history-heading">
        <div>
          <p class="eyebrow">YOUR TRANSACTIONS</p>
          <h2>Payment history</h2>
        </div>

        <span class="transaction-count">
          {{ wallet.transactions.length }} records
        </span>
      </div>

      <section class="history-card">

        <div
          v-if="!wallet.transactions.length"
          class="empty-history"
        >
          <span class="empty-icon">
            <AppIcon name="receipt" :size="27" />
          </span>

          <strong>No transactions yet</strong>

          <p>
            Your online passenger payments will
            appear here.
          </p>
        </div>

        <template v-else>
          <article
            v-for="t in wallet.transactions"
            :key="t.id"
            class="transaction-row"
          >
            <span class="transaction-icon">
              <AppIcon
                :name="t.type === 'payment' ? 'arrow-down-left' : 'arrow-up-right'"
                :size="20"
              />
            </span>

            <div class="transaction-info">
              <strong>
                {{ t.type === 'payment'
                  ? 'Payment received'
                  : 'Refund'
                }}
              </strong>

              <p>{{ t.route }}</p>

              <span>
                {{ t.passenger }} &middot; {{ t.via }}
              </span>

              <small>{{ when(t.at) }}</small>
            </div>

            <strong
              class="transaction-amount"
              :class="t.type === 'payment' ? 'positive' : 'negative'"
            >
              {{ t.type === 'payment' ? '+' : '-' }}{{ peso(t.amount) }}
            </strong>
          </article>
        </template>

      </section>

    </template>

  </main>
</template>

<style scoped>
.wallet-page {
  max-width: 760px;
  margin: 0 auto;
}

.wallet-heading {
  margin: 22px 0;
}

.wallet-heading h1 {
  margin: 4px 0;
  font-size: 30px;
  font-weight: 800;
}

.balance-card {
  padding: 25px;
  border-radius: 22px;
  background: linear-gradient(135deg, #17613d, #104b30);
  color: white;
  box-shadow: 0 8px 22px rgba(23, 97, 61, 0.15);
}

.balance-top {
  display: flex;
  align-items: center;
  gap: 11px;
}

.balance-icon {
  width: 43px;
  height: 43px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 13px;
  background: rgba(255,255,255,.15);
}

.balance-label {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 1px;
}

.balance-amount {
  font-size: clamp(30px, 7vw, 42px);
  font-weight: 800;
  margin: 23px 0 5px;
  overflow-wrap: anywhere;
}

.balance-description {
  font-size: 13px;
  color: rgba(255,255,255,.8);
  margin: 0;
}

.balance-footer {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 25px;
  padding-top: 16px;
  border-top: 1px solid rgba(255,255,255,.2);
  font-size: 12px;
  color: rgba(255,255,255,.85);
}

.payment-note {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 15px;
  margin: 16px 0 30px;
  background: #eaf3ed;
  border-radius: 14px;
  color: #315e46;
  font-size: 13px;
  line-height: 1.5;
}

.payment-note p {
  margin: 0;
}

.note-icon {
  flex-shrink: 0;
}

.history-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 15px;
}

.history-heading h2 {
  font-size: 21px;
  margin: 3px 0;
}

.transaction-count {
  font-size: 12px;
  color: #17613d;
  background: #e8f3ed;
  padding: 8px 12px;
  border-radius: 20px;
  white-space: nowrap;
}

.history-card {
  background: white;
  border: 1px solid #e5eae6;
  border-radius: 18px;
  overflow: hidden;
}

.transaction-row {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 17px;
  border-bottom: 1px solid #edf0ed;
}

.transaction-row:last-child {
  border-bottom: 0;
}

.transaction-icon {
  width: 42px;
  height: 42px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 13px;
  background: #e8f3ed;
  color: #17613d;
}

.transaction-info {
  flex: 1;
  min-width: 0;
}

.transaction-info strong {
  font-size: 14px;
}

.transaction-info p {
  margin: 4px 0;
  font-size: 13px;
  color: #45534b;
}

.transaction-info span,
.transaction-info small {
  display: block;
  font-size: 11px;
  color: #7b8580;
  margin-top: 4px;
}

.transaction-amount {
  font-size: 13px;
  white-space: nowrap;
}

.positive {
  color: #17613d;
}

.negative {
  color: #a52a2a;
}

.empty-history {
  padding: 38px 20px;
  text-align: center;
}

.empty-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 13px;
  width: 55px;
  height: 55px;
  border-radius: 50%;
  background: #e8f3ed;
  color: #17613d;
}

.empty-history p {
  color: #7b8580;
  font-size: 13px;
  line-height: 1.5;
}

.wallet-error {
  color: #9b1c1c;
  background: #fbeaea;
  padding: 14px;
  border-radius: 12px;
}

@media (max-width: 600px) {
  .wallet-page {
    padding-left: 16px;
    padding-right: 16px;
  }

  .balance-card {
    padding: 21px;
  }

  .transaction-row {
    padding: 14px 11px;
    gap: 9px;
  }

  .transaction-amount {
    font-size: 12px;
  }
}
</style>

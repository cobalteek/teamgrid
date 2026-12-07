<script setup lang="ts">
import { storeToRefs } from 'pinia'
import OrganizationDashboardSummary from '~/components/OrganizationDashboardSummary.vue'
import { usePersonalShiftStore } from '~/stores/personalShift'
import { useUserSettingsStore } from '~/stores/userSettings'
import type { PersonalSalaryType } from '~~/types/user-settings'

definePageMeta({
  middleware: ['auth'],
  layout: 'dashboard-admin',
})

const { locale, t } = useI18n()
const personalShiftStore = usePersonalShiftStore()
const organizationStore = useOrganizationStore()
const userSettingsStore = useUserSettingsStore()
const { settings: userSettings } = storeToRefs(userSettingsStore)

await Promise.all([
  personalShiftStore.getShifts(),
  userSettingsStore.getSettings(),
  organizationStore.initialize(),
])

const currentMonthKey = new Date().toISOString().slice(0, 7)
const monthShifts = computed(() =>
  personalShiftStore.shifts.filter((shift) => shift.date.slice(0, 7) === currentMonthKey),
)
const monthHours = computed(() =>
  monthShifts.value.reduce((total, shift) => {
    if (shift.allDay || shift.startTime === null || shift.endTime === null) return total
    return total + Math.max(0, shift.endTime - shift.startTime - (shift.unpaidBreakMinutes ?? 0)) / 60
  }, 0),
)
const monthDays = computed(
  () => new Set(monthShifts.value.map((shift) => shift.date.slice(0, 10))).size,
)
const salary = computed(() => {
  const amount = userSettings.value.salaryAmount
  if (userSettings.value.salaryType === 'none' || amount === null) return null
  if (userSettings.value.salaryType === 'monthly') return monthShifts.value.length ? amount : 0
  if (userSettings.value.salaryType === 'hourly') return monthHours.value * amount
  return monthShifts.value.length * amount
})

const draftSalaryType = ref<PersonalSalaryType>(userSettings.value.salaryType)
const draftSalaryAmount = ref<number | string | null>(userSettings.value.salaryAmount)
const isSavingSalary = ref(false)
const salarySaved = ref(false)
const salaryError = ref('')

const monthLabel = computed(() =>
  new Intl.DateTimeFormat(locale.value, { month: 'long', year: 'numeric' }).format(new Date()),
)

function formatMoney(value: number | null) {
  if (value === null) return t('dashboard.notConfigured')
  return new Intl.NumberFormat(locale.value, {
    style: 'currency',
    currency: userSettings.value.currency,
    maximumFractionDigits: 2,
  }).format(value)
}

async function saveSalary() {
  salarySaved.value = false
  salaryError.value = ''
  const amount =
    draftSalaryAmount.value === '' || draftSalaryAmount.value === null
      ? null
      : Number(draftSalaryAmount.value)

  if (
    draftSalaryType.value !== 'none' &&
    (amount === null || !Number.isFinite(amount) || amount < 0)
  ) {
    salaryError.value = t('dashboard.salaryInvalid')
    return
  }

  isSavingSalary.value = true
  try {
    await userSettingsStore.updateSettings({
      salaryType: draftSalaryType.value,
      salaryAmount: draftSalaryType.value === 'none' ? null : amount,
    })
    draftSalaryAmount.value = amount
    salarySaved.value = true
  } catch {
    salaryError.value = t('dashboard.salarySaveError')
  } finally {
    isSavingSalary.value = false
  }
}

useHead({ title: computed(() => `${t('dashboard.title')} — TeamGrid`) })
</script>

<template>
  <section class="mx-auto w-full max-w-5xl space-y-6">
    <div>
      <p class="text-xs font-semibold tracking-[0.14em] text-[var(--text-muted)] uppercase">
        {{ $t('dashboard.eyebrow') }}
      </p>
      <h1 class="mt-1 text-2xl font-bold text-[var(--text-main)]">{{ $t('dashboard.title') }}</h1>
      <p class="mt-1 text-sm text-[var(--text-soft)]">{{ $t('dashboard.subtitle') }}</p>
    </div>

    <div class="grid gap-3 sm:grid-cols-3">
      <div
        v-for="item in [
          { label: $t('dashboard.shifts'), value: monthShifts.length },
          { label: $t('dashboard.days'), value: monthDays },
          {
            label: $t('dashboard.hours'),
            value: monthHours.toLocaleString(locale, { maximumFractionDigits: 1 }),
          },
        ]"
        :key="item.label"
        class="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-context)] p-5"
      >
        <p class="text-sm text-[var(--text-muted)]">{{ item.label }}</p>
        <p class="mt-2 text-2xl font-bold text-[var(--text-main)]">{{ item.value }}</p>
        <p class="mt-1 text-xs text-[var(--text-muted)]">{{ monthLabel }}</p>
      </div>
    </div>

    <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)]">
      <div class="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-context)] p-5 sm:p-6">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 class="text-lg font-bold text-[var(--text-main)]">
              {{ $t('dashboard.salaryTitle') }}
            </h2>
            <p class="mt-1 text-sm text-[var(--text-muted)]">
              {{ $t('dashboard.salaryDescription') }}
            </p>
          </div>
          <p class="text-right text-2xl font-bold text-[var(--text-main)]">
            {{ formatMoney(salary) }}
          </p>
        </div>

        <form class="mt-5 grid gap-4 sm:grid-cols-2" @submit.prevent="saveSalary">
          <label class="flex flex-col gap-2 text-sm font-medium text-[var(--text-soft)]">
            {{ $t('salary.typeLabel') }}
            <select
              v-model="draftSalaryType"
              class="min-h-11 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[var(--input-text)]"
            >
              <option value="none">{{ $t('salary.none') }}</option>
              <option value="hourly">{{ $t('salary.hourly') }}</option>
              <option value="per_shift">{{ $t('salary.perShift') }}</option>
              <option value="monthly">{{ $t('salary.monthly') }}</option>
            </select>
          </label>
          <label class="flex flex-col gap-2 text-sm font-medium text-[var(--text-soft)]">
            {{ $t('salary.amount') }}
            <input
              v-model="draftSalaryAmount"
              type="number"
              min="0"
              step="0.01"
              :disabled="draftSalaryType === 'none'"
              class="min-h-11 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[var(--input-text)] disabled:cursor-not-allowed disabled:opacity-50"
            />
          </label>
          <div class="flex flex-wrap items-center gap-3 sm:col-span-2">
            <button
              type="submit"
              class="min-h-11 cursor-pointer rounded-lg bg-[var(--btn-bg)] px-4 font-semibold text-[var(--btn-text)] transition hover:bg-[var(--bg-hover-context)] disabled:cursor-not-allowed disabled:opacity-50"
              :disabled="isSavingSalary"
            >
              {{ $t('dashboard.saveSalary') }}
            </button>
            <span v-if="salarySaved" class="text-sm text-emerald-600 dark:text-emerald-400">{{
              $t('settings.saved')
            }}</span>
            <span v-if="salaryError" class="text-sm text-red-600 dark:text-red-400">{{
              salaryError
            }}</span>
          </div>
        </form>
      </div>

      <div
        class="flex flex-col justify-between rounded-2xl border border-[var(--border-main)] bg-[var(--bg-context)] p-5 sm:p-6"
      >
        <div>
          <h2 class="text-lg font-bold text-[var(--text-main)]">
            {{ $t('dashboard.personalScheduleTitle') }}
          </h2>
          <p class="mt-1 text-sm leading-6 text-[var(--text-muted)]">
            {{ $t('dashboard.personalScheduleDescription') }}
          </p>
        </div>
        <NuxtLink
          to="/my-schedule"
          class="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--border-main)] px-4 font-semibold text-[var(--text-soft)] transition hover:border-[var(--text-blue)] hover:text-[var(--text-blue)]"
        >
          {{ $t('ui.mySchedule') }} →
        </NuxtLink>
      </div>
    </div>

    <OrganizationDashboardSummary v-if="organizationStore.organizations.length" />
    <div
      v-else
      class="rounded-2xl border border-dashed border-[var(--border-main)] p-6 text-center text-sm text-[var(--text-muted)]"
    >
      {{ $t('dashboard.noOrganizations') }}
    </div>
  </section>
</template>

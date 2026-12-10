<script setup lang="ts">
import type { OrganizationAccess } from '~~/types/organization'
import type { User } from '~~/types/user'

type OrganizationStats = {
  users: User[]
  employeeCount: number
  isLoading: boolean
}

const organizationStore = useOrganizationStore()
const stats = ref<Record<number, OrganizationStats>>({})
const isLoading = ref(false)

function roleLabel(role: OrganizationAccess['role']) {
  return $t({ owner: 'ui.owner', admin: 'ui.admin', user: 'ui.user' }[role])
}

function initials(name: string) {
  return name.trim().slice(0, 1).toUpperCase() || '?'
}

async function loadStats(organization: OrganizationAccess) {
  stats.value[organization.id] = { users: [], employeeCount: 0, isLoading: true }
  try {
    const [users, employees] = await Promise.all([
      $fetch<User[]>('/api/user', {
        credentials: 'include',
        query: { organizationId: organization.id },
      }),
      $fetch<Array<{ id: string }>>('/api/employee', {
        credentials: 'include',
        query: { organizationId: organization.id },
      }),
    ])
    stats.value[organization.id] = { users, employeeCount: employees.length, isLoading: false }
  } catch {
    stats.value[organization.id] = { users: [], employeeCount: 0, isLoading: false }
  }
}

async function openOrganization(organization: OrganizationAccess) {
  await organizationStore.changeOrganization(organization)
  await navigateTo(organization.isManager ? '/schedule' : '/calendar')
}

onMounted(async () => {
  isLoading.value = true
  await Promise.all(organizationStore.organizations.map(loadStats))
  isLoading.value = false
})
</script>

<template>
  <section class="space-y-4">
    <div class="flex items-end justify-between gap-4">
      <div>
        <p class="text-xs font-semibold tracking-[0.14em] text-[var(--text-muted)] uppercase">
          {{ $t('ui.organizations') }}
        </p>
        <h2 class="mt-1 text-xl font-bold text-[var(--text-main)]">
          {{ $t('dashboard.organizationsTitle') }}
        </h2>
      </div>
      <span
        class="rounded-full bg-[var(--input-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--text-soft)]"
        >{{ organizationStore.organizations.length }}</span
      >
    </div>

    <div v-if="isLoading" class="grid gap-4 sm:grid-cols-2">
      <div
        v-for="item in organizationStore.organizations"
        :key="item.id"
        class="h-44 animate-pulse rounded-2xl border border-[var(--border-main)] bg-[var(--input-bg)]"
      />
    </div>
    <div v-else class="grid gap-4 sm:grid-cols-2">
      <button
        v-for="organization in organizationStore.organizations"
        :key="organization.id"
        type="button"
        class="group rounded-2xl border border-[var(--border-main)] bg-[var(--bg-context)] p-5 text-left transition hover:-translate-y-0.5 hover:border-[var(--text-blue)] hover:bg-[var(--bg-hover-context)]"
        @click="openOrganization(organization)"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="flex min-w-0 items-center gap-3">
            <span
              class="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[var(--border-main)] bg-[var(--input-bg)] font-bold text-[var(--text-blue)]"
              aria-hidden="true"
              >{{ initials(organization.name) }}</span
            >
            <h3 class="truncate font-bold text-[var(--text-main)]">{{ organization.name }}</h3>
          </div>
          <span
            class="shrink-0 rounded-full border border-[var(--border-main)] px-2 py-1 text-xs text-[var(--text-soft)]"
            >{{ roleLabel(organization.role) }}</span
          >
        </div>
        <p class="mt-3 line-clamp-2 min-h-10 text-sm text-[var(--text-muted)]">
          {{ organization.description || '—' }}
        </p>
        <div class="mt-4 grid grid-cols-2 gap-2 border-t border-[var(--border-main)] pt-4">
          <div>
            <p class="text-xs text-[var(--text-muted)]">{{ $t('ui.users') }}</p>
            <p class="mt-1 font-bold text-[var(--text-main)]">
              {{ stats[organization.id]?.users.length ?? '—' }}
            </p>
          </div>
          <div>
            <p class="text-xs text-[var(--text-muted)]">{{ $t('ui.employees') }}</p>
            <p class="mt-1 font-bold text-[var(--text-main)]">
              {{ stats[organization.id]?.employeeCount ?? '—' }}
            </p>
          </div>
        </div>
        <span class="mt-4 block text-sm font-semibold text-[var(--text-blue)]"
          >{{
            organization.isManager ? $t('ui.managerSchedule') : $t('ui.organizationCalendar')
          }}
          →</span
        >
      </button>
    </div>
  </section>
</template>

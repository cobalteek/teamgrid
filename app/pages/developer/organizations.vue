<script setup lang="ts">
import type { DeveloperOrganization, DeveloperUser } from '~~/types/developer'

definePageMeta({
  middleware: ['auth', 'developer'],
  layout: 'dashboard-admin',
})

const { t } = useI18n()
const users = ref<DeveloperUser[]>([])
const organizations = ref<DeveloperOrganization[]>([])
const isLoading = ref(true)
const isSubmitting = ref(false)
const message = ref('')
const errorMessage = ref('')

const createForm = reactive({ name: '', description: '', userId: '' })
const assignForm = reactive({ organizationId: '', userId: '', role: 'user' })

const userOptions = computed(() =>
  users.value.map((user) => ({
    value: user.id,
    label: user.name,
    description: user.email,
  })),
)

type RequestError = { data?: { message?: string }; message?: string }

function requestErrorMessage(error: unknown) {
  const requestError = (typeof error === 'object' && error !== null ? error : {}) as RequestError
  return requestError.data?.message || requestError.message || t('developer.saveError')
}

useHead({ title: computed(() => `${t('developer.title')} — TeamGrid`) })

function resetFeedback() {
  message.value = ''
  errorMessage.value = ''
}

async function loadData() {
  isLoading.value = true
  resetFeedback()
  try {
    const [loadedUsers, loadedOrganizations] = await Promise.all([
      $fetch<DeveloperUser[]>('/api/developer/users', { credentials: 'include' }),
      $fetch<DeveloperOrganization[]>('/api/developer/organizations', { credentials: 'include' }),
    ])
    users.value = loadedUsers
    organizations.value = loadedOrganizations
    if (!createForm.userId && users.value[0]) createForm.userId = users.value[0].id
    if (!assignForm.userId && users.value[0]) assignForm.userId = users.value[0].id
    if (!assignForm.organizationId && organizations.value[0]) {
      assignForm.organizationId = String(organizations.value[0].id)
    }
  } catch {
    errorMessage.value = t('developer.loadError')
  } finally {
    isLoading.value = false
  }
}

async function createOrganization() {
  resetFeedback()
  isSubmitting.value = true
  try {
    await $fetch('/api/developer/organizations', {
      method: 'POST',
      credentials: 'include',
      body: createForm,
    })
    message.value = t('developer.created')
    createForm.name = ''
    createForm.description = ''
    await loadData()
  } catch (error: unknown) {
    errorMessage.value = requestErrorMessage(error)
  } finally {
    isSubmitting.value = false
  }
}

async function assignOrganization() {
  resetFeedback()
  isSubmitting.value = true
  try {
    await $fetch('/api/developer/organization-members', {
      method: 'POST',
      credentials: 'include',
      body: {
        organizationId: Number(assignForm.organizationId),
        userId: assignForm.userId,
        role: assignForm.role,
      },
    })
    message.value = t('developer.assigned')
    await loadData()
  } catch (error: unknown) {
    errorMessage.value = requestErrorMessage(error)
  } finally {
    isSubmitting.value = false
  }
}

await loadData()
</script>

<template>
  <section class="mx-auto w-full max-w-6xl space-y-6">
    <div>
      <p class="text-xs font-semibold tracking-[0.14em] text-[var(--text-muted)] uppercase">
        {{ $t('developer.label') }}
      </p>
      <h1 class="mt-1 text-2xl font-bold text-[var(--text-main)]">{{ $t('developer.title') }}</h1>
      <p class="mt-1 text-sm text-[var(--text-muted)]">{{ $t('developer.subtitle') }}</p>
    </div>

    <p v-if="message" class="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-600">
      {{ message }}
    </p>
    <p v-if="errorMessage" class="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-600">
      {{ errorMessage }}
    </p>

    <div v-if="isLoading" class="rounded-2xl border border-[var(--border-main)] p-6">
      <Loading class="min-h-[160px] w-full" />
    </div>

    <template v-else>
      <div class="grid gap-6 lg:grid-cols-2">
        <form class="space-y-4 rounded-2xl border border-[var(--border-main)] bg-[var(--bg-context)] p-4 sm:p-6" @submit.prevent="createOrganization">
          <div>
            <h2 class="text-lg font-bold">{{ $t('developer.createOrganization') }}</h2>
            <p class="mt-1 text-sm text-[var(--text-muted)]">{{ $t('developer.createOrganizationHint') }}</p>
          </div>
          <label class="flex flex-col gap-2 text-sm font-medium">
            {{ $t('developer.organizationName') }}
            <input v-model="createForm.name" required class="min-h-11 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[var(--input-text)]" />
          </label>
          <label class="flex flex-col gap-2 text-sm font-medium">
            {{ $t('developer.organizationDescription') }}
            <input v-model="createForm.description" class="min-h-11 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[var(--input-text)]" />
          </label>
          <label class="flex flex-col gap-2 text-sm font-medium">
            {{ $t('developer.owner') }}
            <SearchableCombobox
              v-model="createForm.userId"
              :options="userOptions"
              :placeholder="$t('select.selectUser')"
              :no-options-text="$t('ui.noSearchResults')"
              required
            />
          </label>
          <button type="submit" class="min-h-11 cursor-pointer rounded-lg bg-[var(--btn-bg)] px-4 font-semibold text-[var(--btn-text)] transition hover:bg-[var(--bg-hover-context)] disabled:cursor-not-allowed disabled:opacity-50" :disabled="isSubmitting || !users.length">
            {{ $t('developer.create') }}
          </button>
        </form>

        <form class="space-y-4 rounded-2xl border border-[var(--border-main)] bg-[var(--bg-context)] p-4 sm:p-6" @submit.prevent="assignOrganization">
          <div>
            <h2 class="text-lg font-bold">{{ $t('developer.assignOrganization') }}</h2>
            <p class="mt-1 text-sm text-[var(--text-muted)]">{{ $t('developer.assignOrganizationHint') }}</p>
          </div>
          <label class="flex flex-col gap-2 text-sm font-medium">
            {{ $t('developer.organization') }}
            <select v-model="assignForm.organizationId" required class="min-h-11 cursor-pointer rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[var(--input-text)]">
              <option v-for="organization in organizations" :key="organization.id" :value="String(organization.id)">{{ organization.name }}</option>
            </select>
          </label>
          <label class="flex flex-col gap-2 text-sm font-medium">
            {{ $t('developer.user') }}
            <SearchableCombobox
              v-model="assignForm.userId"
              :options="userOptions"
              :placeholder="$t('select.selectUser')"
              :no-options-text="$t('ui.noSearchResults')"
              required
            />
          </label>
          <label class="flex flex-col gap-2 text-sm font-medium">
            {{ $t('developer.role') }}
            <select v-model="assignForm.role" class="min-h-11 cursor-pointer rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[var(--input-text)]">
              <option value="user">{{ $t('ui.user') }}</option>
              <option value="admin">{{ $t('ui.admin') }}</option>
              <option value="owner">{{ $t('ui.owner') }}</option>
            </select>
          </label>
          <button type="submit" class="min-h-11 cursor-pointer rounded-lg bg-[var(--btn-bg)] px-4 font-semibold text-[var(--btn-text)] transition hover:bg-[var(--bg-hover-context)] disabled:cursor-not-allowed disabled:opacity-50" :disabled="isSubmitting || !users.length || !organizations.length">
            {{ $t('developer.assign') }}
          </button>
        </form>
      </div>

      <div class="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-context)] p-4 sm:p-6">
        <h2 class="text-lg font-bold">{{ $t('developer.existingOrganizations') }}</h2>
        <div v-if="organizations.length" class="mt-4 divide-y divide-[var(--border-main)]">
          <div v-for="organization in organizations" :key="organization.id" class="flex items-center justify-between gap-4 py-3">
            <div class="min-w-0">
              <p class="truncate font-semibold">{{ organization.name }}</p>
              <p class="truncate text-sm text-[var(--text-muted)]">{{ organization.description || '—' }}</p>
            </div>
            <span class="shrink-0 text-sm text-[var(--text-muted)]">{{ organization._count.members }} {{ $t('developer.members') }}</span>
          </div>
        </div>
        <p v-else class="mt-4 text-sm text-[var(--text-muted)]">{{ $t('developer.noOrganizations') }}</p>
      </div>
    </template>
  </section>
</template>

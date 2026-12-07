<script setup lang="ts">
definePageMeta({
  middleware: ['auth'],
  layout: 'default',
})

const groupStore = useGroupStore()
const { t } = useI18n()
const form = reactive({ name: '', description: '' })
const formError = ref('')
const isCreating = ref(false)

await groupStore.getGroups()

useHead({ title: computed(() => `${t('group.title')} — TeamGrid`) })

async function createGroup() {
  formError.value = ''
  isCreating.value = true
  try {
    const group = await groupStore.createGroup(form.name, form.description)
    form.name = ''
    form.description = ''
    await navigateTo(`/groups/${group.id}`)
  } catch (error) {
    formError.value = String(error)
  } finally {
    isCreating.value = false
  }
}
</script>

<template>
  <section class="mx-auto w-full max-w-5xl space-y-6">
    <div>
      <p class="text-xs font-semibold tracking-[0.14em] text-[var(--text-muted)] uppercase">{{ $t('group.eyebrow') }}</p>
      <h1 class="mt-1 text-2xl font-bold text-[var(--text-main)]">{{ $t('group.title') }}</h1>
      <p class="mt-1 text-sm text-[var(--text-soft)]">{{ $t('group.subtitle') }}</p>
    </div>

    <form class="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-context)] p-4 sm:p-6" @submit.prevent="createGroup">
      <h2 class="text-lg font-bold text-[var(--text-main)]">{{ $t('group.createTitle') }}</h2>
      <div class="mt-4 grid gap-4 sm:grid-cols-2">
        <label class="flex flex-col gap-2 text-sm font-medium text-[var(--text-soft)]">
          {{ $t('group.name') }}
          <input v-model="form.name" required maxlength="100" class="min-h-11 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[var(--input-text)]" />
        </label>
        <label class="flex flex-col gap-2 text-sm font-medium text-[var(--text-soft)]">
          {{ $t('group.description') }}
          <input v-model="form.description" maxlength="500" class="min-h-11 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[var(--input-text)]" />
        </label>
      </div>
      <p v-if="formError" class="mt-3 text-sm text-[var(--btn-delete-text)]">{{ formError }}</p>
      <button type="submit" class="mt-5 min-h-11 cursor-pointer rounded-lg bg-[var(--btn-bg)] px-4 font-semibold text-[var(--btn-text)] disabled:cursor-not-allowed disabled:opacity-50" :disabled="isCreating">
        {{ $t('group.create') }}
      </button>
    </form>

    <div class="space-y-3">
      <h2 class="text-lg font-bold text-[var(--text-main)]">{{ $t('group.myGroups') }}</h2>
      <p v-if="!groupStore.groups.length" class="rounded-2xl border border-dashed border-[var(--border-main)] p-6 text-center text-sm text-[var(--text-muted)]">
        {{ $t('group.empty') }}
      </p>
      <NuxtLink v-for="group in groupStore.groups" :key="group.id" :to="`/groups/${group.id}`" class="block cursor-pointer rounded-2xl border border-[var(--border-main)] bg-[var(--bg-context)] p-4 transition hover:border-[var(--text-blue)] hover:bg-[var(--bg-hover-context)]">
        <div class="flex items-start justify-between gap-4">
          <div class="min-w-0">
            <h3 class="truncate text-lg font-bold text-[var(--text-main)]">{{ group.name }}</h3>
            <p class="mt-1 text-sm text-[var(--text-soft)]">{{ group.description || '—' }}</p>
          </div>
          <span class="shrink-0 rounded-full border border-[var(--border-main)] px-2.5 py-1 text-xs font-semibold text-[var(--text-soft)]">
            {{ group.memberCount }} · {{ $t(`group.roles.${group.role}`) }}
          </span>
        </div>
      </NuxtLink>
    </div>
  </section>
</template>

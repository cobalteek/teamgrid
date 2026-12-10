<script setup lang="ts">
definePageMeta({
  middleware: ['auth'],
  layout: 'default',
})

const route = useRoute()
const groupStore = useGroupStore()
const errorMessage = ref('')

try {
  const result = await groupStore.acceptInvite(String(route.params.token))
  await navigateTo(`/groups/${result.groupId}`)
} catch (error) {
  errorMessage.value = String(error)
}
</script>

<template>
  <section class="mx-auto w-full max-w-lg rounded-2xl border border-[var(--border-main)] bg-[var(--bg-context)] p-6 text-center">
    <p v-if="errorMessage" class="text-sm text-[var(--btn-delete-text)]">{{ errorMessage }}</p>
    <p v-else class="text-sm text-[var(--text-soft)]">{{ $t('group.joining') }}</p>
  </section>
</template>

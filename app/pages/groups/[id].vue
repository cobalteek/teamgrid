<script setup lang="ts">
import ScheduleCalendar from '~/components/ScheduleCalendar.vue'
import GroupEventModalContent from '~/components/GroupEventModalContent.vue'
import type { GroupDetails, GroupEventPayload, GroupRole } from '~~/types/group'

definePageMeta({
  middleware: ['auth'],
  layout: 'default',
})

const route = useRoute()
const groupStore = useGroupStore()
const { t } = useI18n()
const groupId = Number(route.params.id)

if (!Number.isInteger(groupId) || groupId <= 0) {
  throw createError({ statusCode: 404, statusMessage: 'error.group.notFound' })
}

await groupStore.getGroup(groupId)

const group = computed(() => groupStore.currentGroup as GroupDetails)
const isManager = computed(() => group.value.role === 'owner' || group.value.role === 'admin')
const isOwner = computed(() => group.value.role === 'owner')
const editForm = reactive({ name: '', description: '' })
const editError = ref('')
const inviteLink = ref('')
const copied = ref(false)
const confirmKind = ref<'deleteGroup' | 'removeMember' | 'deleteEvent' | null>(null)
const pendingMemberId = ref<string | null>(null)
const pendingEventId = ref<string | null>(null)
const isConfirmLoading = ref(false)
const isEventModalOpen = ref(false)
const isEventSaving = ref(false)
const eventError = ref('')
const today = new Date().toISOString().slice(0, 10)
const eventInfo = reactive({
  dateStr: today,
  date: new Date(`${today}T00:00:00Z`),
})

const confirmMessage = computed(() => {
  if (confirmKind.value === 'deleteGroup') return t('group.deleteConfirm')
  if (confirmKind.value === 'removeMember') return t('group.removeConfirm')
  if (confirmKind.value === 'deleteEvent') return t('group.deleteEventConfirm')
  return ''
})

watch(
  group,
  (value) => {
    if (value) {
      editForm.name = value.name
      editForm.description = value.description
    }
  },
  { immediate: true },
)

useHead({ title: computed(() => `${group.value?.name ?? t('group.title')} — TeamGrid`) })

async function saveGroup() {
  editError.value = ''
  try {
    await groupStore.updateGroup(groupId, editForm.name, editForm.description)
    await groupStore.getGroup(groupId)
  } catch (error) {
    editError.value = String(error)
  }
}

function requestDeleteGroup() {
  confirmKind.value = 'deleteGroup'
}

function requestRemoveMember(userId: string) {
  pendingMemberId.value = userId
  confirmKind.value = 'removeMember'
}

function openEventModal(date = today) {
  if (!isManager.value) return
  eventInfo.dateStr = date
  eventInfo.date = new Date(`${date}T00:00:00Z`)
  eventError.value = ''
  isEventModalOpen.value = true
}

function handleCalendarEventClick(item: { id: string; type: 'shift' | 'groupEvent' }) {
  if (!isManager.value || item.type !== 'groupEvent') return
  pendingEventId.value = item.id
  confirmKind.value = 'deleteEvent'
}

function closeConfirm() {
  confirmKind.value = null
  pendingMemberId.value = null
  pendingEventId.value = null
  isConfirmLoading.value = false
}

async function confirmAction() {
  const kind = confirmKind.value
  const memberId = pendingMemberId.value
  const eventId = pendingEventId.value
  if (!kind) return

  isConfirmLoading.value = true
  try {
    if (kind === 'deleteGroup') {
      await groupStore.deleteGroup(groupId)
      await navigateTo('/groups')
      return
    }

    if (kind === 'removeMember' && memberId) {
      await groupStore.removeMember(groupId, memberId)
      return
    }

    if (kind === 'deleteEvent' && eventId) {
      await groupStore.deleteEvent(groupId, eventId)
      await groupStore.getGroup(groupId)
    }
  } finally {
    closeConfirm()
  }
}

async function createGroupEvent(payload: GroupEventPayload) {
  isEventSaving.value = true
  eventError.value = ''
  try {
    await groupStore.createEvent(groupId, payload)
    isEventModalOpen.value = false
    await groupStore.getGroup(groupId)
  } catch (error) {
    eventError.value = String(error)
  } finally {
    isEventSaving.value = false
  }
}

async function createInvite() {
  const result = await groupStore.createInvite(groupId)
  inviteLink.value = `${window.location.origin}/teamgrid/groups/invite/${result.token}`
  copied.value = false
}

async function copyInvite() {
  if (!inviteLink.value) return
  await navigator.clipboard.writeText(inviteLink.value)
  copied.value = true
}

async function changeRole(userId: string, role: GroupRole) {
  if (role === 'owner') return
  await groupStore.changeMemberRole(groupId, userId, role)
}
</script>

<template>
  <section class="mx-auto w-full max-w-5xl space-y-6">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <NuxtLink to="/groups" class="cursor-pointer text-sm font-semibold text-[var(--text-blue)]">← {{ $t('group.back') }}</NuxtLink>
        <h1 class="mt-2 text-2xl font-bold text-[var(--text-main)]">{{ group.name }}</h1>
        <p class="mt-1 text-sm text-[var(--text-soft)]">{{ group.description || '—' }}</p>
      </div>
      <span class="rounded-full border border-[var(--border-main)] px-3 py-1.5 text-sm font-semibold text-[var(--text-soft)]">
        {{ $t(`group.roles.${group.role}`) }} · {{ group.memberCount }}
      </span>
    </div>
    <div class="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-context)] p-4 sm:p-6">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 class="text-lg font-bold text-[var(--text-main)]">{{ $t('group.sharedSchedule') }}</h2>
          <p class="mt-1 text-sm text-[var(--text-soft)]">{{ $t('group.sharedScheduleDescription') }}</p>
        </div>
        <button
          v-if="isManager"
          type="button"
          class="min-h-10 cursor-pointer rounded-lg bg-[var(--btn-bg)] px-3 text-sm font-semibold text-[var(--btn-text)] transition hover:bg-[var(--bg-hover-context)]"
          @click="openEventModal()"
        >
          {{ $t('group.addEvent') }}
        </button>
      </div>
      <p v-if="eventError" class="mt-3 text-sm text-[var(--btn-delete-text)]">{{ eventError }}</p>
      <p v-if="!group.sharedShifts.length && !group.events.length" class="mt-4 rounded-xl border border-dashed border-[var(--border-main)] p-5 text-center text-sm text-[var(--text-muted)]">{{ $t('group.noSharedItems') }}</p>
      <div v-else class="mt-4 rounded-xl border border-[var(--border-main)] p-3 sm:p-5">
        <ScheduleCalendar
          :shifts="[...group.sharedShifts, ...group.events]"
          @date-click="openEventModal"
          @event-click="handleCalendarEventClick"
        />
      </div>
    </div>

    <div v-if="isManager" class="grid gap-6 lg:grid-cols-2">
      <form class="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-context)] p-4 sm:p-6" @submit.prevent="saveGroup">
        <h2 class="text-lg font-bold text-[var(--text-main)]">{{ $t('group.settings') }}</h2>
        <div class="mt-4 space-y-4">
          <label class="flex flex-col gap-2 text-sm font-medium text-[var(--text-soft)]">
            {{ $t('group.name') }}
            <input v-model="editForm.name" maxlength="100" required class="min-h-11 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[var(--input-text)]" />
          </label>
          <label class="flex flex-col gap-2 text-sm font-medium text-[var(--text-soft)]">
            {{ $t('group.description') }}
            <textarea v-model="editForm.description" maxlength="500" rows="2" class="rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 text-[var(--input-text)]" />
          </label>
        </div>
        <p v-if="editError" class="mt-3 text-sm text-[var(--btn-delete-text)]">{{ editError }}</p>
        <div class="mt-5 flex flex-wrap gap-2">
          <button type="submit" class="min-h-11 cursor-pointer rounded-lg bg-[var(--btn-bg)] px-4 font-semibold text-[var(--btn-text)]">{{ $t('btn.save') }}</button>
          <button v-if="isOwner" type="button" class="cursor-pointer rounded-lg border border-[var(--border-main)] px-4 font-semibold text-[var(--btn-delete-text)]" @click="requestDeleteGroup">{{ $t('btn.delete') }}</button>
        </div>
      </form>

      <div class="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-context)] p-4 sm:p-6">
        <h2 class="text-lg font-bold text-[var(--text-main)]">{{ $t('group.inviteTitle') }}</h2>
        <p class="mt-1 text-sm text-[var(--text-soft)]">{{ $t('group.inviteDescription') }}</p>
        <button type="button" class="mt-4 min-h-11 cursor-pointer rounded-lg border border-[var(--border-main)] px-4 font-semibold text-[var(--text-soft)] hover:border-[var(--text-blue)]" @click="createInvite">
          {{ $t('group.createInvite') }}
        </button>
        <div v-if="inviteLink" class="mt-4 space-y-2">
          <input :value="inviteLink" readonly class="min-h-11 w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-sm text-[var(--input-text)]" />
          <button type="button" class="cursor-pointer text-sm font-semibold text-[var(--text-blue)]" @click="copyInvite">
            {{ copied ? $t('group.copied') : $t('group.copyInvite') }}
          </button>
        </div>
      </div>
    </div>

    <div class="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-context)] p-4 sm:p-6">
      <div class="flex items-center justify-between gap-3">
        <div>
          <h2 class="text-lg font-bold text-[var(--text-main)]">{{ $t('group.members') }}</h2>
          <p class="mt-1 text-sm text-[var(--text-soft)]">{{ $t('group.membersDescription') }}</p>
        </div>
        <span class="rounded-full bg-[var(--input-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--text-soft)]">{{ group.members.length }}</span>
      </div>
      <div class="mt-4 divide-y divide-[var(--border-main)]">
        <div v-for="member in group.members" :key="member.userId" class="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div class="min-w-0">
            <p class="truncate font-semibold text-[var(--text-main)]">{{ member.name }}</p>
            <p class="truncate text-sm text-[var(--text-muted)]">{{ member.email }}</p>
          </div>
          <div class="flex items-center gap-2">
            <select
              v-if="isOwner && member.role !== 'owner'"
              :value="member.role"
              class="min-h-10 cursor-pointer rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-2 text-sm text-[var(--input-text)]"
              @change="changeRole(member.userId, ($event.target as HTMLSelectElement).value as GroupRole)"
            >
              <option value="member">{{ $t('group.roles.member') }}</option>
              <option value="admin">{{ $t('group.roles.admin') }}</option>
            </select>
            <span v-else class="rounded-full border border-[var(--border-main)] px-2.5 py-1 text-xs font-semibold text-[var(--text-soft)]">{{ $t(`group.roles.${member.role}`) }}</span>
            <button v-if="isManager && member.role !== 'owner'" type="button" class="cursor-pointer rounded-lg px-2 py-2 text-sm font-semibold text-[var(--btn-delete-text)]" @click="requestRemoveMember(member.userId)">
              {{ $t('group.remove') }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <GroupEventModalContent
      v-model="isEventModalOpen"
      :info="eventInfo"
      :is-loading="isEventSaving"
      :error="eventError"
      @submit="createGroupEvent"
    />

    <Confirm
      :model-value="confirmKind !== null"
      :message="confirmMessage"
      :is-loading="isConfirmLoading"
      @submit="confirmAction"
      @close="closeConfirm"
    />
  </section>
</template>

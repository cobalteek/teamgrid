<script setup lang="ts">
import { storeToRefs } from 'pinia'
import PersonalShiftModalContent from '~/components/PersonalShiftModalContent.vue'
import ScheduleCalendar from '~/components/ScheduleCalendar.vue'
import type { OrganizationShift, PersonalShift, PersonalShiftPayload } from '~~/types/group'
import { hoursToUnpaidBreakMinutes, unpaidBreakMinutesToHours } from '~~/shared/utils/unpaidBreak'

definePageMeta({
  middleware: ['auth'],
  layout: 'default',
})

const personalShiftStore = usePersonalShiftStore()
const organizationShiftStore = useOrganizationShiftStore()
const groupStore = useGroupStore()
const organizationStore = useOrganizationStore()
const userSettingsStore = useUserSettingsStore()
const { settings: userSettings } = storeToRefs(userSettingsStore)
const { t } = useI18n()

const calendarCard = ref<HTMLElement | null>(null)
const mobileCalendar = ref(false)
let calendarLayoutCleanup: (() => void) | undefined

onMounted(() => {
  const card = calendarCard.value
  if (!card) return
  const narrow = window.matchMedia('(width < 48rem)')
  const header = card.closest('main')?.parentElement?.querySelector('header')
  function updateLayout() {
    mobileCalendar.value = narrow.matches
    if (narrow.matches && card) {
      const top = card.getBoundingClientRect().top + window.scrollY
      card.style.setProperty('--calendar-top', `${top}px`)
    }
  }
  const observer = new ResizeObserver(updateLayout)
  if (header) observer.observe(header)
  window.addEventListener('resize', updateLayout)
  updateLayout()
  calendarLayoutCleanup = () => {
    observer.disconnect()
    window.removeEventListener('resize', updateLayout)
  }
})
onBeforeUnmount(() => calendarLayoutCleanup?.())

const today = new Date().toISOString().slice(0, 10)
const createInfo = reactive({
  dateStr: today,
  date: new Date(`${today}T00:00:00Z`),
})
const form = reactive({
  date: today,
  title: '',
  note: '',
  allDay: true,
  startTime: '',
  endTime: '',
  unpaidBreakHours: '' as number | string,
})
const editingId = ref<string | null>(null)
const editingShare = ref(false)
const formError = ref('')
const isSaving = ref(false)
const isCreateModalOpen = ref(false)
const sharingId = ref<string | null>(null)
const isDeleteConfirmOpen = ref(false)
const isDeleteLoading = ref(false)
const pendingDeleteShiftId = ref<string | null>(null)

await Promise.all([
  personalShiftStore.getShifts(),
  organizationShiftStore.getShifts(),
  groupStore.getGroups(),
  organizationStore.initialize(),
  userSettingsStore.getSettings(),
])

const visibleOrganizationShifts = computed(() => {
  if (!userSettings.value.showOrganizationShifts) return []

  const selectedIds = new Set(userSettings.value.organizationShiftOrganizationIds)
  return organizationShiftStore.shifts.filter((shift) => selectedIds.has(shift.organizationId))
})

const calendarShifts = computed(() => [
  ...personalShiftStore.shifts,
  ...visibleOrganizationShifts.value,
])

useHead({
  title: computed(() => `${t('personalSchedule.title')} — TeamGrid`),
})

function resetForm() {
  editingId.value = null
  form.date = today
  form.title = ''
  form.note = ''
  form.allDay = true
  form.startTime = ''
  form.endTime = ''
  form.unpaidBreakHours = ''
  editingShare.value = false
  formError.value = ''
}

function openCreateModal(date = today) {
  createInfo.dateStr = date
  createInfo.date = new Date(`${date}T00:00:00Z`)
  isCreateModalOpen.value = true
}

function minutesToTime(value: number | null) {
  if (value === null) return ''
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`
}

function timeToMinutes(value: string) {
  if (!value) return null
  const [hours = 0, minutes = 0] = value.split(':').map(Number)
  return hours * 60 + minutes
}

function payload() {
  return {
    date: form.date,
    title: form.title,
    note: form.note || null,
    allDay: form.allDay,
    startTime: form.allDay ? null : timeToMinutes(form.startTime),
    endTime: form.allDay ? null : timeToMinutes(form.endTime),
    unpaidBreakMinutes: form.allDay ? null : hoursToUnpaidBreakMinutes(form.unpaidBreakHours),
  }
}

async function syncShiftSharing(shift: PersonalShift, shouldShare: boolean) {
  const selected = new Set(shouldShare ? groupStore.groups.map((group) => group.id) : [])

  await Promise.all(
    groupStore.groups.map(async (group) => {
      const isShared = shift.shares.some((share) => share.groupId === group.id)
      if (selected.has(group.id) && !isShared) {
        await personalShiftStore.shareShift(shift.id, group.id)
      } else if (!selected.has(group.id) && isShared) {
        await personalShiftStore.unshareShift(shift.id, group.id)
      }
    }),
  )
}

async function createShiftsFromModal(value: { shifts: PersonalShiftPayload[]; share: boolean }) {
  formError.value = ''
  try {
    await personalShiftStore.createShifts({
      shifts: value.shifts,
      groupIds: value.share ? groupStore.groups.map((group) => group.id) : [],
    })
    isCreateModalOpen.value = false
    await personalShiftStore.getShifts()
  } catch (error) {
    formError.value = String(error)
    isCreateModalOpen.value = false
  }
}

async function saveShift() {
  formError.value = ''
  isSaving.value = true
  try {
    if (!editingId.value) return

    const values = payload()
    if (!values.allDay && (values.startTime === null || values.endTime === null || values.endTime <= values.startTime)) {
      formError.value = t('error.personalShift.invalidTime')
      return
    }
    if (!values.allDay && values.unpaidBreakMinutes !== null && values.startTime !== null &&
        values.endTime !== null && values.unpaidBreakMinutes > values.endTime - values.startTime) {
      formError.value = t('error.personalShift.invalidUnpaidBreak')
      return
    }
    const shift = await personalShiftStore.updateShift(editingId.value, values)
    await syncShiftSharing(shift, editingShare.value)
    await personalShiftStore.getShifts()
    if (editingId.value === shift.id) resetForm()
  } catch (error) {
    formError.value = String(error)
  } finally {
    isSaving.value = false
  }
}

const editForm = ref<HTMLFormElement | null>(null)

function editCalendarShift(item: { id: string; organizationShift: boolean }) {
  if (item.organizationShift) return
  const shift = personalShiftStore.shifts.find((shift) => shift.id === item.id)
  if (shift) editShift(shift)
}

async function editShift(shift: PersonalShift) {
  editingId.value = shift.id
  form.date = shift.date.slice(0, 10)
  form.title = shift.title
  form.note = shift.note ?? ''
  form.allDay = shift.allDay
  form.startTime = minutesToTime(shift.startTime)
  form.endTime = minutesToTime(shift.endTime)
  form.unpaidBreakHours = unpaidBreakMinutesToHours(shift.unpaidBreakMinutes)
  editingShare.value = shift.shares.length > 0
  formError.value = ''
  await nextTick()
  editForm.value?.scrollIntoView({ block: 'center' })
}

function requestDeleteShift(shift: PersonalShift) {
  pendingDeleteShiftId.value = shift.id
  isDeleteConfirmOpen.value = true
}

function closeDeleteConfirm() {
  isDeleteConfirmOpen.value = false
  pendingDeleteShiftId.value = null
  isDeleteLoading.value = false
}

async function confirmDeleteShift() {
  const shiftId = pendingDeleteShiftId.value
  if (!shiftId) return

  isDeleteLoading.value = true
  try {
    await personalShiftStore.deleteShift(shiftId)
  } finally {
    closeDeleteConfirm()
  }
}

async function toggleShiftSharing(shift: PersonalShift, shouldShare: boolean) {
  if (!groupStore.groups.length) return

  sharingId.value = shift.id
  try {
    await syncShiftSharing(shift, shouldShare)
    await personalShiftStore.getShifts()
  } finally {
    sharingId.value = null
  }
}

async function toggleShareDefault(value: boolean) {
  const previous = userSettings.value.sharePersonalShiftsByDefault
  userSettings.value.sharePersonalShiftsByDefault = value
  try {
    await userSettingsStore.updateSettings({ sharePersonalShiftsByDefault: value })
  } catch (error) {
    userSettings.value.sharePersonalShiftsByDefault = previous
    formError.value = String(error)
  }
}

async function toggleOrganizationShifts(value: boolean) {
  const previousShow = userSettings.value.showOrganizationShifts
  const previousIds = [...userSettings.value.organizationShiftOrganizationIds]
  const organizationIds = previousIds.length
    ? previousIds
    : organizationStore.organizations.map((organization) => organization.id)

  userSettings.value.showOrganizationShifts = value
  userSettings.value.organizationShiftOrganizationIds = organizationIds

  try {
    await userSettingsStore.updateSettings({
      showOrganizationShifts: value,
      organizationShiftOrganizationIds: organizationIds,
    })
  } catch (error) {
    userSettings.value.showOrganizationShifts = previousShow
    userSettings.value.organizationShiftOrganizationIds = previousIds
    formError.value = String(error)
  }
}

async function toggleOrganization(organizationId: number, value: boolean) {
  const previousIds = [...userSettings.value.organizationShiftOrganizationIds]
  const nextIds = value
    ? [...new Set([...previousIds, organizationId])]
    : previousIds.filter((id) => id !== organizationId)

  userSettings.value.organizationShiftOrganizationIds = nextIds
  try {
    await userSettingsStore.updateSettings({ organizationShiftOrganizationIds: nextIds })
  } catch (error) {
    userSettings.value.organizationShiftOrganizationIds = previousIds
    formError.value = String(error)
  }
}

function dateLabel(date: string) {
  return new Date(date).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
  })
}

function timeLabel(shift: PersonalShift | OrganizationShift) {
  if (shift.allDay) return t('personalSchedule.allDay')
  return `${minutesToTime(shift.startTime)}–${minutesToTime(shift.endTime)}`
}
</script>

<template>
  <section class="mx-auto w-full min-w-0 max-w-5xl space-y-6">
    <div class="hidden md:block">
      <p class="text-xs font-semibold tracking-[0.14em] text-[var(--text-muted)] uppercase">
        {{ $t('personalSchedule.eyebrow') }}
      </p>
      <h1 class="mt-1 text-2xl font-bold text-[var(--text-main)]">
        {{ $t('personalSchedule.title') }}
      </h1>
      <p class="mt-1 text-sm text-[var(--text-soft)]">{{ $t('personalSchedule.subtitle') }}</p>
    </div>

    <div ref="calendarCard" class="personal-calendar-card rounded-2xl border border-[var(--border-main)] bg-[var(--bg-context)] md:p-5">
      <ScheduleCalendar class="personal-calendar" :fill-height="mobileCalendar" :shifts="calendarShifts"
        @date-click="openCreateModal"
        @event-click="editCalendarShift"
      />
    </div>

    <form
      v-if="editingId"
      ref="editForm"
      class="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-context)] p-4 sm:p-6"
      @submit.prevent="saveShift"
    >
      <div class="grid gap-4 sm:grid-cols-2">
        <label class="flex flex-col gap-2 text-sm font-medium text-[var(--text-soft)]">
          {{ $t('personalSchedule.date') }}
          <input
            v-model="form.date"
            type="date"
            required
            class="min-h-11 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[var(--input-text)]"
          />
        </label>
        <label class="flex flex-col gap-2 text-sm font-medium text-[var(--text-soft)]">
          {{ $t('personalSchedule.titleField') }}
          <input
            v-model="form.title"
            required
            maxlength="120"
            :placeholder="$t('personalSchedule.titlePlaceholder')"
            class="min-h-11 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[var(--input-text)]"
          />
        </label>
        <label class="flex flex-col gap-2 text-sm font-medium text-[var(--text-soft)]">
          {{ $t('personalSchedule.workTime') }}
          <select
            v-model="form.allDay"
            class="min-h-11 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[var(--input-text)]"
          >
            <option :value="true">{{ $t('personalSchedule.allDay') }}</option>
            <option :value="false">{{ $t('personalSchedule.setTimes') }}</option>
          </select>
        </label>
        <div class="grid min-w-0 grid-cols-2 gap-3">
          <label class="flex flex-col gap-2 text-sm font-medium text-[var(--text-soft)]">
            {{ $t('ui.timeFrom') }}
            <input
              v-model="form.startTime"
              :disabled="form.allDay"
              type="time"
              required
              class="min-h-11 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[var(--input-text)]"
            />
          </label>
          <label class="flex flex-col gap-2 text-sm font-medium text-[var(--text-soft)]">
            {{ $t('ui.timeTo') }}
            <input
              v-model="form.endTime"
              :disabled="form.allDay"
              type="time"
              required
              class="min-h-11 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[var(--input-text)]"
            />
          </label>
        </div>
        <label
          class="flex flex-col gap-2 text-sm font-medium text-[var(--text-soft)] sm:col-span-2"
        >
          {{ $t('schedule.unpaidBreakHours') }}
          <input
            v-model="form.unpaidBreakHours"
            :disabled="form.allDay"
            type="number"
            min="0"
            max="24"
            step="any"
            :placeholder="$t('schedule.unpaidBreakHours')"
            class="min-h-11 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[var(--input-text)]"
          />
          <span class="text-xs font-normal text-[var(--text-muted)]">{{
            $t('schedule.unpaidBreakHelp')
          }}</span>
        </label>
        <label
          class="flex flex-col gap-2 text-sm font-medium text-[var(--text-soft)] sm:col-span-2"
        >
          {{ $t('personalSchedule.note') }}
          <textarea
            v-model="form.note"
            rows="2"
            maxlength="500"
            class="rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 text-[var(--input-text)]"
          />
        </label>
      </div>

      <div class="mt-5 border-t border-[var(--border-main)] pt-4">
        <label
          class="flex cursor-pointer items-start gap-3 text-sm text-[var(--text-soft)]"
          :class="!groupStore.groups.length ? 'cursor-not-allowed opacity-50' : ''"
        >
          <input
            v-model="editingShare"
            type="checkbox"
            class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--primary)]"
            :disabled="!groupStore.groups.length"
          />
          <span>
            <span class="block font-semibold text-[var(--text-main)]">{{
              $t('personalSchedule.shareShift')
            }}</span>
            <span class="mt-1 block text-xs text-[var(--text-muted)]">{{
              $t('personalSchedule.shareShiftDescription')
            }}</span>
          </span>
        </label>
      </div>

      <p v-if="formError" class="mt-3 text-sm text-[var(--btn-delete-text)]">{{ formError }}</p>
      <div class="mt-5 flex flex-col gap-3 sm:flex-row sm:justify-end">
        <button
          v-if="editingId"
          type="button"
          class="min-h-11 cursor-pointer rounded-lg border border-[var(--border-main)] px-4 font-semibold text-[var(--text-soft)]"
          @click="resetForm"
        >
          {{ $t('btn.cancel') }}
        </button>
        <button
          type="submit"
          class="min-h-11 cursor-pointer rounded-lg bg-[var(--btn-bg)] px-4 font-semibold text-[var(--btn-text)] transition hover:bg-[var(--bg-hover-context)] disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="isSaving"
        >
          {{ editingId ? $t('personalSchedule.saveChanges') : $t('personalSchedule.add') }}
        </button>
      </div>
    </form>

    <div
      class="flex flex-col gap-4 rounded-2xl border border-[var(--border-main)] bg-[var(--bg-context)] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6"
    >
      <div class="grid gap-4 sm:grid-cols-2 sm:items-start">
        <label class="flex cursor-pointer items-start gap-3 text-sm text-[var(--text-soft)]">
          <input
            type="checkbox"
            class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--primary)]"
            :checked="userSettings.sharePersonalShiftsByDefault"
            :disabled="!groupStore.groups.length"
            @change="toggleShareDefault(($event.target as HTMLInputElement).checked)"
          />
          <span>
            <span class="block font-semibold text-[var(--text-main)]">{{
              $t('personalSchedule.shareByDefault')
            }}</span>
            <span class="mt-1 block text-xs text-[var(--text-muted)]">{{
              $t('personalSchedule.shareByDefaultDescription')
            }}</span>
          </span>
        </label>
        <label
          class="flex cursor-pointer items-start gap-3 text-sm text-[var(--text-soft)]"
          :class="!organizationStore.organizations.length ? 'cursor-not-allowed opacity-50' : ''"
        >
          <input
            type="checkbox"
            class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--primary)]"
            :checked="userSettings.showOrganizationShifts"
            :disabled="!organizationStore.organizations.length"
            @change="toggleOrganizationShifts(($event.target as HTMLInputElement).checked)"
          />
          <span>
            <span class="block font-semibold text-[var(--text-main)]">{{
              $t('personalSchedule.showOrganizationShifts')
            }}</span>
            <span class="mt-1 block text-xs text-[var(--text-muted)]">{{
              $t('personalSchedule.showOrganizationShiftsDescription')
            }}</span>
          </span>
        </label>
      </div>
      <button
        type="button"
        class="min-h-11 shrink-0 cursor-pointer rounded-lg bg-[var(--btn-bg)] px-4 font-semibold text-[var(--btn-text)] transition hover:bg-[var(--bg-hover-context)]"
        @click="openCreateModal()"
      >
        {{ $t('personalSchedule.add') }}
      </button>
    </div>

    <div
      v-if="userSettings.showOrganizationShifts && organizationStore.organizations.length > 1"
      class="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-context)] p-4 sm:p-6"
    >
      <p class="text-sm font-semibold text-[var(--text-main)]">
        {{ $t('personalSchedule.selectOrganizations') }}
      </p>
      <div class="mt-3 grid gap-2 sm:grid-cols-2">
        <label
          v-for="organization in organizationStore.organizations"
          :key="organization.id"
          class="flex cursor-pointer items-center gap-3 rounded-lg border border-[var(--border-main)] px-3 py-2 text-sm text-[var(--text-soft)]"
        >
          <input
            type="checkbox"
            class="h-5 w-5 accent-[var(--primary)]"
            :checked="userSettings.organizationShiftOrganizationIds.includes(organization.id)"
            @change="
              toggleOrganization(organization.id, ($event.target as HTMLInputElement).checked)
            "
          />
          {{ organization.name }}
        </label>
      </div>
    </div>

    <div class="space-y-3">
      <div class="flex items-center justify-between gap-3">
        <h2 class="text-lg font-bold text-[var(--text-main)]">
          {{ $t('personalSchedule.myShifts') }}
        </h2>
        <span
          class="rounded-full bg-[var(--input-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--text-soft)]"
        >
          {{ personalShiftStore.shifts.length }}
        </span>
      </div>
      <div
        v-if="personalShiftStore.isLoading && !personalShiftStore.shifts.length"
        class="text-sm text-[var(--text-muted)]"
      >
        {{ $t('ui.loading') }}
      </div>
      <p
        v-else-if="!personalShiftStore.shifts.length"
        class="rounded-2xl border border-dashed border-[var(--border-main)] p-6 text-center text-sm text-[var(--text-muted)]"
      >
        {{ $t('personalSchedule.empty') }}
      </p>
      <article
        v-for="shift in personalShiftStore.shifts"
        :key="shift.id"
        class="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-context)] p-4"
      >
        <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p class="text-xs font-semibold tracking-wide text-[var(--text-muted)] uppercase">
              {{ dateLabel(shift.date) }} · {{ timeLabel(shift) }}
            </p>
            <h3 class="mt-1 text-lg font-bold text-[var(--text-main)]">{{ shift.title }}</h3>
            <p
              v-if="shift.unpaidBreakMinutes !== null"
              class="mt-1 text-xs text-[var(--text-muted)]"
            >
              {{ $t('schedule.unpaidBreak') }}:
              {{ unpaidBreakMinutesToHours(shift.unpaidBreakMinutes) }}
              {{ $t('schedule.hoursShort') }}
            </p>
            <p v-if="shift.note" class="mt-1 text-sm text-[var(--text-soft)]">{{ shift.note }}</p>
          </div>
          <div class="flex gap-2">
            <button
              type="button"
              class="cursor-pointer rounded-lg border border-[var(--border-main)] px-3 py-2 text-sm font-semibold text-[var(--text-soft)]"
              @click="editShift(shift)"
            >
              {{ $t('btn.edit') }}
            </button>
            <button
              type="button"
              class="cursor-pointer rounded-lg border border-[var(--border-main)] px-3 py-2 text-sm font-semibold text-[var(--btn-delete-text)]"
              @click="requestDeleteShift(shift)"
            >
              {{ $t('btn.delete') }}
            </button>
          </div>
        </div>
        <div v-if="groupStore.groups.length" class="mt-4 border-t border-[var(--border-main)] pt-3">
          <label
            class="flex cursor-pointer items-center gap-3 text-sm text-[var(--text-soft)]"
            :class="sharingId === shift.id ? 'opacity-50' : ''"
          >
            <input
              type="checkbox"
              :checked="shift.shares.length > 0"
              :disabled="sharingId === shift.id"
              class="h-5 w-5 accent-[var(--primary)]"
              @change="toggleShiftSharing(shift, ($event.target as HTMLInputElement).checked)"
            />
            {{ $t('personalSchedule.shareShift') }}
          </label>
        </div>
      </article>
      <template v-if="visibleOrganizationShifts.length">
        <h2 class="mt-8 text-lg font-bold text-[var(--text-main)]">
          {{ $t('personalSchedule.organizationShifts') }}
        </h2>
        <article
          v-for="shift in visibleOrganizationShifts"
          :key="shift.id"
          class="rounded-2xl border border-teal-500/30 bg-[var(--bg-context)] p-4"
        >
          <p class="text-xs font-semibold tracking-wide text-teal-600 uppercase dark:text-teal-300">
            {{ shift.organizationName }} · {{ dateLabel(shift.date) }} · {{ timeLabel(shift) }}
          </p>
          <h3 class="mt-1 text-lg font-bold text-[var(--text-main)]">{{ shift.title }}</h3>
          <p v-if="shift.unpaidBreakMinutes !== null" class="mt-1 text-xs text-[var(--text-muted)]">
            {{ $t('schedule.unpaidBreak') }}:
            {{ unpaidBreakMinutesToHours(shift.unpaidBreakMinutes) }}
            {{ $t('schedule.hoursShort') }}
          </p>
        </article>
      </template>
    </div>

    <PersonalShiftModalContent
      v-model="isCreateModalOpen"
      :info="createInfo"
      :share-by-default="userSettings.sharePersonalShiftsByDefault"
      :has-groups="groupStore.groups.length > 0"
      @submit="createShiftsFromModal"
    />

    <Confirm
      :model-value="isDeleteConfirmOpen"
      :message="t('personalSchedule.deleteConfirm')"
      :is-loading="isDeleteLoading"
      @submit="confirmDeleteShift"
      @close="closeDeleteConfirm"
    />
  </section>
</template>

<style scoped>
@media (width < 48rem) {
  .personal-calendar-card {
    height: max(24rem, calc(100dvh - var(--calendar-top, 5rem) - env(safe-area-inset-bottom)));
  }

  .personal-calendar,
  .personal-calendar :deep(> div) {
    height: 100%;
  }

  .personal-calendar :deep(.fc-daygrid-body tbody:has(> tr:nth-child(5))) {
    --calendar-weeks: 5;
  }

  .personal-calendar :deep(.fc-daygrid-body tbody:has(> tr:nth-child(6))) {
    --calendar-weeks: 6;
  }

  .personal-calendar :deep(.fc-daygrid-body tbody > tr) {
    height: calc(100% / var(--calendar-weeks, 4));
  }

  .personal-calendar :deep(.fc-daygrid-day-frame) {
    min-height: 2rem;
  }

  .personal-calendar :deep(> div) {
    min-width: 0;
  }

  .personal-calendar :deep(.fc-toolbar) {
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .personal-calendar :deep(.fc-toolbar .fc-toolbar-chunk:first-child .fc-button) {
    min-width: 2.75rem;
    min-height: 2.75rem;
    padding: 0.25rem 0.4rem;
    font-size: 0.8rem;
  }

  .personal-calendar :deep(.fc-toolbar-title) {
    font-size: 1.25rem;
  }

  .personal-calendar :deep(.fc-scrollgrid-sync-table) {
    border-spacing: 2px;
  }

  .personal-calendar :deep(.fc-day-cell-label) {
    flex-direction: column;
    align-items: center;
    gap: 0;
    padding: 2px;
  }

  .personal-calendar :deep(.fc-daygrid-event time) {
    min-width: 0;
    font-size: 0.55rem;
  }
}
</style>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useErrorModal } from '#imports'
import type { CreateShift, ScheduleTemplate } from '~~/types/shift'
import type { PersonalShiftPayload } from '~~/types/group'
import { formatDateStr } from '~~/shared/utils/formatDate'
import { isRussianFiveTwoHoliday } from '~~/shared/utils/russianHolidays'
import { hoursToUnpaidBreakMinutes, isUnpaidBreakValueProvided } from '~~/shared/utils/unpaidBreak'

type ShiftDateInfo = {
  dateStr: string
  date: Date
}

const props = defineProps<{
  modelValue: boolean
  info: ShiftDateInfo
  shareByDefault: boolean
  hasGroups: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'close'): void
  (e: 'submit', value: { shifts: PersonalShiftPayload[]; share: boolean }): void
}>()

const userSettingsStore = useUserSettingsStore()
const { settings: userSettings } = storeToRefs(userSettingsStore)
const errorModal = useErrorModal()

const isSubmitting = ref(false)
const advancedSettings = ref(false)
const templateEnabled = ref(false)
const share = ref(props.shareByDefault)
const form = reactive({
  date: props.info.dateStr,
  title: '',
  note: '',
  unpaidBreakHours: '' as number | string,
})
const createShift = ref<CreateShift>({
  date: props.info.dateStr,
  employeeId: null,
  positionId: null,
  allDay: true,
})
const template = ref<ScheduleTemplate>({
  workDays: 0,
  restDays: 0,
  endDate: props.info.dateStr,
  weekdays: [],
})

const formWidthClass = computed(() =>
  advancedSettings.value
    ? 'transition-all duration-350 sm:w-[725px]'
    : 'transition-all duration-350 sm:w-[450px]',
)

watch(
  () => form.date,
  (date) => {
    createShift.value.date = date
  },
)

function resetModal() {
  isSubmitting.value = false
  advancedSettings.value = false
  templateEnabled.value = false
  share.value = props.shareByDefault
  form.date = props.info.dateStr
  form.title = ''
  form.note = ''
  form.unpaidBreakHours = ''
  createShift.value = {
    date: props.info.dateStr,
    employeeId: null,
    positionId: null,
    allDay: true,
  }
  template.value = {
    workDays: 0,
    restDays: 0,
    endDate: props.info.dateStr,
    weekdays: [],
  }
}

function onUpdateModelValue(value: boolean) {
  emit('update:modelValue', value)
  if (!value) {
    resetModal()
    emit('close')
  }
}

function handleCancel() {
  resetModal()
  emit('update:modelValue', false)
  emit('close')
}

function isFiveTwoTemplate(value: ScheduleTemplate) {
  if (value.workDays === 5 && value.restDays === 2) return true

  return (
    value.weekdays?.length === 5 &&
    [1, 2, 3, 4, 5].every((weekday) => value.weekdays?.includes(weekday))
  )
}

function shouldSkipRussianHoliday(date: Date, value: ScheduleTemplate) {
  return (
    userSettings.value.excludeRussianFiveTwoHolidays &&
    isFiveTwoTemplate(value) &&
    isRussianFiveTwoHoliday(date, true)
  )
}

function generateShifts(value: CreateShift, schedule: ScheduleTemplate) {
  const generated: CreateShift[] = []
  let daysPassed = 0
  const date = new Date(`${value.date}T00:00:00Z`)
  const endDate = new Date(`${schedule.endDate}T00:00:00Z`)

  if (schedule.weekdays?.length) {
    while (date <= endDate) {
      const weekday = date.getUTCDay() === 0 ? 7 : date.getUTCDay()
      if (schedule.weekdays.includes(weekday) && !shouldSkipRussianHoliday(date, schedule)) {
        const dateStr = formatDateStr(date)
        if (!dateStr) throw createError({ statusCode: 400, statusMessage: 'error.invalidData' })
        generated.push({ ...value, date: dateStr })
      }
      date.setUTCDate(date.getUTCDate() + 1)
    }
    return generated
  }

  const cycleLength = schedule.workDays + schedule.restDays
  while (date <= endDate) {
    const cyclePosition = daysPassed % cycleLength
    if (cyclePosition < schedule.workDays && !shouldSkipRussianHoliday(date, schedule)) {
      const dateStr = formatDateStr(date)
      if (!dateStr) throw createError({ statusCode: 400, statusMessage: 'error.invalidData' })
      generated.push({ ...value, date: dateStr })
    }
    daysPassed++
    date.setUTCDate(date.getUTCDate() + 1)
  }

  return generated
}

function toPayload(value: CreateShift): PersonalShiftPayload {
  return {
    date: value.date,
    title: form.title.trim(),
    note: form.note.trim() || null,
    allDay: value.allDay,
    startTime: value.allDay ? null : (value.startTime ?? null),
    endTime: value.allDay ? null : (value.endTime ?? null),
    unpaidBreakMinutes: value.allDay ? null : hoursToUnpaidBreakMinutes(form.unpaidBreakHours),
  }
}

async function handleSubmit() {
  if (!form.date || !form.title.trim()) {
    errorModal.showError('error.form.fieldsEmpty')
    return
  }

  if (
    !createShift.value.allDay &&
    (createShift.value.startTime === undefined ||
      createShift.value.endTime === undefined ||
      createShift.value.startTime >= createShift.value.endTime)
  ) {
    errorModal.showError('error.form.invalidShiftTime')
    return
  }

  const unpaidBreakMinutes = hoursToUnpaidBreakMinutes(form.unpaidBreakHours)
  if (isUnpaidBreakValueProvided(form.unpaidBreakHours) && unpaidBreakMinutes === null) {
    errorModal.showError('error.shift.invalidUnpaidBreak')
    return
  }
  if (
    !createShift.value.allDay &&
    unpaidBreakMinutes !== null &&
    unpaidBreakMinutes > (createShift.value.endTime ?? 0) - (createShift.value.startTime ?? 0)
  ) {
    errorModal.showError('error.personalShift.invalidUnpaidBreak')
    return
  }

  let generated: CreateShift[]
  if (templateEnabled.value) {
    const hasWeekdays = Boolean(template.value.weekdays?.length)
    const hasCycle = template.value.workDays > 0

    if (!template.value.endDate || (!hasWeekdays && !hasCycle)) {
      errorModal.showError('error.form.fieldsEmpty')
      return
    }

    if (
      new Date(`${createShift.value.date}T00:00:00Z`) >
      new Date(`${template.value.endDate}T00:00:00Z`)
    ) {
      errorModal.showError('error.form.startOlderEnd')
      return
    }

    generated = generateShifts(createShift.value, template.value)
    if (!generated.length) {
      errorModal.showError('error.form.shiftsEmpty')
      return
    }
  } else {
    generated = [createShift.value]
  }

  isSubmitting.value = true
  try {
    emit('submit', { shifts: generated.map(toPayload), share: share.value })
  } catch (error: unknown) {
    isSubmitting.value = false
    errorModal.showError(error instanceof Error ? error.message : 'error.personalShift.create')
  }
}

function toggleAdvancedSettings() {
  advancedSettings.value = !advancedSettings.value
}

watch(
  () => props.modelValue,
  (isOpen) => {
    if (isOpen) {
      resetModal()
      form.date = props.info.dateStr
      createShift.value.date = props.info.dateStr
    }
  },
)

watch(
  () => props.info.dateStr,
  (date) => {
    if (!props.modelValue) return
    form.date = date
    createShift.value.date = date
    template.value.endDate = date
  },
)
</script>

<template>
  <Modal :model-value="modelValue" @update:model-value="onUpdateModelValue">
    <Form
      v-model="form"
      :class="formWidthClass"
      title="personalSchedule.add"
      :fields="[
        { key: 'date', type: 'date', placeholder: 'ui.shiftDate', required: true },
        {
          key: 'title',
          type: 'text',
          placeholder: 'personalSchedule.titlePlaceholder',
          required: true,
        },
      ]"
      submit-btn-name="personalSchedule.add"
      :is-loading="isSubmitting"
      @submit="handleSubmit"
      @close="handleCancel"
    >
      <template #before-actions>
        <label
          class="flex w-full cursor-pointer items-start gap-3 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] p-3 text-left text-sm leading-5 transition hover:border-[var(--text-blue)]"
          :class="!hasGroups ? 'cursor-not-allowed opacity-50' : ''"
        >
          <input
            v-model="share"
            type="checkbox"
            class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--primary)]"
            :disabled="!hasGroups"
          />
          <span>
            <span class="block font-medium">{{ $t('personalSchedule.shareShift') }}</span>
            <span class="mt-1 block text-xs text-[var(--text-muted)]">{{
              $t('personalSchedule.shareShiftDescription')
            }}</span>
          </span>
        </label>

        <label class="flex flex-col gap-2 text-sm font-medium text-[var(--text-soft)]">
          {{ $t('personalSchedule.note') }}
          <textarea
            v-model="form.note"
            rows="2"
            maxlength="500"
            class="rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 text-[var(--input-text)]"
          />
        </label>

        <label class="flex flex-col gap-2 text-sm font-medium text-[var(--text-soft)]">
          {{ $t('schedule.unpaidBreakHours') }}
          <input
            v-model="form.unpaidBreakHours"
            type="number"
            min="0"
            max="24"
            step="0.25"
            :disabled="createShift.allDay"
            :placeholder="$t('schedule.unpaidBreakHours')"
            class="min-h-11 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[var(--input-text)] disabled:cursor-not-allowed disabled:opacity-50"
          />
          <span class="text-xs font-normal text-[var(--text-muted)]">{{
            $t('schedule.unpaidBreakHelp')
          }}</span>
        </label>

        <div v-if="!isSubmitting" class="border-t border-[var(--border-main)] pt-3">
          <button
            type="button"
            class="flex min-h-11 w-full cursor-pointer items-center justify-between text-left font-medium"
            :aria-expanded="advancedSettings"
            @click="toggleAdvancedSettings"
          >
            <span>{{ $t('ui.advancedSettings') }}</span>
            <span aria-hidden="true" class="text-xl font-normal">{{
              advancedSettings ? '−' : '+'
            }}</span>
          </button>
          <Transition
            enter-active-class="overflow-hidden transition-all duration-200 ease-out"
            enter-from-class="max-h-0 opacity-0"
            enter-to-class="max-h-[900px] opacity-100"
            leave-active-class="overflow-hidden transition-all duration-200 ease-in"
            leave-from-class="max-h-[900px] opacity-100"
            leave-to-class="max-h-0 opacity-0"
          >
            <div v-if="advancedSettings" class="border-t border-[var(--border-main)] pt-3">
              <ShiftTemplate
                v-model:model-value="template"
                v-model:shift="createShift"
                v-model:template-enabled="templateEnabled"
                :date="info.date"
              />
            </div>
          </Transition>
        </div>
      </template>
    </Form>
  </Modal>
  <ErrorModalContent
    :error="errorModal.error.value"
    class="top-1/4 h-[200px] w-[300px]"
    @close="errorModal.close"
  />
</template>

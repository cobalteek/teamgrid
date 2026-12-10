<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useEmployeeStore } from '~/stores/employee'
import { usePositionStore } from '~/stores/position'
import { useShiftStore } from '~/stores/shift'
import type { ShiftWithRelations } from '~~/types/shift'
import { hoursToUnpaidBreakMinutes, unpaidBreakMinutesToHours } from '~~/shared/utils/unpaidBreak'

const props = defineProps<{
  modelValue: boolean
  shiftId: string
}>()

const emit = defineEmits<{
  (event: 'update:modelValue', value: boolean): void
  (event: 'close' | 'submit'): void
}>()

const { t } = useI18n()
const employeeStore = useEmployeeStore()
const positionStore = usePositionStore()
const shiftStore = useShiftStore()
const { employees } = storeToRefs(employeeStore)
const { positions } = storeToRefs(positionStore)
const errorModal = useErrorModal()
const isSubmitting = ref(false)

const form = reactive({
  date: '',
  employeeId: '',
  positionId: 0,
  allDay: true,
  startTime: '',
  endTime: '',
  unpaidBreakMode: 'inherit' as 'inherit' | 'custom',
  unpaidBreakHours: '' as number | string,
})

function minutesToTime(minutes: number | null) {
  if (minutes === null) return ''
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

function timeToMinutes(value: string) {
  const [hours = 0, minutes = 0] = value.split(':').map(Number)
  return Number.isInteger(hours) && Number.isInteger(minutes) ? hours * 60 + minutes : null
}

function dateKey(value: Date | string) {
  return new Date(value).toISOString().split('T')[0] ?? ''
}

function loadShift(shift: ShiftWithRelations) {
  form.date = dateKey(shift.date)
  form.employeeId = shift.employeeId ?? ''
  form.positionId = shift.positionId ?? 0
  form.allDay = shift.allDay
  form.startTime = minutesToTime(shift.startTime)
  form.endTime = minutesToTime(shift.endTime)
  form.unpaidBreakMode = shift.unpaidBreakMinutes === null ? 'inherit' : 'custom'
  form.unpaidBreakHours = unpaidBreakMinutesToHours(shift.unpaidBreakMinutes)
}

async function initialize() {
  isSubmitting.value = false
  const shift = shiftStore.shifts.find((item) => item.id === props.shiftId)
  if (shift) {
    loadShift(shift)
    return
  }

  try {
    loadShift(await shiftStore.getShiftById(props.shiftId))
  } catch {
    errorModal.showError('error.shift.notFound')
  }
}

function handleAllDayChange() {
  if (!form.allDay && (!form.startTime || !form.endTime)) {
    form.startTime = '09:00'
    form.endTime = '18:00'
  }
}

async function handleSubmit() {
  const startTime = form.allDay ? null : timeToMinutes(form.startTime)
  const endTime = form.allDay ? null : timeToMinutes(form.endTime)
  const unpaidBreakMinutes =
    form.unpaidBreakMode === 'custom' ? hoursToUnpaidBreakMinutes(form.unpaidBreakHours) : null

  if (
    !form.date ||
    (!form.allDay && (startTime === null || endTime === null || startTime >= endTime))
  ) {
    errorModal.showError('error.form.invalidShiftTime')
    return
  }

  if (form.unpaidBreakMode === 'custom' && unpaidBreakMinutes === null) {
    errorModal.showError('error.shift.invalidUnpaidBreak')
    return
  }

  isSubmitting.value = true
  try {
    await shiftStore.updateShift(props.shiftId, {
      date: form.date,
      employeeId: form.employeeId || null,
      positionId: form.positionId || null,
      allDay: form.allDay,
      startTime: startTime ?? undefined,
      endTime: endTime ?? undefined,
      unpaidBreakMinutes,
    })
    emit('submit')
    emit('close')
  } catch {
    errorModal.showError('error.shift.update')
  } finally {
    isSubmitting.value = false
  }
}

function close() {
  emit('update:modelValue', false)
  emit('close')
}

watch(
  () => props.modelValue,
  (isOpen) => {
    if (isOpen) void initialize()
  },
)
</script>

<template>
  <Modal :model-value="modelValue" class="sm:w-[480px]" @update:model-value="close">
    <div
      class="flex max-h-[calc(100dvh-1rem)] flex-col gap-4 overflow-y-auto p-4 pt-12 sm:p-6 sm:pt-8"
    >
      <h2 class="text-center text-xl font-bold">{{ $t('schedule.editShift') }}</h2>
      <form class="flex flex-col gap-4" @submit.prevent="handleSubmit">
        <label class="flex flex-col gap-1.5 text-sm font-medium">
          <span>{{ $t('ui.shiftDate') }}</span>
          <DateInput v-model="form.date" :placeholder="t('ui.shiftDate')" required />
        </label>

        <label class="flex flex-col gap-1.5 text-sm font-medium">
          <span>{{ $t('select.employee') }}</span>
          <select
            v-model="form.employeeId"
            class="min-h-11 cursor-pointer rounded-md border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[var(--input-text)]"
          >
            <option value="">{{ $t('select.employee') }}</option>
            <option v-for="employee in employees" :key="employee.id" :value="employee.id">
              {{ employee.surname }} {{ employee.name }} {{ employee.middlename }}
            </option>
          </select>
        </label>

        <label class="flex flex-col gap-1.5 text-sm font-medium">
          <span>{{ $t('select.position') }}</span>
          <select
            v-model.number="form.positionId"
            class="min-h-11 cursor-pointer rounded-md border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[var(--input-text)]"
          >
            <option :value="0">{{ $t('select.position') }}</option>
            <option v-for="position in positions" :key="position.id" :value="position.id">
              {{ position.fullName }}
            </option>
          </select>
        </label>

        <label class="flex items-center gap-3 text-sm font-medium">
          <input v-model="form.allDay" type="checkbox" @change="handleAllDayChange" />
          <span>{{ $t('schedule.allDay') }}</span>
        </label>

        <div v-if="!form.allDay" class="grid grid-cols-2 gap-3">
          <label class="flex min-w-0 flex-col gap-1.5 text-sm font-medium">
            <span>{{ $t('ui.timeFrom') }}</span>
            <TimeInput v-model="form.startTime" :placeholder="t('ui.timeFrom')" />
          </label>
          <label class="flex min-w-0 flex-col gap-1.5 text-sm font-medium">
            <span>{{ $t('ui.timeTo') }}</span>
            <TimeInput v-model="form.endTime" :placeholder="t('ui.timeTo')" />
          </label>
        </div>

        <div class="border-t border-[var(--border-main)] pt-4">
          <label class="flex flex-col gap-1.5 text-sm font-medium">
            <span>{{ $t('schedule.unpaidBreak') }}</span>
            <select
              v-model="form.unpaidBreakMode"
              class="min-h-11 cursor-pointer rounded-md border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[var(--input-text)]"
            >
              <option value="inherit">{{ $t('schedule.unpaidBreakInherit') }}</option>
              <option value="custom">{{ $t('schedule.unpaidBreakCustom') }}</option>
            </select>
          </label>
          <input
            v-if="form.unpaidBreakMode === 'custom'"
            v-model="form.unpaidBreakHours"
            type="number"
            min="0"
            max="24"
            step="0.25"
            :placeholder="$t('schedule.unpaidBreakHours')"
            class="mt-3 min-h-11 w-full rounded-md border border-[var(--input-border)] bg-[var(--input-bg)] p-2 pl-3 text-[var(--input-text)]"
          />
          <p class="mt-2 text-xs text-[var(--text-muted)]">{{ $t('schedule.unpaidBreakHelp') }}</p>
        </div>

        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            class="cursor-pointer rounded-md bg-[var(--btn-bg)] px-4 py-2 text-[var(--btn-text)]"
            :disabled="isSubmitting"
            @click="close"
          >
            {{ $t('btn.cancel') }}
          </button>
          <button
            type="submit"
            class="cursor-pointer rounded-md bg-[var(--btn-bg)] px-4 py-2 text-[var(--btn-text)]"
            :disabled="isSubmitting"
          >
            {{ $t('btn.save') }}
          </button>
        </div>
      </form>
    </div>
  </Modal>
  <ErrorModalContent :error="errorModal.error.value" @close="errorModal.close" />
</template>

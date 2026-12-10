<script setup lang="ts">
import { useErrorModal } from '#imports'
import type { GroupEventPayload } from '~~/types/group'

type GroupEventDateInfo = {
  dateStr: string
  date: Date
}

const props = defineProps<{
  modelValue: boolean
  info: GroupEventDateInfo
  isLoading: boolean
  error?: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'close'): void
  (e: 'submit', value: GroupEventPayload): void
}>()

const errorModal = useErrorModal()
const form = reactive({
  date: props.info.dateStr,
  title: '',
  note: '',
  allDay: true,
  startTime: '',
  endTime: '',
})

function resetForm() {
  form.date = props.info.dateStr
  form.title = ''
  form.note = ''
  form.allDay = true
  form.startTime = ''
  form.endTime = ''
}

function onUpdateModelValue(value: boolean) {
  emit('update:modelValue', value)
  if (!value) {
    resetForm()
    emit('close')
  }
}

function timeToMinutes(value: string) {
  if (!value) return null
  const [hours = 0, minutes = 0] = value.split(':').map(Number)
  return hours * 60 + minutes
}

const enableShiftTime = computed({
  get: () => !form.allDay,
  set: (enabled: boolean) => {
    form.allDay = !enabled
    if (enabled) {
      form.startTime ||= '09:00'
      form.endTime ||= '18:00'
    } else {
      form.startTime = ''
      form.endTime = ''
    }
  },
})

function handleCancel() {
  resetForm()
  emit('update:modelValue', false)
  emit('close')
}

function handleSubmit() {
  if (!form.date || !form.title.trim()) {
    errorModal.showError('error.form.fieldsEmpty')
    return
  }

  const startTime = form.allDay ? null : timeToMinutes(form.startTime)
  const endTime = form.allDay ? null : timeToMinutes(form.endTime)
  if (!form.allDay && (startTime === null || endTime === null || startTime >= endTime)) {
    errorModal.showError('error.form.invalidShiftTime')
    return
  }

  emit('submit', {
    date: form.date,
    title: form.title.trim(),
    note: form.note.trim() || null,
    allDay: form.allDay,
    startTime,
    endTime,
  })
}

watch(
  () => [props.modelValue, props.info.dateStr] as const,
  ([isOpen]) => {
    if (isOpen) resetForm()
  },
)
</script>

<template>
  <Modal :model-value="modelValue" @update:model-value="onUpdateModelValue">
    <Form
      v-model="form"
      class="transition-all duration-350 sm:w-[450px]"
      title="group.addEvent"
      :fields="[
        { key: 'date', type: 'date', placeholder: 'personalSchedule.date', required: true },
        { key: 'title', type: 'text', placeholder: 'group.eventTitlePlaceholder', required: true },
      ]"
      submit-btn-name="group.addEvent"
      :is-loading="isLoading"
      @submit="handleSubmit"
      @close="handleCancel"
    >
      <template #before-actions>
        <label class="flex min-h-10 cursor-pointer items-center gap-3 text-sm font-medium text-[var(--text-soft)]">
          <input v-model="enableShiftTime" type="checkbox" class="h-5 w-5 accent-[var(--primary)]" />
          {{ $t('group.eventTime') }}
        </label>

        <fieldset v-if="enableShiftTime" class="grid grid-cols-2 gap-3">
          <label class="flex flex-col gap-2 text-sm font-medium text-[var(--text-soft)]">
            {{ $t('ui.timeFrom') }}
            <TimeInput v-model="form.startTime" :placeholder="$t('ui.timeFrom')" />
          </label>
          <label class="flex flex-col gap-2 text-sm font-medium text-[var(--text-soft)]">
            {{ $t('ui.timeTo') }}
            <TimeInput v-model="form.endTime" :placeholder="$t('ui.timeTo')" />
          </label>
        </fieldset>

        <label class="flex flex-col gap-2 text-sm font-medium text-[var(--text-soft)]">
          {{ $t('group.eventNote') }}
          <textarea
            v-model="form.note"
            rows="2"
            maxlength="500"
            class="rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 text-[var(--input-text)]"
          />
        </label>

        <p v-if="error" class="text-sm text-[var(--btn-delete-text)]">{{ error }}</p>
      </template>
    </Form>
  </Modal>
  <ErrorModalContent :error="errorModal.error.value" class="top-1/4 h-[200px] w-[300px]" @close="errorModal.close" />
</template>

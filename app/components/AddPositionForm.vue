<script setup lang="ts">
import Modal from './Modal.vue'
import { usePositionStore } from '~/stores/position'
import type { Position } from '~~/types/position'
import type { SalaryFormType } from '~~/types/salary'
import { isValidPosition } from '~~/shared/utils/validation'
import { normalizeSalaryAmount } from '~~/types/salary'
import { hoursToUnpaidBreakMinutes } from '~~/shared/utils/unpaidBreak'

type PositionFormModel = Omit<Position, 'salaryType' | 'salaryAmount' | 'unpaidBreakMinutes'> & {
  salaryType: SalaryFormType
  salaryAmount: number | string | null
  unpaidBreakHours: number | string | null
}

defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', v: boolean): void
  (e: 'close' | 'submit'): void
}>()

function createEmptyPosition(): PositionFormModel {
  return {
    id: 0,
    name: '',
    fullName: '',
    organization: {
      id: 0,
      name: '',
    },
    color: '',
    salaryType: 'none',
    salaryAmount: '',
    unpaidBreakHours: '',
  }
}

function onUpdateModelValue(value: boolean) {
  emit('update:modelValue', value)

  if (!value) {
    emit('close')
  }
}
const positionStore = usePositionStore()
const position = ref<PositionFormModel>(createEmptyPosition())
const errorModal = useErrorModal()
const initApp = useInitializeApp()
const isSubmitting = ref(false)

const resetModal = () => {
  position.value = createEmptyPosition()
}

function getPositionPayload(): Position {
  const salaryType =
    position.value.salaryType === 'none' || position.value.salaryType === 'inherit'
      ? null
      : position.value.salaryType

  const { unpaidBreakHours, ...positionData } = position.value
  return {
    ...positionData,
    salaryType,
    salaryAmount: salaryType ? normalizeSalaryAmount(position.value.salaryAmount) : null,
    unpaidBreakMinutes: hoursToUnpaidBreakMinutes(unpaidBreakHours),
  }
}

async function handleSubmit() {
  if (
    !isValidPosition(position.value.name) ||
    (position.value.fullName.length > 0 && !isValidPosition(position.value.fullName))
  ) {
    errorModal.showError('error.invalidName')
    return
  }

  if (
    position.value.salaryType !== 'none' &&
    normalizeSalaryAmount(position.value.salaryAmount) === null
  ) {
    errorModal.showError('error.salary.invalid')
    return
  }

  if (position.value.fullName === '') {
    position.value.fullName = `${$t('ui.fullNamePosition')}_${position.value.name}`
  }

  isSubmitting.value = true

  try {
    await positionStore.createPosition(getPositionPayload())
  } catch (e) {
    isSubmitting.value = false
    console.log(e)
    return
  } finally {
    await initApp.init()
    isSubmitting.value = false
  }
  resetModal()
  emit('close')
}

function handleCancel() {
  resetModal()
  emit('close')
}
</script>

<template>
  <Modal :model-value="modelValue" @update:model-value="onUpdateModelValue">
    <Form
      v-if="position"
      v-model:model-value="position"
      :title="$t('form.addPosition')"
      :fields="[
        { key: 'name', type: 'text', placeholder: 'placeholder.positionName', required: true },
        { key: 'fullName', type: 'text', placeholder: 'placeholder.positionFullName' },
        {
          key: 'salaryAmount',
          type: 'number',
          placeholder: 'salary.amount',
          disabled: position.salaryType === 'none',
        },
        {
          key: 'unpaidBreakHours',
          type: 'number',
          placeholder: 'schedule.unpaidBreakHours',
          min: 0,
          max: 24,
          step: 0.25,
        },
      ]"
      :selects="[
        {
          key: 'salaryType',
          placeholder: 'salary.typeLabel',
          disabledOption: 'salary.typeLabel',
          selectOption: [
            { value: 'none', label: $t('salary.none') },
            { value: 'hourly', label: $t('salary.hourly') },
            { value: 'per_shift', label: $t('salary.perShift') },
            { value: 'monthly', label: $t('salary.monthly') },
          ],
        },
      ]"
      submit-btn-name="btn.save"
      :is-loading="isSubmitting"
      @submit="handleSubmit"
      @close="handleCancel"
    />
  </Modal>
  <ErrorModalContent
    :error="errorModal.error.value"
    class="top-1/4 h-[200px] w-[300px]"
    @close="errorModal.close"
  />
</template>

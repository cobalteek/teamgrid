<script setup lang="ts">
type ComboboxOption = {
  value: string | number
  label: string
  description?: string
}

const props = withDefaults(
  defineProps<{
    modelValue: string | number | null | undefined
    options: readonly ComboboxOption[]
    placeholder?: string
    noOptionsText?: string
    required?: boolean
    disabled?: boolean
    allowCustomValue?: boolean
  }>(),
  {
    placeholder: '',
    noOptionsText: '',
    required: false,
    disabled: false,
    allowCustomValue: false,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string | number | null]
}>()

const isOpen = ref(false)
const search = ref('')

const selectedOption = computed(() =>
  props.options.find((option) => String(option.value) === String(props.modelValue ?? '')),
)

const filteredOptions = computed(() => {
  const query = search.value.trim().toLocaleLowerCase()

  if (!query) return props.options

  return props.options.filter((option) =>
    `${option.label} ${option.description ?? ''}`.toLocaleLowerCase().includes(query),
  )
})

const inputValue = computed(() => {
  if (isOpen.value) return search.value
  if (selectedOption.value) return selectedOption.value.label
  return props.allowCustomValue ? String(props.modelValue ?? '') : ''
})

function openCombobox() {
  if (props.disabled) return

  search.value = selectedOption.value?.label ?? (props.allowCustomValue ? String(props.modelValue ?? '') : '')
  isOpen.value = true
}

function handleInput(event: Event) {
  const value = (event.target as HTMLInputElement).value
  search.value = value
  isOpen.value = true

  if (props.allowCustomValue) {
    emit('update:modelValue', value)
  } else if (props.modelValue !== null && props.modelValue !== undefined && props.modelValue !== '') {
    emit('update:modelValue', null)
  }
}

function selectOption(option: ComboboxOption) {
  search.value = option.label
  emit('update:modelValue', option.value)
  isOpen.value = false
}

function handleBlur() {
  setTimeout(() => {
    isOpen.value = false
  }, 120)
}

function handleEscape() {
  isOpen.value = false
  search.value = selectedOption.value?.label ?? (props.allowCustomValue ? String(props.modelValue ?? '') : '')
}

watch(
  () => props.modelValue,
  (value) => {
    if (!isOpen.value) {
      search.value = selectedOption.value?.label ?? (props.allowCustomValue ? String(value ?? '') : '')
    }
  },
)
</script>

<template>
  <div class="relative">
    <input
      :value="inputValue"
      type="text"
      role="combobox"
      autocomplete="off"
      :placeholder="placeholder"
      :required="required"
      :disabled="disabled"
      :aria-expanded="isOpen"
      aria-autocomplete="list"
      class="min-h-11 w-full rounded-md border border-[var(--input-border)] bg-[var(--input-bg)] p-2 pl-3 text-[var(--input-text)] disabled:cursor-not-allowed disabled:opacity-50"
      @focus="openCombobox"
      @click="openCombobox"
      @input="handleInput"
      @blur="handleBlur"
      @keydown.escape.prevent="handleEscape"
    />
    <div
      v-if="isOpen"
      class="absolute z-50 mt-1 max-h-60 w-full overflow-y-auto rounded-md border border-[var(--input-border)] bg-[var(--input-bg)] py-1 shadow-lg"
      role="listbox"
    >
      <button
        v-for="option in filteredOptions"
        :key="String(option.value)"
        type="button"
        class="flex w-full cursor-pointer flex-col items-start px-3 py-2 text-left text-sm text-[var(--input-text)] hover:bg-[var(--bg-hover-context)]"
        role="option"
        @mousedown.prevent="selectOption(option)"
      >
        <span>{{ option.label }}</span>
        <span v-if="option.description" class="text-xs text-[var(--text-muted)]">{{ option.description }}</span>
      </button>
      <p v-if="!filteredOptions.length" class="px-3 py-2 text-sm text-[var(--text-muted)]">
        {{ noOptionsText }}
      </p>
    </div>
  </div>
</template>

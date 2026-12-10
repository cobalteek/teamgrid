<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { isMonthKey } from '~~/types/bonus'
import {
  personalBonusStorageKey,
  readPersonalBonus,
  type SavedPersonalBonus,
} from '~/utils/personalBonus'

const open = defineModel<boolean>({ required: true })
const props = defineProps<{ initialMonth: string; saved: SavedPersonalBonus }>()
const emit = defineEmits<{ saved: [value: SavedPersonalBonus] }>()
const { t, locale } = useI18n()
const { settings } = storeToRefs(useUserSettingsStore())
const personalShiftStore = usePersonalShiftStore()
const auth = useAuthStore()

const month = ref(props.initialMonth)
const formula = ref(props.saved.formula)
const drafts = ref<Record<string, Record<string, number | string>>>({ ...props.saved.months })
const feedback = ref('')
const pay = usePersonalPay(month, () => personalShiftStore.shifts, settings)
const { salary } = pay

const monthDraft = computed(() => drafts.value[month.value])
const { variableNames, customNames, customValues, calculation, total } = usePersonalBonus(
  month,
  formula,
  monthDraft,
  pay,
)

function setVariable(name: string, input: HTMLInputElement) {
  drafts.value[month.value] = {
    ...monthDraft.value,
    [name]: input.value === '' ? '' : input.valueAsNumber,
  }
}

const money = computed(
  () =>
    new Intl.NumberFormat(locale.value, { style: 'currency', currency: settings.value.currency }),
)

function formatMoney(value: number | null) {
  return value === null ? '—' : money.value.format(value)
}

watch([month, formula, customValues], () => {
  feedback.value = ''
})

function save() {
  if (!isMonthKey(month.value) || !variableNames.value) return

  try {
    if (!auth.user) return
    const storageKey = personalBonusStorageKey(auth.user.id)
    const saved = readPersonalBonus(auth.user.id)
    saved.formula = formula.value.trim()
    const values = Object.fromEntries(
      Object.entries(saved.months[month.value] ?? {}).filter(
        ([name]) => !customNames.value.includes(name),
      ),
    )
    saved.months[month.value] = { ...values, ...customValues.value }
    localStorage.setItem(storageKey, JSON.stringify(saved))
    emit('saved', saved)
    feedback.value = t('settings.saved')
  } catch {
    feedback.value = t('bonus.saveError')
  }
}
</script>

<template>
  <Modal v-model="open" class="sm:w-[36rem]" role="dialog" aria-labelledby="personal-bonus-title">
    <div class="max-h-[calc(100dvh-2rem)] overflow-y-auto p-4 sm:p-6">
      <h2 id="personal-bonus-title" class="pr-12 text-xl font-bold text-[var(--text-main)]">
        {{ t('bonus.title') }}
      </h2>

      <form class="mt-4 space-y-4" @submit.prevent="save">
        <label class="flex flex-col gap-2 text-sm font-medium text-[var(--text-soft)]">
          {{ t('bonus.month') }}
          <input
            v-model="month"
            type="month"
            required
            class="min-h-11 w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[var(--input-text)]"
          />
        </label>

        <label class="flex flex-col gap-2 text-sm font-medium text-[var(--text-soft)]">
          {{ t('bonus.formula') }}
          <input
            v-model="formula"
            maxlength="500"
            spellcheck="false"
            class="min-h-11 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 font-mono text-[var(--input-text)]"
          />
          <span class="text-xs font-normal text-[var(--text-muted)]">
            {{ t('personalBonus.formulaHelp') }}
          </span>
        </label>

        <div v-if="customNames.length" class="grid gap-3 sm:grid-cols-2">
          <label
            v-for="name in customNames"
            :key="name"
            class="flex min-w-0 flex-col gap-2 text-sm font-medium break-all text-[var(--text-soft)]"
          >
            {{ name }}
            <input
              type="number"
              step="any"
              :value="monthDraft && Object.hasOwn(monthDraft, name) ? monthDraft[name] : ''"
              class="min-h-11 w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[var(--input-text)]"
              @input="setVariable(name, $event.target as HTMLInputElement)"
            />
          </label>
        </div>

        <p v-if="!variableNames" role="status" class="text-sm text-[var(--btn-delete-text)]">
          {{ t('error.bonus.invalidFormula') }}
        </p>
        <p
          v-else-if="calculation.invalid"
          role="status"
          class="text-sm text-[var(--btn-delete-text)]"
        >
          {{ t('personalBonus.invalidResult') }}
        </p>

        <dl class="grid gap-2 rounded-xl border border-[var(--border-main)] p-3 sm:grid-cols-3">
          <div>
            <dt class="text-sm text-[var(--text-muted)]">{{ t('personalBonus.basePay') }}</dt>
            <dd class="font-semibold text-[var(--text-main)]">{{ formatMoney(salary) }}</dd>
          </div>
          <div>
            <dt class="text-sm text-[var(--text-muted)]">{{ t('bonus.bonus') }}</dt>
            <dd class="font-semibold text-[var(--text-main)]">
              {{ formatMoney(calculation.bonus) }}
            </dd>
          </div>
          <div>
            <dt class="text-sm text-[var(--text-muted)]">{{ t('bonus.total') }}</dt>
            <dd class="font-bold text-[var(--text-main)]">{{ formatMoney(total) }}</dd>
          </div>
        </dl>

        <p v-if="salary === null" class="text-sm text-[var(--text-muted)]">
          {{ t('personalBonus.configurePay') }}
        </p>

        <div class="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            :disabled="!variableNames || !isMonthKey(month)"
            class="min-h-11 cursor-pointer rounded-lg bg-[var(--btn-bg)] px-4 font-semibold text-[var(--btn-text)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {{ t('btn.save') }}
          </button>
          <span role="status" class="text-sm text-[var(--text-soft)]">{{ feedback }}</span>
        </div>
        <p class="text-xs text-[var(--text-muted)]">{{ t('personalBonus.savedInBrowser') }}</p>
      </form>
    </div>
  </Modal>
</template>

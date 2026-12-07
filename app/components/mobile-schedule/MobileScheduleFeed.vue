<script setup lang="ts">
import MobileShiftCard from './MobileShiftCard.vue'
import type { MobileScheduleDay } from '~/composables/useMobileScheduleDates'
import type { ShiftWithRelations } from '~~/types/shift'

const props = defineProps<{
  loadedDayKeys: Set<string>
  days: MobileScheduleDay[]
  isManager: boolean
  shiftsByDay: Map<string, ShiftWithRelations[]>
  todayKey: string
}>()

const { locale } = useI18n()

defineEmits<{
  (e: 'add-shift', dayKey: string): void
  (e: 'delete-shift', shiftId: string): void
}>()

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function monthLabel(date: Date) {
  const label = new Intl.DateTimeFormat(locale.value === 'ru' ? 'ru-RU' : 'en-US', {
    month: 'long',
    year: 'numeric',
  })
    .format(date)
    .replace(' г.', '')

  return capitalize(label)
}

function shiftsForDay(dayKey: string) {
  return props.shiftsByDay.get(dayKey) ?? []
}
const expanded = reactive(new Set<string>())
const gaps = computed(() => {
  const ranges = new Map<number, number>()
  let start = 0
  function finish(end: number) {
    if (end - start > 10) ranges.set(start, end - 1)
  }
  for (const [index, day] of props.days.entries()) {
    const previous = props.days[index - 1]
    if (previous && (day.key.slice(0, 4) !== previous.key.slice(0, 4) ||
        day.date.getTime() - previous.date.getTime() !== 86400000)) {
      finish(index)
      start = index
    }
    if (!props.loadedDayKeys.has(day.key) || shiftsForDay(day.key).length ||
        day.key.slice(0, 4) > props.todayKey.slice(0, 4)) {
      finish(index)
      start = index + 1
    }
  }
  finish(props.days.length)
  return ranges
})

function rangeKey(first: MobileScheduleDay, last: MobileScheduleDay) {
  return first.key + '/' + last.key
}

const rows = computed(() => {
  const result: { day: MobileScheduleDay; index: number; last?: MobileScheduleDay }[] = []
  for (let index = 0; index < props.days.length; index++) {
    const day = props.days[index]!
    const end = gaps.value.get(index)
    if (end !== undefined) {
      const last = props.days[end]!
      result.push({ day, index, last })
      if (!expanded.has(rangeKey(day, last))) {
        index = end
        continue
      }
    }
    result.push({ day, index })
  }
  return result
})

function toggle(key: string) {
  if (expanded.has(key)) expanded.delete(key)
  else expanded.add(key)
}

function revealDay(key: string) {
  for (const [start, end] of gaps.value) {
    const first = props.days[start]!
    const last = props.days[end]!
    if (first.key <= key && key <= last.key) expanded.add(rangeKey(first, last))
  }
}
defineExpose({ revealDay })

const rangeFormat = computed(() => new Intl.DateTimeFormat(locale.value, {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
}))
</script>

<template>
  <div>
    <article
      v-for="{ day, index, last } in rows"
      :id="last && expanded.has(rangeKey(day, last)) ? undefined : `mobile-day-${day.key}`"
      :key="last ? rangeKey(day, last) : day.key"
      class="mobile-schedule__day scroll-mt-24"
    >
      <div
        v-if="(last || !gaps.has(index)) && (index === 0 || days[index - 1]?.key.slice(0, 7) !== day.key.slice(0, 7))"
        class="mt-8 border-t-2 border-[var(--primary-border)] pt-5 first:mt-2"
      >
        <h2 class="m-0 text-2xl font-bold text-[var(--text-main)]">{{ monthLabel(day.date) }}</h2>
      </div>
      <button
        v-if="last"
        type="button"
        class="flex min-h-11 w-full items-center justify-between gap-2 border-y border-[var(--border-main)] py-3 text-start"
        :aria-expanded="expanded.has(rangeKey(day, last))"
        @click="toggle(rangeKey(day, last))"
      >
        <span>{{ rangeFormat.formatRange(day.date, last.date) }} · {{ $t('ui.noShifts') }}</span>
        <span aria-hidden="true">{{ expanded.has(rangeKey(day, last)) ? '▴' : '▾' }}</span>
      </button>
      <template v-else>
        <div
          class="mt-3.5 flex items-center justify-between gap-3 border-y border-[var(--border-main)] py-3.5"
          :class="{ 'border-t-[var(--primary-border)]': day.key === todayKey }"
        >
          <div>
            <p
              class="m-0 mb-0.5 text-base font-bold capitalize"
              :class="{ 'text-[var(--primary-text)]': day.key === todayKey }"
            >
              {{ capitalize(day.weekday) }}, {{ day.number }} {{ day.month }}
            </p>
            <p class="m-0 text-xs text-[var(--text-muted)]">
              {{ shiftsForDay(day.key).length }} {{ $t('ui.shifts') }}
            </p>
          </div>
          <button
            v-if="isManager"
            type="button"
            class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[0.65rem] bg-[var(--primary)] text-2xl leading-none text-white transition duration-100 hover:bg-[var(--primary-hover)] active:scale-95"
            :aria-label="$t('btn.addShift')"
            :title="$t('btn.addShift')"
            @click="$emit('add-shift', day.key)"
          >
            <span aria-hidden="true">+</span>
          </button>
        </div>

        <div v-if="shiftsForDay(day.key).length" class="grid gap-2.5 pt-3.5">
          <MobileShiftCard
            v-for="shift in shiftsForDay(day.key)"
            :key="shift.id"
            :shift="shift"
            :is-manager="isManager"
            @delete="$emit('delete-shift', $event)"
          />
        </div>
        <p v-else class="m-0 pt-2.5 pb-1 text-sm text-[var(--text-muted)]">{{ $t('ui.noShifts') }}</p>
      </template>
    </article>
  </div>
</template>

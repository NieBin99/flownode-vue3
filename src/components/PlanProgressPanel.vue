<script setup>
import PlanProgress from './PlanProgress/PlanProgress.vue'

// 受控面板只上报选择。宿主拥有列表、当前计划和请求生命周期。
defineProps({
  plans: { type: Array, default: () => [] },
  planKey: String,
  progress: Object,
  loading: Boolean,
  error: String,
})
defineEmits(['update:planKey', 'retry'])
</script>

<template>
  <PlanProgress
    :progress="progress?.planKey === planKey ? progress : null"
    :loading="loading"
    :error="error"
    @retry="$emit('retry')"
  >
    <template #header>
      <slot name="header" />
      <select
        v-if="plans.length"
        :value="planKey"
        class="choose"
        aria-label="切换计划"
        @change="$emit('update:planKey', $event.target.value)"
      >
        <option v-for="item in plans" :key="item.planKey" :value="item.planKey">
          {{ item.label }}
        </option>
      </select>
    </template>
  </PlanProgress>
</template>

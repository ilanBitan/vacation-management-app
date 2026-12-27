<script setup lang="ts">
// One line of a description list: label on the left, value on the right.
defineProps<{ label: string; warning?: boolean; strong?: boolean }>();
</script>

<template>
  <div
    class="flex justify-between gap-4"
    :class="{
      'font-bold': strong,
      'rounded-lg bg-orange-100 px-2 py-1 text-orange-900': warning,
    }"
  >
    <dt><span v-if="warning">Warning: </span>{{ label }}</dt>
    <dd class="text-right">
      <slot />
    </dd>
  </div>
</template>

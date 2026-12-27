<script setup lang="ts">
import type { Notification } from "@/api/types";
import { Button } from "@/components/ui/button";
import { formatTime } from "@/lib/dates";

defineProps<{ items: Notification[] }>();
defineEmits<{ read: [id: string] }>();
</script>

<template>
  <p v-if="items.length === 0" class="text-muted-foreground text-sm">
    You have no notifications.
  </p>
  <ul v-else class="flex flex-col gap-2 text-sm">
    <li
      v-for="item in items"
      :key="item.id"
      class="flex items-start justify-between gap-3 rounded-lg border p-3"
    >
      <div class="min-w-0">
        <p :class="{ 'font-semibold': !item.readAt }">
          <span v-if="!item.readAt">New: </span>{{ item.message }}
        </p>
        <time :datetime="item.createdAt" class="text-muted-foreground text-xs">
          {{ formatTime(item.createdAt) }}
        </time>
      </div>
      <Button
        v-if="!item.readAt"
        variant="outline"
        size="sm"
        :aria-label="`Mark as read: ${item.message}`"
        @click="$emit('read', item.id)"
      >
        Mark as read
      </Button>
    </li>
  </ul>
</template>

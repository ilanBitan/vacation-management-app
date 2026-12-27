<script setup lang="ts">
import { Bell } from "@lucide/vue";
import { onUnmounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useNotificationsStore } from "@/stores/notifications";
import ErrorMessage from "./ErrorMessage.vue";
import NotificationList from "./NotificationList.vue";

const REFRESH_MS = 60_000;

const store = useNotificationsStore();
const route = useRoute();
const open = ref(false);

// On the first page and after every navigation, then once a minute.
watch(() => route.fullPath, store.load, { immediate: true });
const timer = setInterval(() => void store.load(), REFRESH_MS);

// The bell goes away on logout, so the next user starts with an empty list.
onUnmounted(() => {
  clearInterval(timer);
  store.reset();
});
</script>

<template>
  <Button
    variant="outline"
    :aria-label="`Notifications, ${store.unreadCount} unread`"
    @click="open = true"
  >
    <Bell class="size-4" aria-hidden="true" />
    <span v-if="store.unreadCount" class="font-semibold">
      {{ store.unreadCount }}
    </span>
  </Button>

  <Dialog v-if="open" :open="true" @update:open="open = false">
    <DialogContent class="max-h-[90dvh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>Notifications</DialogTitle>
        <DialogDescription>
          {{ store.unreadCount }} unread. The newest come first.
        </DialogDescription>
      </DialogHeader>
      <ErrorMessage :message="store.error" />
      <Button
        v-if="store.unreadCount"
        variant="outline"
        class="self-start"
        @click="store.markAllRead"
      >
        Mark all as read
      </Button>
      <NotificationList :items="store.items" @read="store.markRead" />
    </DialogContent>
  </Dialog>
</template>

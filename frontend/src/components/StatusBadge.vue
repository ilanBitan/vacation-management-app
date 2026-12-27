<script setup lang="ts">
import type { Status } from "@/api/types";
import { Badge } from "@/components/ui/badge";

defineProps<{ status: Status }>();

// The text is always shown, so color is never the only signal.
const styles: Record<Status, { label: string; class: string }> = {
  PENDING: { label: "Pending", class: "bg-orange-100 text-orange-900" },
  APPROVED: { label: "Approved", class: "bg-green-100 text-green-900" },
  REJECTED: { label: "Rejected", class: "bg-red-100 text-red-900" },
  CANCELLED: { label: "Cancelled", class: "bg-gray-100 text-gray-700" },
};
</script>

<template>
  <Badge :class="styles[status].class">{{ styles[status].label }}</Badge>
</template>

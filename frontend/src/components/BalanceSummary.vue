<script setup lang="ts">
import type { Balance } from "@/api/types";

defineProps<{ balances: Balance[] }>();
</script>

<template>
  <section aria-labelledby="balance-title" class="flex flex-col gap-2">
    <h2 id="balance-title" class="text-lg font-medium">
      Vacation balance (working days)
    </h2>
    <table class="w-full max-w-xl text-left text-sm">
      <thead>
        <tr class="border-b">
          <th scope="col" class="py-1">Year</th>
          <th scope="col" class="py-1">Allowance</th>
          <th scope="col" class="py-1">Used</th>
          <th scope="col" class="py-1">Pending</th>
          <th scope="col" class="py-1">Remaining</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="balance in balances" :key="balance.year" class="border-b">
          <th scope="row" class="py-1 font-medium">{{ balance.year }}</th>
          <td class="py-1">{{ balance.allowance }}</td>
          <td class="py-1">{{ balance.used }}</td>
          <td class="py-1">{{ balance.pending }}</td>
          <td class="py-1 font-medium">{{ balance.remaining }}</td>
        </tr>
      </tbody>
    </table>
    <p class="text-muted-foreground text-sm">
      Weekends are not counted. Used includes approved future vacations.
    </p>
  </section>
</template>

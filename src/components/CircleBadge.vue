<template><view v-if="badge?.tier" class="circle-badges"><view class="circle-badge" :class="badge.tier"><image :src="`/static/icons/membership/${badge.tier}.svg`" mode="aspectFit"/><text>{{ badge.name }}</text></view><text v-if="badge.founder" class="circle-founder">创始会员</text></view></template>
<script setup>
defineProps({badge:{type:Object,default:null}})
</script>
<style scoped>
.circle-badges{display:flex;align-items:center;flex-wrap:wrap;gap:8px}.circle-badge{display:inline-flex;align-items:center;gap:5px;padding:5px 9px;border-radius:8px;font-size:12px;font-weight:600;border:1px solid var(--accent-light);background:var(--paper-warm);color:var(--brand)}.circle-badge image{width:19px;height:19px}.circle-badge.diamond{background:var(--page-bg);border-color:var(--accent-light);color:var(--danger)}.circle-badge.black{background:var(--brand-deep);border-color:var(--accent);color:var(--accent-soft)}.circle-founder{font-size:11px;letter-spacing:.08em;color:var(--danger);border:1px solid var(--accent-light);padding:5px 8px;border-radius:8px;background:var(--page-bg)}
</style>

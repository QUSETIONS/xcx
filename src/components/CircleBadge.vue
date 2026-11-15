<template><view v-if="badge?.tier" class="circle-badges"><view class="circle-badge" :class="badge.tier"><image :src="`/static/icons/membership/${badge.tier}.svg`" mode="aspectFit"/><text>{{ badge.name }}</text></view><text v-if="badge.founder" class="circle-founder">创始会员</text></view></template>
<script setup>
defineProps({badge:{type:Object,default:null}})
</script>
<style scoped>
.circle-badges{display:flex;align-items:center;flex-wrap:wrap;gap:8px}.circle-badge{display:inline-flex;align-items:center;gap:5px;padding:5px 9px;border-radius:8px;font-size:12px;font-weight:600;border:1px solid #D5BD8A;background:#F6F2EA;color:#5A2530}.circle-badge image{width:19px;height:19px}.circle-badge.diamond{background:#F7F4EE;border-color:#D5BD8A;color:#9E3B3B}.circle-badge.black{background:#3E1922;border-color:#A88A58;color:#E9DEC9}.circle-founder{font-size:11px;letter-spacing:.08em;color:#9E3B3B;border:1px solid #D5BD8A;padding:5px 8px;border-radius:8px;background:#F7F4EE}
</style>

<template><CircleCenter v-if="ready" ref="center" :initial-tab="initialTab"/></template>
<script setup>
import { ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import CircleCenter from '@/components/CircleCenter.vue'
const initialTab = ref('apply'), ready = ref(false), center = ref(null)
onLoad(query => { initialTab.value = ['apply', 'member', 'services'].includes(query?.tab) ? query.tab : 'apply'; ready.value = true })
onShow(() => { center.value?.refresh() })
</script>

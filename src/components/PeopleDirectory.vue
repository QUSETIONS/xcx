<template>
  <scroll-view class="directory" scroll-y @scrolltolower="more">
    <view class="directory-search"><input v-model="keyword" placeholder="搜索企业、联系人或职位" confirm-type="search" @confirm="search" /><button @tap="search">搜索</button></view>
    <view class="directory-filters">
      <picker :range="industries" range-key="name" :value="industryIndex" @change="setIndustry"><view>{{ industries[industryIndex].name }}<text class="mm-caret"></text></view></picker>
      <picker :range="cities" :value="cityIndex" @change="setCity"><view>{{ cities[cityIndex] }}<text class="mm-caret"></text></view></picker>
      <picker :range="identities" range-key="name" :value="identityIndex" @change="setIdentity"><view>{{ identities[identityIndex].name }}<text class="mm-caret"></text></view></picker>
    </view>
    <view class="directory-summary"><text>按行业、城市和身份查找企业与联系人，不等同于已发布需求。</text><text class="clear-filters" @tap="clear">清除筛选</text></view>
    <view v-if="!loggedIn" class="directory-state"><text>登录后查看企业与联系人</text><button @tap="login">去登录</button></view>
    <template v-else>
      <text v-if="list.some(isShowcaseProfile)" class="sample-notice">示例资料，非真实用户。标注“示例资料”的档案不提供实际业务或回复。</text>
      <text class="result-total" v-if="!loading && !error">找到 {{ total }} 位联系人</text>
      <view v-if="loading && !list.length" class="directory-state">正在读取名单…</view>
      <view v-for="person in list" :key="person.id" class="directory-card" @tap="openProfile(person.id)">
        <view class="person-heading"><text>{{ person.nickname }}</text><text v-if="isShowcaseProfile(person)" class="sample-tag">示例资料</text></view>
        <text class="person-company">{{ person.company || '机构待补充' }}</text>
        <text class="person-meta">{{ person.city || '城市待补充' }} · {{ person.identity_label || '身份待补充' }}</text>
        <text class="person-meta">{{ person.title || '职位待补充' }}</text>
        <text class="profile-link">查看档案</text>
      </view>
      <view v-if="error" class="directory-state"><text>名单加载失败，请重试</text><button @tap="search">重试</button></view>
      <view v-else-if="!loading && !list.length" class="directory-state">没有匹配的联系人，可更换行业或清除筛选。</view>
      <button v-if="list.length && !noMore && !error" class="load-more" :disabled="loading" @tap="more">{{ loading ? '加载中…' : '加载更多' }}</button>
    </template>
  </scroll-view>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { bridge } from '@/api/bridge'
import { DEMAND_CATEGORIES, REGIONS } from '@/config/constants'
import { useList } from '@/hooks/useList'
import { hasStoredAccessToken } from '@/utils/session'
import { displayProfile, isShowcaseProfile } from '@/utils/showcase-profile'
const industries = [{ id: '', name: '全部行业' }, ...DEMAND_CATEGORIES.slice(10), ...DEMAND_CATEGORIES.slice(0, 10)]
const cities = ['全部城市', ...REGIONS.filter(city => city !== '全国')]
const identities = [{ id: '', name: '全部身份' }, { id: 'demand_owner', name: '甲方' }, { id: 'service_provider', name: '乙方' }]
const keyword = ref('')
const industryIndex = ref(0)
const cityIndex = ref(0)
const identityIndex = ref(0)
const loggedIn = ref(hasStoredAccessToken())
const { list, total, loading, error, noMore, load, loadMore, reset } = useList(async params => {
  const result = await bridge.network.people({ ...params, keyword: keyword.value.trim(), category_id: industries[industryIndex.value].id, city: cityIndex.value ? cities[cityIndex.value] : '', identity: identities[identityIndex.value].id })
  return { ...result, list: (result?.list || []).map(displayProfile) }
}, 24)
function search() { loggedIn.value = hasStoredAccessToken(); reset(); if (loggedIn.value) void load(true) }
function more() { if (loggedIn.value && !error.value) void loadMore() }
function setIndustry(e) { industryIndex.value = Number(e.detail.value); search() }
function setCity(e) { cityIndex.value = Number(e.detail.value); search() }
function setIdentity(e) { identityIndex.value = Number(e.detail.value); search() }
function clear() { keyword.value = ''; industryIndex.value = 0; cityIndex.value = 0; identityIndex.value = 0; search() }
function openProfile(id) { uni.navigateTo({ url: `/pages/profile/index?id=${encodeURIComponent(id)}` }) }
function login() { uni.navigateTo({ url: '/pages/user/login' }) }
onMounted(search)
</script>

<style scoped>
.directory { flex: 1; min-height: 0; height: 0; box-sizing: border-box; padding-bottom: calc(90px + env(safe-area-inset-bottom)); }
.directory-search { display: flex; gap: 10px; margin: 16px 0; }.directory-search input { min-width: 0; flex: 1; height: 44px; padding: 0 12px; background: var(--surface); border: 1px solid var(--surface-muted); border-radius: 3px; }
button { margin: 0; font-size: 14px; line-height: 24px; padding: 10px 16px; background: var(--brand); color: var(--surface); border-radius: 3px; }button::after { border: 0; }
.directory-filters { display: flex; flex-wrap: wrap; gap: 8px; }.directory-filters picker { flex: 1; min-width: 95px; padding: 12px 8px; background: var(--surface-muted); color: var(--brand); font-size: 14px; border-radius: 3px; }
.directory-summary { display: flex; gap: 12px; margin: 14px 0; font-size: 13px; line-height: 1.6; color: var(--ink-soft); }.clear-filters { white-space: nowrap; color: var(--brand); }
.sample-notice { display: block; padding: 12px; background: var(--surface-muted); color: var(--warning); font-size: 13px; line-height: 1.6; }.result-total { display: block; margin: 14px 0; color: var(--ink-soft); font-size: 13px; }
.directory-card { padding: 20px; margin-bottom: 12px; border: 1px solid var(--surface-muted); background: var(--surface); border-radius: 4px; }.person-heading { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; font-size: 18px; font-weight: 600; }.sample-tag { color: var(--warning); background: var(--surface-muted); font-size: 12px; padding: 3px 7px; border-radius: 4px; }.person-company,.person-meta,.profile-link { display: block; margin-top: 10px; font-size: 14px; line-height: 1.6; overflow-wrap: anywhere; }.person-meta { color: var(--ink-soft); }.profile-link { color: var(--brand); }.directory-state { display: flex; flex-direction: column; align-items: center; gap: 16px; padding: 36px 12px; color: var(--ink-soft); }.load-more { margin: 16px auto; }
</style>

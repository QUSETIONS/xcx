<template>
  <view class="services-page">
    <view class="service-hero">
      <text class="brand">媒合智联 · MediaMatch</text>
      <view class="party-tabs"><button :class="{ selected: party === 'a' }" @tap="party = 'a'">甲方 · 企业定制</button><button :class="{ selected: party === 'b' }" @tap="party = 'b'">乙方 · 个人分身</button></view>
      <text class="eyebrow">{{ copy.label }}</text>
      <text class="hero-title">{{ copy.title }}</text>
      <text class="hero-description">{{ copy.intro }}</text>
      <button class="primary" @tap="openContact">{{ copy.cta }} →</button>
      <text class="hero-note">甲乙方均可申请 OPC 服务分身</text>
    </view>
    <view class="service-section"><text class="section-title">{{ copy.painTitle }}</text>
      <view v-for="(item, index) in copy.pains" :key="item[0]" class="story-card"><text class="card-number">0{{ index + 1 }}</text><view><text class="card-title">{{ item[0] }}</text><text class="card-description">{{ item[1] }}</text></view></view>
    </view>
    <view class="service-section"><text class="section-title">从你的实际工作出发。</text>
      <view v-for="item in copy.offerings" :key="item[0]" class="offer-card"><text class="card-title">{{ item[0] }}</text><text class="card-description">{{ item[1] }}</text></view>
      <text class="section-note">先了解需求，再确认配置与交付范围。企业定制单独沟通报价；AI 辅助整理信息，不代替本人作出投资或合作决定。</text>
    </view>
    <view class="service-section"><text class="section-title">选一个适合你的开始。</text><text class="section-note">OPC 服务包与身份会员独立。具体服务周期、工具额度与交付内容，在咨询时确认。</text>
      <view class="package-grid"><view v-for="plan in AI_SERVICE_OFFERS" :key="plan.id" class="package-card"><text class="card-title">{{ plan.name }}</text><text class="price">¥{{ plan.price }}</text><text v-for="benefit in plan.benefits" :key="benefit" class="package-benefit">{{ benefit }}</text><button class="secondary" @tap="openContact">{{ plan.price ? '咨询服务包' : '了解体验' }}</button></view></view>
    </view>
    <view id="service-contact" class="contact-section"><text class="section-title">先聊聊你想让分身做什么。</text><text class="card-description">扫码加入媒合智联服务交流群，咨询企业定制或个人 OPC 服务分身。</text><view class="qr-placeholder"><text>群二维码待补充</text><text class="section-note">开放后可在这里扫码加群</text></view></view>
    <view class="service-dock"><view><text class="dock-title">{{ copy.cta }}</text><text class="dock-description">{{ copy.footer }}</text></view><button class="primary" @tap="openContact">加群咨询 →</button></view>
    <view v-if="contactOpen" class="contact-overlay" @tap="contactOpen = false"><view class="contact-dialog" role="dialog" aria-label="加群咨询" @tap.stop><text class="section-title">扫码加群 · 咨询服务</text><view class="qr-placeholder"><text>群二维码待补充</text></view><text class="card-description">二维码正在准备中，暂不能扫码。也可通过平台在线客服咨询。</text><button class="primary" @tap="goSupport">联系在线客服</button><button class="secondary" @tap="contactOpen = false">返回介绍</button></view></view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useUserStore } from '@/stores/user'
import { AI_SERVICE_OFFERS, SERVICE_COPY, serviceParty } from '@/data/service-offers'
const userStore = useUserStore()
const party = ref(serviceParty(userStore.userInfo?.workflow_role))
const contactOpen = ref(false)
const copy = computed(() => SERVICE_COPY[party.value])
onLoad((query = {}) => { if (query.party === 'a' || query.party === 'b') party.value = query.party })
function openContact() { contactOpen.value = true }
function goSupport() { uni.navigateTo({ url: '/pages/chat/index' }) }
</script>

<style scoped>
.services-page { background: #f6f2ea; color: #17232d; padding-bottom: calc(112px + env(safe-area-inset-bottom)); }
.service-hero { padding: 36px 28px 40px; background: #42212a; color: #fcfaf5; }
.brand,.eyebrow,.hero-title,.hero-description,.hero-note,.section-title,.card-title,.card-description,.section-note,.price,.package-benefit,.dock-title,.dock-description { display: block; }
.brand { font-size: 13px; letter-spacing: 2px; color: #e5cda7; }.party-tabs { display: flex; gap: 8px; margin: 24px 0 36px; }.party-tabs button { flex: 1; margin: 0; border-radius: 8px; border: 1px solid #86646a; background: transparent; color: #f5e9dd; padding: 8px; font-size: 14px; line-height: 1.7; }.party-tabs .selected { background: #fcfaf5; color: #522632; border-color: #fcfaf5; }
.eyebrow { color: #e5cda7; font-size: 14px; }.hero-title { white-space: pre-line; margin: 20px 0; font-size: clamp(28px, 4vw, 42px); font-weight: 700; line-height: 1.45; }.hero-description { font-size: 16px; line-height: 1.9; color: #eee2dc; margin-bottom: 28px; }.hero-note { margin-top: 14px; font-size: 13px; color: #e5cda7; }
.primary,.secondary { margin: 0; padding: 12px 18px; font-size: 15px; line-height: 1.5; border-radius: 8px; }.primary { background: #5a2530; color: #fcfaf5; }.service-hero .primary { background: #fcfaf5; color: #522632; font-weight: 700; }.secondary { background: #eee7dc; color: #522632; }button::after { border: 0; }
.service-section,.contact-section { padding: 32px 28px 0; }.section-title { font-size: 23px; line-height: 1.5; font-weight: 650; margin-bottom: 20px; }.story-card { display: flex; gap: 18px; }.story-card,.offer-card { padding: 24px; background: #fcfaf5; border: 1px solid #e3dcd1; border-radius: 12px; margin-bottom: 14px; }.card-number { font-size: 16px; color: #91703f; }.card-title { font-size: 19px; font-weight: 600; margin-bottom: 9px; }.card-description { font-size: 15px; line-height: 1.8; color: #646260; }.section-note { font-size: 13px; line-height: 1.8; color: #696762; }
.package-grid { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 12px; margin-top: 18px; }.package-card { min-width: 0; display: flex; flex-direction: column; padding: 18px; background: #fcfaf5; border: 1px solid #e3dcd1; border-radius: 12px; }.price { font-size: 30px; color: #5a2530; margin: 12px 0; }.package-benefit { font-size: 14px; line-height: 1.7; margin-bottom: 10px; }.package-card .secondary { margin-top: auto; }
.contact-section { text-align: center; }.qr-placeholder { display: flex; min-height: 160px; flex-direction: column; justify-content: center; align-items: center; gap: 12px; margin: 20px auto; padding: 20px; max-width: 250px; border: 2px dashed #b59a75; border-radius: 12px; color: #5a2530; background: #fcfaf5; }
.service-dock { position: fixed; z-index: 30; bottom: 0; left: 0; right: 0; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 16px 24px calc(16px + env(safe-area-inset-bottom)); background: #fcfaf5; border-top: 1px solid #e3dcd1; box-sizing: border-box; }.dock-title { font-size: 16px; font-weight: 600; }.dock-description { font-size: 12px; line-height: 1.5; color: #696762; margin-top: 5px; }.service-dock .primary { flex-shrink: 0; }
.contact-overlay { position: fixed; inset: 0; z-index: 1000; background: rgba(23,35,45,.5); display: flex; align-items: center; justify-content: center; padding: 20px; box-sizing: border-box; }.contact-dialog { max-width: 430px; width: 100%; max-height: 85vh; overflow-y: auto; padding: 24px; background: #fcfaf5; border-radius: 16px; box-sizing: border-box; }.contact-dialog button { margin-top: 16px; }
@media(min-width:561px) { .service-dock { left: calc((100vw - var(--h5-shell-width,720px)) / 2); right: auto; width: var(--h5-shell-width,720px); } }
@media(max-width:600px) { .package-grid { grid-template-columns: 1fr; }.service-hero { padding: 26px 20px; }.service-section,.contact-section { padding: 28px 20px 0; }.story-card,.offer-card { padding: 20px; }.service-dock { padding-left: 16px; padding-right: 16px; gap: 10px; }.dock-description { max-width: 180px; }.service-dock .primary { padding: 12px; font-size: 14px; } }
</style>

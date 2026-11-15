<template>
  <view class="invitation">
    <view class="letter">
      <text class="eyebrow">PARTNER INVITATION</text>
      <view class="seal"><text>东</text></view>
      <text class="brand">东石传媒</text>
      <text class="headline">让好的内容，遇见同行的人。</text>
      <text class="intro">诚邀传媒同行与品牌合作伙伴，带着真实项目、资源与需求，与我们建立长期合作。</text>
      <view class="directions"><text v-for="item in directions" :key="item">{{ item }}</text></view>
      <view class="divider" />
      <text class="section-title">我们期待这样的伙伴</text>
      <text class="body">影视与短剧团队、音乐与演出机构、内容制作与执行公司，以及有传播需求的品牌方、文旅机构。</text>
      <text class="section-title">从一个明确的需求开始</text>
      <view v-for="(step, index) in steps" :key="step.title" class="step">
        <text class="number">0{{ index + 1 }}</text><view><text class="step-title">{{ step.title }}</text><text class="body">{{ step.text }}</text></view>
      </view>
      <text class="note">本页为全产业协作平台内的传媒合作邀请。浏览邀请无需登录；发布、认证与资料查看沿用平台现有规则。邀请不等于认证或会员授权。</text>
      <button class="secondary" @tap="copyWebInvitation">复制东石传媒网页版邀请链接</button>
      <text v-if="copyError" class="feedback" role="status">{{ copyError }}</text>
    </view>
    <view class="actions">
      <!-- #ifdef MP-WEIXIN -->
      <button class="primary" open-type="share">转发合作邀请</button>
      <!-- #endif -->
      <!-- #ifndef MP-WEIXIN -->
      <button class="primary" @tap="copyWebInvitation">复制邀请链接</button>
      <!-- #endif -->
      <button class="secondary" @tap="browsePlatform">浏览平台需求</button>
      <text class="footer">东石传媒 · 传媒项目与资源合作</text>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onShareAppMessage } from '@dcloudio/uni-app'
import { mediaInvitationShare, MEDIA_INVITATION_WEB_URL } from './share'
const copyError = ref('')
const directions = ['影视短剧', '音乐演出', '内容制作', '品牌合作', '文旅传播', '渠道发行']
const steps = [
  { title: '说清楚你想合作的事', text: '项目介绍、活动信息或资源需求，先用一段话说明。' },
  { title: '完善必要的主体资料', text: '继续使用原有账号；按平台要求补充信息与认证。' },
  { title: '按真实需求开展对接', text: '合作与审核分别确认，不承诺成交或投资回报。' }
]
onShareAppMessage(() => mediaInvitationShare())
function copyWebInvitation() {
  copyError.value = ''
  uni.setClipboardData({ data: MEDIA_INVITATION_WEB_URL,
    success: () => uni.showToast({ title: '网页邀请链接已复制', icon: 'none' }),
    fail: () => { copyError.value = '复制未完成，请重试。' }
  })
}
function browsePlatform() { uni.switchTab({ url: '/pages/demand/list' }) }
</script>

<style scoped>
.invitation{min-height:100vh;background:linear-gradient(145deg,#fffaf7,#f9edf4 48%,#f0e8f7);padding:32rpx 28rpx 44rpx;color:#4e3046}
.letter{padding:52rpx 36rpx 36rpx;border:1px solid #d8bdac;border-radius:32rpx;background:rgba(255,255,255,.72)}
.eyebrow,.brand,.headline,.intro,.section-title,.body,.step-title,.note,.footer,.feedback{display:block}
.eyebrow{text-align:center;font-size:22rpx;letter-spacing:5rpx;color:#86594e}
.seal{display:flex;align-items:center;justify-content:center;margin:36rpx auto 20rpx;width:136rpx;height:136rpx;border:1px solid #cba8c4;border-radius:36rpx;background:#fff9fc;color:#974d7d;font-size:90rpx;font-weight:700}
.brand{text-align:center;font-size:60rpx;font-weight:700;letter-spacing:6rpx}.headline{margin:20rpx 0;font-size:36rpx;font-weight:650;line-height:1.55;text-align:center}
.intro,.body{font-size:30rpx;line-height:1.8;color:#604c5b;overflow-wrap:anywhere}.intro{margin-top:24rpx}
.directions{display:flex;flex-wrap:wrap;gap:14rpx;margin:30rpx 0}.directions text{font-size:26rpx;background:#f5e6f2;border:1px solid #dcc1d7;border-radius:30rpx;padding:8rpx 20rpx;color:#704166}
.divider{height:1px;background:#e4ccd9;margin:34rpx 0}.section-title{font-size:34rpx;font-weight:700;margin:28rpx 0 14rpx}
.step{display:flex;gap:20rpx;margin-top:24rpx}.step>view{flex:1;min-width:0}.number{font-size:28rpx;color:#8b6046;padding-top:4rpx}.step-title{font-size:30rpx;font-weight:700;margin-bottom:6rpx}
.note{font-size:26rpx;line-height:1.75;color:#725d6c;background:#faf2f6;padding:22rpx;border-radius:16rpx;margin:32rpx 0 24rpx}
.actions{padding:28rpx 0 calc(20rpx + env(safe-area-inset-bottom))}.primary,.secondary{min-height:92rpx;display:flex;align-items:center;justify-content:center;white-space:normal;line-height:1.5;font-size:30rpx;border-radius:20rpx;padding:20rpx 24rpx;margin:16rpx 0}.primary{background:linear-gradient(110deg,#ac3e73,#80539a);color:#fff;font-weight:700}.secondary{background:#fffafd;color:#734361;border:1px solid #d4b7ca}.primary::after,.secondary::after{border:0}.footer{text-align:center;font-size:24rpx;color:#765c6c;margin-top:26rpx}.feedback{font-size:28rpx;color:#8e2448}
</style>

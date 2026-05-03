<template>
  <view class="page">
    <view class="page-orb orb-left"></view>
    <view class="page-orb orb-right"></view>
    <view class="header-card">
      <text class="header-kicker">SEARCH</text>
      <text class="header-title">找回某个时间片段</text>
      <text class="header-desc">按标题、地点或备注搜索，快速回到那一次记录。</text>

      <view class="search-bar">
        <text class="search-icon">⌕</text>
        <input
          class="search-input"
          v-model="keyword"
          placeholder="搜索标题、地点、备注"
          focus
          @input="onInput"
          @confirm="doSearch"
        />
        <text v-if="keyword" class="clear-btn" @tap="clear">×</text>
      </view>
    </view>

    <view class="results-head">
      <view>
        <text class="results-title">{{ keyword ? '搜索结果' : '开始输入关键词' }}</text>
        <text class="results-subtitle">{{ keyword ? `共找到 ${results.length} 条记录` : '支持模糊搜索最近的记录内容' }}</text>
      </view>
      <text class="results-badge">{{ results.length }}</text>
    </view>

    <view class="list">
      <view v-if="loading" class="state-card">
        <text class="state-mark">⋯</text>
        <text class="state-title">正在搜索</text>
        <text class="state-desc">请稍等，结果马上就到。</text>
      </view>

      <view v-else-if="keyword && results.length === 0" class="state-card">
        <text class="state-mark">⌕</text>
        <text class="state-title">没有找到相关记录</text>
        <text class="state-desc">试试更短的关键词，或者换一个你常用的标题。</text>
      </view>

      <view v-else-if="!keyword" class="state-card">
        <text class="state-mark">◌</text>
        <text class="state-title">输入后开始搜索</text>
        <text class="state-desc">例如“通勤”“午休”“写方案”或某个地点名称。</text>
      </view>

      <view v-for="item in results" :key="item.id" class="record-card" @tap="goDetail(item.id)">
        <view class="record-main">
          <text class="record-title">{{ item.title || '未命名记录' }}</text>
          <text class="record-time">{{ formatDate(item.started_at) }}</text>
          <text v-if="item.location" class="record-location">{{ item.location }}</text>
          <text v-if="item.note" class="record-note">{{ item.note }}</text>
        </view>
        <view class="record-side">
          <text class="record-duration">{{ formatDuration(item.duration) }}</text>
          <text class="record-arrow">›</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script>
  import { get } from '@/utils/request.js'

  export default {
    data() {
      return { keyword: '', results: [], loading: false, timer: null }
    },
    methods: {
      onInput() {
        clearTimeout(this.timer)
        if (!this.keyword.trim()) {
          this.results = []
          return
        }
        this.timer = setTimeout(() => this.doSearch(), 400)
      },
      async doSearch() {
        if (!this.keyword.trim()) return
        uni.vibrateShort()
        this.loading = true
        try {
          const res = await get('/api/records', { q: this.keyword.trim() })
          if (res.code === 0) this.results = res.data.data || []
        } catch (e) {}
        this.loading = false
      },
      clear() {
        uni.vibrateShort()
        this.keyword = ''
        this.results = []
      },
      goDetail(id) {
        uni.vibrateShort()
        uni.navigateTo({ url: `/pages/timer/timer?id=${id}` })
      },
      formatDuration(seconds) {
        if (seconds < 60) return `${seconds}秒`
        if (seconds < 3600) return `${Math.floor(seconds / 60)}分 ${seconds % 60}秒`
        return `${Math.floor(seconds / 3600)}时 ${Math.floor((seconds % 3600) / 60)}分`
      },
      formatDate(iso) {
        const d = new Date(iso)
        const now = new Date()
        const pad = n => String(n).padStart(2, '0')
        if (d.toDateString() === now.toDateString()) {
          return `今天 ${pad(d.getHours())}:${pad(d.getMinutes())}`
        }
        return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
      }
    }
  }
</script>

<style lang="scss">
page {
  background-color: #f5f7fb;
}

.page {
  position: relative;
  min-height: 100vh;
  padding: 28rpx 24rpx 60rpx;
  overflow: hidden;
  background: linear-gradient(180deg, #fff8f1 0%, #f7efe7 800rpx, #f5f7fb 1200rpx);
  background-repeat: no-repeat;
  background-size: 100% 1200rpx;
}

.page-orb {
  position: absolute;
  border-radius: 999rpx;
  filter: blur(12rpx);
  opacity: 0.9;
  pointer-events: none;
}

.orb-left {
  top: 40rpx;
  left: -120rpx;
  width: 320rpx;
  height: 320rpx;
  background: rgba(255, 171, 122, 0.28);
}

.orb-right {
  top: 380rpx;
  right: -80rpx;
  width: 240rpx;
  height: 240rpx;
  background: rgba(70, 95, 160, 0.16);
}

.header-card {
  padding: 40rpx 36rpx 34rpx;
  border-radius: 34rpx;
  background:
    radial-gradient(circle at top right, rgba(255, 205, 163, 0.3), transparent 26%),
    linear-gradient(145deg, #253451 0%, #1a2338 100%);
  box-shadow: 0 24rpx 60rpx rgba(31, 40, 63, 0.18);
}

.header-kicker {
  display: block;
  font-size: 20rpx;
  letter-spacing: 6rpx;
  color: rgba(255, 237, 224, 0.68);
}

.header-title {
  display: block;
  margin-top: 16rpx;
  font-size: 52rpx;
  line-height: 1.15;
  font-weight: 700;
  color: #fff8f1;
}

.header-desc {
  display: block;
  margin-top: 16rpx;
  font-size: 25rpx;
  line-height: 1.7;
  color: rgba(241, 230, 221, 0.76);
}

.search-bar {
  display: flex;
  align-items: center;
  height: 96rpx;
  margin-top: 30rpx;
  padding: 0 24rpx;
  border-radius: 24rpx;
  background: rgba(255, 250, 246, 0.92);
}

.search-icon {
  font-size: 28rpx;
  color: #7a8499;
}

.search-input {
  flex: 1;
  margin-left: 16rpx;
  font-size: 28rpx;
  color: #1d2331;
}

.clear-btn {
  font-size: 36rpx;
  line-height: 1;
  color: #b4bccd;
  padding: 8rpx 0 8rpx 16rpx;
}

.results-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
  margin: 36rpx 6rpx 22rpx;
}

.results-title {
  display: block;
  font-size: 36rpx;
  font-weight: 700;
  color: #1b2231;
}

.results-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: #7c869d;
}

.results-badge {
  min-width: 62rpx;
  height: 62rpx;
  padding: 0 16rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.82);
  color: #24324f;
  font-size: 26rpx;
  font-weight: 700;
  line-height: 62rpx;
  text-align: center;
  box-shadow: 0 12rpx 28rpx rgba(67, 59, 52, 0.05);
}

.list {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.state-card,
.record-card {
  border-radius: 30rpx;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(10rpx);
  box-shadow: 0 12rpx 32rpx rgba(67, 59, 52, 0.04);
}

.state-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 340rpx;
  padding: 56rpx 42rpx;
}

.state-mark {
  font-size: 54rpx;
  color: #ca8552;
}

.state-title {
  margin-top: 18rpx;
  font-size: 34rpx;
  font-weight: 700;
  color: #1d2331;
}

.state-desc {
  margin-top: 12rpx;
  font-size: 24rpx;
  line-height: 1.7;
  color: #7b869c;
  text-align: center;
}

.record-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 32rpx;
  overflow: hidden;
}

.record-main {
  flex: 1;
  min-width: 0;
}

.record-title {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  line-height: 1.4;
  font-size: 32rpx;
  font-weight: 600;
  color: #1e2433;
}

.record-time,
.record-location,
.record-note {
  display: block;
  margin-top: 10rpx;
  font-size: 24rpx;
  line-height: 1.5;
  color: #7c869d;
}

.record-side {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.record-duration {
  display: inline-flex;
  align-items: center;
  height: 52rpx;
  padding: 0 20rpx;
  border-radius: 12rpx;
  background: rgba(240, 140, 79, 0.08);
  font-size: 24rpx;
  font-weight: 600;
  color: #e67e40;
}

.record-arrow {
  font-size: 32rpx;
  color: #c4cbd9;
  opacity: 0.8;
  margin-left: 8rpx;
}
</style>

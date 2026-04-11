<template>
  <view class="page">
    <view class="search-bar">
      <input
        class="search-input"
        v-model="keyword"
        placeholder="搜索标题、备注..."
        focus
        @input="onInput"
        @confirm="doSearch"
      />
      <text v-if="keyword" class="clear-btn" @tap="clear">✕</text>
    </view>

    <scroll-view class="list" scroll-y>
      <view v-if="loading" class="hint">搜索中...</view>
      <view v-else-if="keyword && results.length === 0" class="hint">没有找到相关记录</view>

      <view v-for="item in results" :key="item.id" class="record-item" @tap="goDetail(item.id)">
        <view class="record-left">
          <text class="record-title">{{ item.title || '未命名' }}</text>
          <text class="record-time">{{ formatDate(item.started_at) }}</text>
          <text v-if="item.location" class="record-location">📍 {{ item.location }}</text>
        </view>
        <view class="record-right">
          <text class="record-duration">{{ formatDuration(item.duration) }}</text>
        </view>
      </view>
    </scroll-view>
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
        if (!this.keyword.trim()) { this.results = []; return }
        this.timer = setTimeout(() => this.doSearch(), 400)
      },
      async doSearch() {
        if (!this.keyword.trim()) return
        this.loading = true
        try {
          const res = await get('/api/records/search', { q: this.keyword.trim() })
          if (res.code === 0) this.results = res.data.data || []
        } catch (e) {}
        this.loading = false
      },
      clear() {
        this.keyword = ''
        this.results = []
      },
      goDetail(id) {
        uni.navigateTo({ url: `/pages/timer/timer?id=${id}` })
      },
      formatDuration(seconds) {
        if (seconds < 60) return `${seconds}秒`
        if (seconds < 3600) return `${Math.floor(seconds / 60)}分${seconds % 60}秒`
        return `${Math.floor(seconds / 3600)}时${Math.floor((seconds % 3600) / 60)}分`
      },
      formatDate(iso) {
        const d = new Date(iso)
        const now = new Date()
        const pad = n => String(n).padStart(2, '0')
        if (d.toDateString() === now.toDateString())
          return `今天 ${pad(d.getHours())}:${pad(d.getMinutes())}`
        return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
      }
    }
  }
</script>

<style lang="scss">
page { background: #f2f2f7; }

.page {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: #f2f2f7;
}

.search-bar {
  display: flex;
  align-items: center;
  background: #fff;
  margin: 16rpx 24rpx;
  border-radius: 16rpx;
  padding: 18rpx 24rpx;
  gap: 12rpx;
}

.search-input {
  flex: 1;
  font-size: 28rpx;
  color: #1a1a1a;
}

.clear-btn {
  font-size: 26rpx;
  color: #c0c0c0;
  padding: 4rpx 8rpx;
}

.list { flex: 1; }

.hint {
  text-align: center;
  padding-top: 120rpx;
  font-size: 26rpx;
  color: #c0c0c0;
}

.record-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx 28rpx;
  margin: 0 24rpx;
  background: #fff;
  border-bottom: 1rpx solid #f2f2f7;
  &:first-of-type { border-radius: 16rpx 16rpx 0 0; }
  &:last-of-type { border-bottom: none; border-radius: 0 0 16rpx 16rpx; }
  &:only-child { border-radius: 16rpx; border-bottom: none; }
}

.record-left { display: flex; flex-direction: column; gap: 6rpx; flex: 1; }
.record-title { font-size: 30rpx; color: #1a1a1a; font-weight: 500; }
.record-time { font-size: 24rpx; color: #b0b0b0; }
.record-location { font-size: 22rpx; color: #c0c0c0; }
.record-right { margin-left: 20rpx; }
.record-duration { font-size: 28rpx; font-weight: 600; color: #3a7bff; font-variant-numeric: tabular-nums; }
</style>

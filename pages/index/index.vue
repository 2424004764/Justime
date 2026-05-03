<template>
  <view class="page">
    <view class="page-orb orb-left"></view>
    <view class="page-orb orb-right"></view>

    <view class="hero">
      <view class="hero-copy">
        <text class="hero-kicker">JUSTIME</text>
        <text class="hero-title">把时间，<text class="hero-title-accent">记得更漂亮</text></text>
        <text class="hero-desc">把每一次开始和结束，整理成更清晰的日常节奏。</text>
      </view>

      <view class="hero-stats">
        <view class="stat-card stat-primary">
          <text class="stat-label">累计记录</text>
          <text class="stat-value">{{ total }}</text>
        </view>
        <view class="stat-card">
          <text class="stat-label">今天已记</text>
          <text class="stat-value">{{ todayCount }}</text>
        </view>
        <view class="stat-card">
          <text class="stat-label">累计时长</text>
          <text class="stat-value">{{ totalHours }}</text>
          <text class="stat-unit">小时</text>
        </view>
      </view>
    </view>

    <view class="search-shell">
      <view class="search-card">
        <view class="search-topline">
          <text class="section-kicker">快速查找</text>
          <text class="section-action" @tap="goSearch">进入搜索页</text>
        </view>
        <view class="search-input-wrap">
          <text class="search-icon">⌕</text>
          <input class="search-input" v-model="keyword" placeholder="搜索标题、地点、备注" @input="onSearchInput" />
          <text v-if="keyword" class="clear-btn" @tap="clearSearch">×</text>
        </view>
      </view>

      <scroll-view v-if="presets.length > 0" class="tags-scroll" scroll-x>
        <view class="tags-row">
          <view
            v-for="p in presets"
            :key="p.title"
            class="tag"
            :class="{ active: keyword === p.title }"
            @tap="selectPreset(p.title)"
          >
            <text class="tag-text">{{ p.title }}</text>
          </view>
        </view>
      </scroll-view>
    </view>

    <view class="content-head">
      <view>
        <text class="section-title">{{ keyword ? '搜索结果' : '近期记录' }}</text>
        <text class="section-subtitle">{{ keyword ? `关键词：${keyword}` : summaryText }}</text>
      </view>
    </view>

    <view class="list">
      <view v-if="searching" class="state-card">
        <text class="state-emoji">⋯</text>
        <text class="state-title">正在搜索</text>
        <text class="state-desc">稍等一下，正在整理相关记录。</text>
      </view>

      <view v-else-if="!loading && displayList.length === 0" class="state-card empty-card">
        <text class="state-emoji">{{ keyword ? '⌕' : '◌' }}</text>
        <text class="state-title">{{ keyword ? '没有找到相关记录' : '还没有开始记录' }}</text>
        <text class="state-desc">
          {{ keyword ? '换个关键词试试，或者从常用标签里点一个。' : '点击下方按钮，开始记下这一次时间。' }}
        </text>
      </view>

      <view v-for="item in displayList" :key="item.id" class="record-card" @tap="goDetail(item.id)">
        <view class="record-main">
          <view class="record-meta">
            <text class="record-title">{{ item.title || '未命名记录' }}</text>
            <text class="record-time">{{ formatDate(item.started_at) }}</text>
          </view>
          <text v-if="item.location" class="record-location">{{ item.location }}</text>
          <text v-if="item.note" class="record-note">{{ item.note }}</text>
        </view>
        <view class="record-side">
          <text class="record-duration">{{ formatDuration(item.duration) }}</text>
          <text class="record-arrow">›</text>
        </view>
      </view>

      <view class="list-bottom">
        <text v-if="loadingMore" class="load-more-text">加载中...</text>
        <text v-else-if="noMore && records.length > 0" class="load-more-text">已经到底了</text>
      </view>
    </view>

    <view class="fab-wrap">
      <view class="fab" @tap="startTimer">
        <text class="fab-kicker">START</text>
        <text class="fab-text">开始计时</text>
      </view>
    </view>
  </view>
</template>

<script>
  import { get } from '@/utils/request.js'

  export default {
    data() {
      return {
        records: [],
        searchResults: [],
        presets: [],
        total: 0,
        todayCount: 0,
        totalHours: 0,
        keyword: '',
        loading: false,
        loadingMore: false,
        noMore: false,
        searching: false,
        page: 1,
        pageSize: 20,
        searchTimer: null,
        initialized: false,
      }
    },
    computed: {
      displayList() {
        return this.keyword ? this.searchResults : this.records
      },
      summaryText() {
        if (!this.records.length) return '最近的时间记录会展示在这里'
        if (this.todayCount > 0) return `今天已经记录了 ${this.todayCount} 次`
        return '从最近的片段里继续回看你的节奏'
      }
    },
    onShow() {
      if (!this.initialized) {
        this.initialized = true
        this.resetAndLoad()
      }
    },
    onLoad() {
      uni.$on('recordSaved', () => { this.resetAndLoad(); this.loadPresets() })
    },
    onUnload() {
      uni.$off('recordSaved')
    },
    onPullDownRefresh() {
      this.resetAndLoad()
    },
    onReachBottom() {
      if (!this.keyword && !this.noMore && !this.loadingMore) {
        this.loadingMore = true
        this.page++
        this.loadRecords().finally(() => { this.loadingMore = false })
      }
    },
    methods: {
      resetAndLoad() {
        this.page = 1
        this.records = []
        this.noMore = false
        this.loadRecords()
        this.loadPresets()
        this.loadStats()
      },
      async loadRecords() {
        if (this.loading || this.noMore) return
        this.loading = true
        if (this.page === 1) uni.showLoading({ title: '加载中...', mask: true })
        try {
          const res = await get('/api/records', { page: this.page, page_size: this.pageSize })
          if (res.code === 0) {
            const data = res.data.data || []
            if (this.page === 1) this.total = res.data.total || 0
            this.records = this.page === 1 ? data : [...this.records, ...data]
            this.noMore = data.length < this.pageSize
          }
        } catch (e) {}
        if (this.page === 1) uni.hideLoading()
        this.loading = false
        uni.stopPullDownRefresh()
      },
      async loadPresets() {
        try {
          const res = await get('/api/presets')
          if (res.code === 0) this.presets = res.data.data || []
        } catch (e) {}
      },
      async loadStats() {
        try {
          const res = await get('/api/stats')
          if (res.code === 0) {
            this.todayCount = res.data.today_count
            this.totalHours = res.data.total_hours
          }
        } catch (e) {}
      },
      selectPreset(title) {
        uni.vibrateShort()
        if (this.keyword === title) {
          this.clearSearch()
        } else {
          this.keyword = title
          this.doSearch()
        }
      },
      onSearchInput() {
        clearTimeout(this.searchTimer)
        if (!this.keyword.trim()) {
          this.searchResults = []
          return
        }
        this.searchTimer = setTimeout(() => this.doSearch(), 400)
      },
      async doSearch() {
        if (!this.keyword.trim()) return
        this.searching = true
        uni.showLoading({ title: '搜索中', mask: false })
        try {
          const res = await get('/api/records', { q: this.keyword.trim() })
          if (res.code === 0) this.searchResults = res.data.data || []
        } catch (e) {}
        uni.hideLoading()
        this.searching = false
      },
      clearSearch() {
        uni.vibrateShort()
        this.keyword = ''
        this.searchResults = []
      },
      startTimer() {
        uni.vibrateShort()
        uni.navigateTo({ url: '/pages/timer/timer' })
      },
      goSearch() {
        uni.vibrateShort()
        uni.navigateTo({ url: '/pages/search/search' })
      },
      goDetail(id) {
        uni.vibrateShort()
        uni.navigateTo({ url: `/pages/timer/timer?id=${id}` })
      },
      formatDuration(seconds) {
        if (seconds < 60) return `${seconds}秒`
        if (seconds < 3600) return `${Math.floor(seconds / 60)}分 ${seconds % 60}秒`
        const h = Math.floor(seconds / 3600)
        const m = Math.floor((seconds % 3600) / 60)
        return `${h}时 ${m}分`
      },
      formatDate(iso) {
        const d = new Date(iso)
        const now = new Date()
        const isToday = d.toDateString() === now.toDateString()
        const pad = n => String(n).padStart(2, '0')
        if (isToday) return `今天 ${pad(d.getHours())}:${pad(d.getMinutes())}`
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
  padding: 24rpx 24rpx 220rpx;
  overflow: hidden;
  color: #1d2331;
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
  top: 420rpx;
  right: -70rpx;
  width: 220rpx;
  height: 220rpx;
  background: rgba(70, 95, 160, 0.16);
}

.hero {
  position: relative;
  padding: 28rpx 28rpx 24rpx;
  border-radius: 36rpx;
  background:
    radial-gradient(circle at top right, rgba(255, 200, 150, 0.28), transparent 30%),
    linear-gradient(145deg, #24324f 0%, #181f35 58%, #101626 100%);
  box-shadow: 0 30rpx 80rpx rgba(22, 30, 52, 0.18);
}

.hero-copy {
  display: flex;
  flex-direction: column;
}

.hero-kicker {
  font-size: 18rpx;
  letter-spacing: 6rpx;
  color: rgba(255, 237, 224, 0.68);
}

.hero-title {
  margin-top: 10rpx;
  font-size: 38rpx;
  line-height: 1.08;
  font-weight: 700;
  color: #fff8f1;
}

.hero-title-accent {
  color: #ffbe8b;
}

.hero-desc {
  margin-top: 10rpx;
  font-size: 20rpx;
  line-height: 1.35;
  color: rgba(241, 230, 221, 0.78);
}

.hero-stats {
  margin-top: 14rpx;
  display: flex;
  gap: 10rpx;
}

.stat-card {
  flex: 1;
  min-height: 84rpx;
  padding: 14rpx 14rpx 12rpx;
  border-radius: 18rpx;
  background: rgba(255, 255, 255, 0.08);
  border: 1rpx solid rgba(255, 255, 255, 0.08);
}

.stat-primary {
  background: linear-gradient(180deg, rgba(255, 189, 133, 0.22), rgba(255, 255, 255, 0.08));
}

.stat-label {
  display: block;
  font-size: 18rpx;
  color: rgba(237, 233, 229, 0.72);
}

.stat-value {
  display: block;
  margin-top: 8rpx;
  font-size: 26rpx;
  line-height: 1;
  font-weight: 700;
  color: #ffffff;
}

.stat-unit {
  display: block;
  margin-top: 4rpx;
  font-size: 16rpx;
  color: rgba(237, 233, 229, 0.6);
}

.search-shell {
  position: relative;
  margin-top: -30rpx;
  padding: 0 16rpx;
}

.search-card {
  padding: 24rpx;
  border-radius: 32rpx;
  background: rgba(255, 250, 246, 0.94);
  backdrop-filter: blur(12rpx);
  box-shadow: 0 16rpx 40rpx rgba(67, 59, 52, 0.06);
}

.search-topline,
.content-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
}

.section-kicker {
  font-size: 22rpx;
  letter-spacing: 4rpx;
  color: #c17c47;
}

.section-action {
  font-size: 22rpx;
  color: #50607d;
}

.search-input-wrap {
  display: flex;
  align-items: center;
  margin-top: 14rpx;
  padding: 0 24rpx;
  height: 88rpx;
  border-radius: 24rpx;
  background: #ffffff;
  box-shadow: inset 0 0 0 2rpx rgba(205, 210, 221, 0.4);
}

.search-icon {
  font-size: 28rpx;
  color: #7d87a1;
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
  color: #b6bdcc;
  padding: 8rpx 0 8rpx 18rpx;
}

.tags-scroll {
  margin-top: 14rpx;
  width: 100%;
  white-space: nowrap;
}

.tags-row {
  display: inline-flex;
  gap: 16rpx;
  padding-right: 24rpx;
}

.tag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 16rpx 28rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.9);
  border: 1rpx solid rgba(80, 96, 125, 0.08);
  box-shadow: 0 8rpx 20rpx rgba(67, 59, 52, 0.03);
  flex-shrink: 0;
}

.tag.active {
  background: linear-gradient(135deg, #253451 0%, #405171 100%);
  border-color: transparent;
}

.tag-text {
  font-size: 24rpx;
  color: #5b647a;
}

.tag.active .tag-text {
  color: #fff3e7;
}

.content-head {
  margin: 30rpx 8rpx 18rpx;
}

.section-title {
  display: block;
  font-size: 38rpx;
  font-weight: 700;
  color: #1b2231;
}

.section-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: #7c869d;
}

.content-badge {
  min-width: 62rpx;
  height: 62rpx;
  padding: 0 16rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.88);
  color: #24324f;
  font-size: 26rpx;
  font-weight: 700;
  text-align: center;
  line-height: 62rpx;
  box-shadow: 0 10rpx 24rpx rgba(67, 59, 52, 0.04);
}

.list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.state-card,
.record-card {
  position: relative;
  border-radius: 30rpx;
  overflow: hidden;
}

.state-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 80rpx 44rpx;
  background: rgba(255, 255, 255, 0.88);
  backdrop-filter: blur(10rpx);
  box-shadow: 0 14rpx 36rpx rgba(67, 59, 52, 0.05);
}

.empty-card {
  min-height: 400rpx;
  justify-content: center;
  border: 2rpx dashed rgba(125, 135, 161, 0.2);
  background: transparent;
  box-shadow: none;
}

.state-emoji {
  font-size: 72rpx;
  color: #ca8552;
  opacity: 0.6;
}

.state-title {
  margin-top: 24rpx;
  font-size: 34rpx;
  font-weight: 600;
  color: #1d2331;
}

.state-desc {
  margin-top: 16rpx;
  font-size: 26rpx;
  line-height: 1.6;
  color: #7b869c;
  text-align: center;
  max-width: 480rpx;
}

.record-card {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 32rpx;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(10rpx);
  box-shadow: 0 12rpx 32rpx rgba(67, 59, 52, 0.04);
}

.record-main {
  flex: 1;
  min-width: 0;
}

.record-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.record-title {
  flex: 1;
  min-width: 0;
  font-size: 32rpx;
  font-weight: 600;
  color: #1e2433;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  line-height: 1.4;
}

.record-time {
  flex-shrink: 0;
  font-size: 22rpx;
  color: #a0a8bc;
}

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

.list-bottom {
  height: 180rpx;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.load-more-text {
  font-size: 24rpx;
  color: #a0a8bc;
  padding-bottom: 40rpx;
  opacity: 0.8;
}

.fab-wrap {
  position: fixed;
  left: 24rpx;
  right: 24rpx;
  bottom: 48rpx;
  pointer-events: none;
}

.fab {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16rpx;
  height: 112rpx;
  border-radius: 999rpx;
  background: linear-gradient(135deg, #f08c4f 0%, #da6538 100%);
  box-shadow: 0 24rpx 52rpx rgba(205, 102, 53, 0.32);
  pointer-events: auto;
  animation: fab-breath 3s ease-in-out infinite;
}

@keyframes fab-breath {
  0% { transform: scale(1); box-shadow: 0 24rpx 52rpx rgba(205, 102, 53, 0.32); }
  50% { transform: scale(1.02); box-shadow: 0 30rpx 60rpx rgba(205, 102, 53, 0.4); }
  100% { transform: scale(1); box-shadow: 0 24rpx 52rpx rgba(205, 102, 53, 0.32); }
}

.fab:active {
  transform: scale(0.96);
  opacity: 0.9;
}

.fab-kicker {
  font-size: 20rpx;
  letter-spacing: 4rpx;
  color: rgba(255, 239, 228, 0.72);
}

.fab-text {
  font-size: 32rpx;
  font-weight: 700;
  color: #fffaf4;
}
</style>

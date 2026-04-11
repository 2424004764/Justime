<template>
  <view class="page">
    <!-- 搜索栏 -->
    <view class="search-bar">
      <view class="search-input-wrap">
        <text class="search-icon">🔍</text>
        <input class="search-input" v-model="keyword" placeholder="搜索记录" @input="onSearchInput" />
        <text v-if="keyword" class="clear-btn" @tap="clearSearch">✕</text>
      </view>
      <!-- 常用标题 tags -->
      <scroll-view v-if="presets.length > 0" class="tags-scroll" scroll-x>
        <view class="tags-row">
          <view v-for="p in presets" :key="p.title"
            class="tag" :class="{ active: keyword === p.title }"
            @tap="selectPreset(p.title)">
            <text class="tag-text">{{ p.title }}</text>
          </view>
        </view>
      </scroll-view>
    </view>

    <!-- 内容区 -->
    <view class="list">

      <!-- 空状态 -->
      <view v-if="searching" class="empty">
        <text class="empty-text">搜索中...</text>
      </view>
      <view v-else-if="!loading && displayList.length === 0" class="empty">
        <text class="empty-icon">{{ keyword ? '🔍' : '⏱' }}</text>
        <text class="empty-text">{{ keyword ? '没有找到相关记录' : '还没有记录，点击下方按钮开始计时' }}</text>
      </view>

      <!-- 记录列表 -->
      <view v-for="item in displayList" :key="item.id" class="record-item" @tap="goDetail(item.id)">
        <view class="record-left">
          <text class="record-title">{{ item.title || '未命名' }}</text>
          <text class="record-time">{{ formatDate(item.started_at) }}</text>
          <text v-if="item.location" class="record-location">📍 {{ item.location }}</text>
        </view>
        <view class="record-right">
          <text class="record-duration">{{ formatDuration(item.duration) }}</text>
        </view>
      </view>

      <view class="list-bottom">
        <text v-if="loadingMore" class="load-more-text">加载中...</text>
        <text v-else-if="noMore && records.length > 0" class="load-more-text">没有更多了</text>
      </view>
    </view>

    <!-- 开始计时按钮 -->
    <view class="fab-wrap">
      <view class="fab" @tap="startTimer">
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
      },
      async loadRecords() {
        if (this.loading || this.noMore) return
        this.loading = true
        if (this.page === 1) uni.showLoading({ title: '加载中', mask: true })
        try {
          const res = await get('/api/records', { page: this.page, page_size: this.pageSize })
          if (res.code === 0) {
            const data = res.data.data || []
            this.records = this.page === 1 ? data : [...this.records, ...data]
            this.noMore = data.length < this.pageSize
          }
        } catch (e) {}
        if (this.page === 1) uni.hideLoading()
        this.loading = false
        uni.stopPullDownRefresh()
      },
      async onScrollToLower() {},
      onRefresh() {},
      async loadPresets() {
        try {
          const res = await get('/api/presets')
          if (res.code === 0) this.presets = res.data.data || []
        } catch (e) {}
      },
      selectPreset(title) {
        if (this.keyword === title) {
          this.clearSearch()
        } else {
          this.keyword = title
          this.doSearch()
        }
      },
      onSearchInput() {
        clearTimeout(this.searchTimer)
        if (!this.keyword.trim()) { this.searchResults = []; return }
        this.searchTimer = setTimeout(() => this.doSearch(), 400)
      },
      async doSearch() {
        if (!this.keyword.trim()) return
        this.searching = true
        try {
          const res = await get('/api/records', { q: this.keyword.trim() })
          if (res.code === 0) this.searchResults = res.data.data || []
        } catch (e) {}
        this.searching = false
      },
      clearSearch() {
        this.keyword = ''
        this.searchResults = []
      },
      startTimer() {
        uni.navigateTo({ url: '/pages/timer/timer' })
      },
      goDetail(id) {
        uni.navigateTo({ url: `/pages/timer/timer?id=${id}` })
      },
      formatDuration(seconds) {
        if (seconds < 60) return `${seconds}秒`
        if (seconds < 3600) return `${Math.floor(seconds / 60)}分${seconds % 60}秒`
        const h = Math.floor(seconds / 3600)
        const m = Math.floor((seconds % 3600) / 60)
        return `${h}时${m}分`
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
  background: #f2f2f7;
}

.page {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: #f2f2f7;
}

.search-bar {
  padding: 16rpx 24rpx 0;
  background: #f2f2f7;
}

.tags-scroll {
  margin-top: 16rpx;
  width: 100%;
}

.tags-row {
  display: inline-flex;
  flex-direction: row;
  gap: 12rpx;
  padding-bottom: 16rpx;
  padding-right: 24rpx;
  white-space: nowrap;
}

.tag {
  display: inline-flex;
  align-items: center;
  background: #fff;
  border-radius: 32rpx;
  padding: 10rpx 24rpx;
  border: 1rpx solid transparent;
  flex-shrink: 0;
  &.active {
    background: #e8f0ff;
    border-color: #3a7bff;
  }
}

.tag-text {
  font-size: 26rpx;
  color: #555;
  .active & { color: #3a7bff; }
}

.search-input-wrap {
  display: flex;
  align-items: center;
  background: #fff;
  border-radius: 16rpx;
  padding: 18rpx 24rpx;
  gap: 12rpx;
}

.search-icon { font-size: 26rpx; flex-shrink: 0; }
.search-input { flex: 1; font-size: 28rpx; color: #1a1a1a; }
.clear-btn { font-size: 24rpx; color: #c0c0c0; padding: 4rpx 4rpx 4rpx 12rpx; }

.list {
  flex: 1;
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 200rpx;
  gap: 20rpx;
}
.empty-icon { font-size: 80rpx; }
.empty-text { font-size: 26rpx; color: #c0c0c0; }

.record-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx 28rpx;
  margin: 0 24rpx;
  background: #fff;
  border-bottom: 1rpx solid #f2f2f7;
  &:first-of-type { margin-top: 12rpx; border-radius: 16rpx 16rpx 0 0; }
  &:last-of-type { border-bottom: none; border-radius: 0 0 16rpx 16rpx; margin-bottom: 12rpx; }
  &:only-child { border-radius: 16rpx; border-bottom: none; }
}

.record-left {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  flex: 1;
}

.record-title { font-size: 30rpx; color: #1a1a1a; font-weight: 500; }
.record-time { font-size: 24rpx; color: #b0b0b0; }
.record-location { font-size: 22rpx; color: #c0c0c0; }

.record-right { margin-left: 20rpx; }
.record-duration {
  font-size: 28rpx;
  font-weight: 600;
  color: #3a7bff;
  font-variant-numeric: tabular-nums;
}

.list-bottom {
  height: 180rpx;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding-bottom: 12rpx;
}
.load-more-text { font-size: 24rpx; color: #c0c0c0; }

.fab-wrap {
  position: fixed;
  bottom: 60rpx;
  left: 0; right: 0;
  display: flex;
  justify-content: center;
  pointer-events: none;
}

.fab {
  background: #3a7bff;
  border-radius: 56rpx;
  padding: 28rpx 80rpx;
  pointer-events: auto;
  box-shadow: 0 8rpx 32rpx rgba(58, 123, 255, 0.3);
}

.fab-text { font-size: 30rpx; color: #fff; font-weight: 600; letter-spacing: 1rpx; }
</style>

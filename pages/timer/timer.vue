<template>
  <view class="page">
    <view class="page-orb orb-left"></view>
    <view class="page-orb orb-right"></view>
    <view class="page-orb orb-bottom"></view>

    <view class="hero">
      <view class="hero-top">
        <view class="hero-copy">
          <text class="hero-kicker">{{ viewMode ? 'DETAIL' : 'TIMER' }}</text>
          <text class="hero-title">{{ viewMode ? (form.title || '记录详情') : '专注这一次时间' }}</text>
          <text class="hero-desc">{{ heroDesc }}</text>
        </view>
        <view class="hero-pill" :class="heroPillClass">
          <text class="hero-pill-text">{{ statusText }}</text>
        </view>
      </view>

      <view class="timer-card">
        <view class="timer-glow"></view>
        <view class="timer-display-wrap">
          <text class="timer-display">{{ displayTime }}</text>
          <text class="timer-ms">.{{ displayMs }}</text>
        </view>
        <text class="timer-label">{{ statusCaption }}</text>

        <view class="timer-meta">
          <view class="meta-chip">
            <text class="meta-label">开始</text>
            <text class="meta-value">{{ startedLabel }}</text>
          </view>
          <view class="meta-chip">
            <text class="meta-label">状态</text>
            <text class="meta-value">{{ statusShort }}</text>
          </view>
        </view>
      </view>
    </view>

    <view class="panel">
      <view class="panel-head">
        <view>
          <text class="panel-title">记录信息</text>
          <text class="panel-subtitle">{{ viewMode ? '支持直接修改标题和备注' : '结束后会自动保存，也可以先补充内容' }}</text>
        </view>
      </view>

      <view class="form-item">
        <text class="form-label">标题</text>
        <view class="title-input-wrap">
          <input
            class="form-input"
            v-model="form.title"
            placeholder="通勤、开会、写方案..."
            @focus="showTags = true"
            @blur="onTitleBlur"
            maxlength="50"
          />
          <view v-if="showTags && tags.length > 0" class="tag-suggestions">
            <view v-for="tag in tags" :key="tag.title" class="tag-item" @tap="selectTag(tag.title)">
              <text class="tag-text">{{ tag.title }}</text>
              <text class="tag-count">{{ tag.count }}次</text>
            </view>
          </view>
        </view>
      </view>

      <view class="form-item textarea-item">
        <text class="form-label">备注</text>
        <textarea
          class="form-textarea"
          v-model="form.note"
          placeholder="补充一点背景、地点或当时的状态"
          maxlength="200"
          auto-height
        />
      </view>
    </view>

    <view class="actions">
      <view v-if="!ended" class="btn btn-primary" @tap="stopTimer">
        <text class="btn-kicker">FINISH</text>
        <text class="btn-text">结束计时</text>
      </view>

      <view v-if="ended && viewMode && detailLoading" class="btn btn-neutral">
        <text class="btn-text btn-text-dark">加载中...</text>
      </view>

      <template v-if="ended && viewMode && !detailLoading">
        <view class="actions-row">
          <view class="btn btn-primary btn-half" :class="{ disabled: !formChanged || saving }" @tap="updateRecord">
            <text class="btn-text">{{ saving ? '保存中...' : '保存修改' }}</text>
          </view>
          <view class="btn btn-secondary btn-half" @tap="deleteRecord">
            <text class="btn-text btn-text-danger">删除记录</text>
          </view>
        </view>
      </template>

      <view v-if="ended && !viewMode" class="btn btn-secondary" @tap="discard">
        <text class="btn-text btn-text-dark">丢弃记录</text>
      </view>
    </view>
  </view>
</template>

<script>
  import { get, post, patch, del } from '@/utils/request.js'

  export default {
    data() {
      return {
        isRunning: false,
        ended: false,
        startedAt: null,
        endedAt: null,
        elapsedMs: 0,
        timer: null,
        form: { title: '', note: '' },
        tags: [],
        showTags: false,
        saving: false,
        viewMode: false,
        recordId: null,
        originalForm: null,
        detailLoading: false,
      }
    },
    computed: {
      displayTime() {
        const s = Math.floor(this.elapsedMs / 1000)
        const h = Math.floor(s / 3600)
        const m = Math.floor((s % 3600) / 60)
        const sec = s % 60
        const pad = n => String(n).padStart(2, '0')
        if (h > 0) return `${pad(h)}:${pad(m)}:${pad(sec)}`
        return `${pad(m)}:${pad(sec)}`
      },
      displayMs() {
        return String(Math.floor((this.elapsedMs % 1000) / 10)).padStart(2, '0')
      },
      formChanged() {
        if (!this.originalForm) return false
        return this.form.title !== this.originalForm.title || this.form.note !== this.originalForm.note
      },
      statusText() {
        if (this.detailLoading) return '读取中'
        if (this.isRunning) return '计时中'
        if (this.saving) return '保存中'
        if (this.ended) return this.viewMode ? '详情模式' : '已结束'
        return '待开始'
      },
      statusCaption() {
        if (this.detailLoading) return '正在载入记录内容'
        if (this.isRunning) return '时间正在稳定累积'
        if (this.saving) return '正在提交本次记录'
        if (this.ended && this.viewMode) return '你可以直接编辑这条记录'
        if (this.ended) return '本次记录已经结束'
        return '准备开始记录'
      },
      statusShort() {
        if (this.detailLoading) return '加载中'
        if (this.isRunning) return '进行中'
        if (this.saving) return '保存中'
        return this.ended ? '已完成' : '待开始'
      },
      startedLabel() {
        if (!this.startedAt) return this.viewMode ? '已记录' : '刚刚'
        return this.formatClock(this.startedAt)
      },
      heroDesc() {
        if (this.viewMode) return '查看、修订或删除一条已经保存的时间记录。'
        if (this.isRunning) return '保持专注，结束时再补标题和备注也来得及。'
        if (this.saving) return '记录即将保存，稍等片刻。'
        if (this.ended) return '可以再检查一下信息，然后决定是否保留。'
        return '开始后，时间会以更清晰的方式被记录下来。'
      },
      heroPillClass() {
        return {
          running: this.isRunning,
          ended: this.ended && !this.isRunning,
          loading: this.detailLoading || this.saving,
        }
      }
    },
    onLoad(options) {
      if (options.id) {
        this.viewMode = true
        this.ended = true
        this.loadRecord(options.id)
      } else {
        this.startTimer()
        this.loadTags()
      }
    },
    onUnload() {
      this.clearTimer()
    },
    methods: {
      startTimer() {
        this.startedAt = new Date()
        this.isRunning = true
        this.timer = setInterval(() => {
          this.elapsedMs = Date.now() - this.startedAt.getTime()
        }, 30)
        uni.setNavigationBarTitle({ title: '计时中' })
      },
      async stopTimer() {
        uni.vibrateShort()
        this.clearTimer()
        this.endedAt = new Date()
        this.elapsedMs = this.endedAt - this.startedAt
        this.isRunning = false
        this.ended = true
        uni.setNavigationBarTitle({ title: '已结束' })
        await this.saveRecord()
      },
      clearTimer() {
        if (this.timer) {
          clearInterval(this.timer)
          this.timer = null
        }
      },
      async loadTags() {
        try {
          const res = await get('/api/tags')
          if (res.code === 0) this.tags = res.data
        } catch (e) {}
      },
      async loadRecord(id) {
        this.detailLoading = true
        try {
          const res = await get(`/api/records/${id}`)
          if (res.code === 0) {
            this.recordId = res.data.id
            this.form.title = res.data.title || ''
            this.form.note = res.data.note || ''
            this.elapsedMs = res.data.duration * 1000
            this.startedAt = res.data.started_at ? new Date(res.data.started_at) : null
            this.endedAt = res.data.ended_at ? new Date(res.data.ended_at) : null
            this.ended = true
            this.originalForm = { title: this.form.title, note: this.form.note }
            uni.setNavigationBarTitle({ title: this.form.title || '记录详情' })
          }
        } catch (e) {}
        this.detailLoading = false
      },
      selectTag(title) {
        uni.vibrateShort()
        this.form.title = title
        this.showTags = false
      },
      onTitleBlur() {
        setTimeout(() => { this.showTags = false }, 200)
      },
      async saveRecord() {
        if (this.saving) return
        this.saving = true
        try {
          const res = await post('/api/records', {
            started_at: this.startedAt.toISOString(),
            ended_at: this.endedAt.toISOString(),
            title: this.form.title || undefined,
            note: this.form.note || undefined,
          })
          if (res.code === 0) {
            uni.$emit('recordSaved')
            uni.showToast({ title: '已保存', icon: 'success' })
            setTimeout(() => uni.navigateBack(), 800)
          }
        } catch (e) {}
        this.saving = false
      },
      discard() {
        uni.vibrateShort()
        uni.showModal({
          title: '丢弃记录',
          content: '确定要丢弃这次计时吗？',
          success: ({ confirm }) => { if (confirm) uni.navigateBack() }
        })
      },
      async updateRecord() {
        if (this.saving || !this.formChanged) return
        uni.vibrateShort()
        this.saving = true
        try {
          const res = await patch(`/api/records/${this.recordId}`, {
            title: this.form.title || null,
            note: this.form.note || null,
          })
          if (res.code === 0) {
            uni.$emit('recordSaved')
            uni.showToast({ title: '已保存', icon: 'success' })
            setTimeout(() => uni.navigateBack(), 800)
          }
        } catch (e) {}
        this.saving = false
      },
      async deleteRecord() {
        uni.vibrateShort()
        uni.showModal({
          title: '删除记录',
          content: '确定要删除这条记录吗？',
          confirmColor: '#d85e35',
          success: async ({ confirm }) => {
            if (!confirm) return
            uni.vibrateLong()
            try {
              await del(`/api/records/${this.recordId}`)
              uni.$emit('recordSaved')
              uni.showToast({ title: '已删除', icon: 'success' })
              setTimeout(() => uni.navigateBack(), 800)
            } catch (e) {}
          }
        })
      },
      formatClock(value) {
        const date = value instanceof Date ? value : new Date(value)
        const pad = n => String(n).padStart(2, '0')
        return `${pad(date.getHours())}:${pad(date.getMinutes())}`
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
  padding: 28rpx 24rpx 56rpx;
  overflow: hidden;
  background: linear-gradient(180deg, #fff8f1 0%, #f8efe7 800rpx, #f4f6fb 1200rpx);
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

.orb-bottom {
  left: -70rpx;
  bottom: 220rpx;
  width: 260rpx;
  height: 260rpx;
  background: rgba(67, 87, 132, 0.14);
}

.hero {
  position: relative;
  padding: 20rpx 24rpx 18rpx;
  border-radius: 36rpx;
  background:
    radial-gradient(circle at top right, rgba(255, 205, 163, 0.26), transparent 24%),
    linear-gradient(145deg, #24324f 0%, #181f35 58%, #101626 100%);
  box-shadow: 0 30rpx 80rpx rgba(22, 30, 52, 0.18);
}

.hero-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20rpx;
}

.hero-copy {
  flex: 1;
}

.hero-kicker {
  display: block;
  font-size: 20rpx;
  letter-spacing: 6rpx;
  color: rgba(255, 237, 224, 0.68);
}

.hero-title {
  display: block;
  margin-top: 8rpx;
  font-size: 40rpx;
  line-height: 1.15;
  font-weight: 700;
  color: #fff8f1;
}

.hero-desc {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  line-height: 1.5;
  color: rgba(241, 230, 221, 0.76);
}

.hero-pill {
  flex-shrink: 0;
  padding: 14rpx 20rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.08);
}

.hero-pill.running {
  background: rgba(255, 180, 130, 0.18);
}

.hero-pill.ended {
  background: rgba(255, 255, 255, 0.1);
}

.hero-pill.loading {
  background: rgba(125, 139, 174, 0.18);
}

.hero-pill-text {
  font-size: 22rpx;
  color: #fff2e6;
}

.timer-card {
  position: relative;
  margin-top: 14rpx;
  padding: 24rpx 24rpx 18rpx;
  border-radius: 28rpx;
  background: rgba(255, 248, 241, 0.08);
  border: 1rpx solid rgba(255, 255, 255, 0.08);
  overflow: hidden;
}

.timer-glow {
  position: absolute;
  width: 240rpx;
  height: 240rpx;
  top: -80rpx;
  left: 50%;
  margin-left: -120rpx;
  border-radius: 999rpx;
  background: rgba(255, 180, 130, 0.16);
  filter: blur(16rpx);
}

.timer-display-wrap {
  position: relative;
  display: flex;
  align-items: baseline;
  justify-content: center;
  z-index: 1;
}

.timer-display {
  font-size: 88rpx;
  line-height: 1;
  font-weight: 300;
  color: #fff8f1;
  font-family: 'Courier New', monospace;
}

.timer-ms {
  width: 72rpx;
  font-size: 40rpx;
  font-weight: 300;
  color: rgba(255, 231, 212, 0.68);
  font-family: 'Courier New', monospace;
}

.timer-label {
  position: relative;
  display: block;
  margin-top: 10rpx;
  font-size: 22rpx;
  letter-spacing: 2rpx;
  text-align: center;
  color: rgba(241, 230, 221, 0.74);
  z-index: 1;
}

.timer-meta {
  position: relative;
  display: flex;
  gap: 12rpx;
  margin-top: 18rpx;
  z-index: 1;
}

.meta-chip {
  flex: 1;
  padding: 14rpx 18rpx;
  border-radius: 18rpx;
  background: rgba(255, 255, 255, 0.08);
}

.meta-label {
  display: block;
  font-size: 20rpx;
  color: rgba(241, 230, 221, 0.58);
}

.meta-value {
  display: block;
  margin-top: 10rpx;
  font-size: 28rpx;
  font-weight: 600;
  color: #fff8f1;
}

.panel {
  margin-top: 24rpx;
  padding: 32rpx 28rpx;
  border-radius: 32rpx;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(10rpx);
  box-shadow: 0 14rpx 36rpx rgba(67, 59, 52, 0.05);
}

.panel-title {
  display: block;
  font-size: 36rpx;
  font-weight: 700;
  color: #1d2331;
}

.panel-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  line-height: 1.6;
  color: #7c869d;
}

.form-item {
  display: flex;
  gap: 22rpx;
  padding: 28rpx 0;
  border-bottom: 1rpx solid rgba(80, 96, 125, 0.08);
}

.textarea-item {
  align-items: flex-start;
  border-bottom: 0;
  padding-bottom: 0;
}

.form-label {
  width: 74rpx;
  padding-top: 10rpx;
  font-size: 24rpx;
  color: #8b94a8;
  flex-shrink: 0;
}

.title-input-wrap {
  position: relative;
  flex: 1;
}

.form-input,
.form-textarea {
  width: 100%;
  font-size: 29rpx;
  line-height: 1.7;
  color: #1d2331;
}

.form-textarea {
  min-height: 120rpx;
}

.tag-suggestions {
  position: absolute;
  top: 76rpx;
  left: 0;
  right: 0;
  border-radius: 24rpx;
  background: #fffaf6;
  box-shadow: 0 24rpx 40rpx rgba(31, 40, 63, 0.12);
  overflow: hidden;
  z-index: 10;
}

.tag-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx;
  border-bottom: 1rpx solid rgba(80, 96, 125, 0.08);
}

.tag-item:last-child {
  border-bottom: 0;
}

.tag-text {
  font-size: 28rpx;
  color: #1d2331;
}

.tag-count {
  font-size: 22rpx;
  color: #8e96aa;
}

.actions {
  margin-top: 24rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.actions-row {
  display: flex;
  gap: 16rpx;
}

.btn-half {
  flex: 1;
}

.btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14rpx;
  min-height: 108rpx;
  border-radius: 999rpx;
}

.btn-primary {
  background: linear-gradient(135deg, #f08c4f 0%, #da6538 100%);
  box-shadow: 0 24rpx 52rpx rgba(205, 102, 53, 0.24);
}

.btn-primary.disabled {
  opacity: 0.55;
}

.btn-secondary {
  background: rgba(255, 255, 255, 0.84);
  box-shadow: 0 16rpx 34rpx rgba(67, 59, 52, 0.05);
}

.btn-neutral {
  background: rgba(255, 255, 255, 0.6);
  box-shadow: 0 16rpx 34rpx rgba(67, 59, 52, 0.04);
}

.btn-kicker {
  font-size: 20rpx;
  letter-spacing: 4rpx;
  color: rgba(255, 239, 228, 0.72);
}

.btn-text {
  font-size: 30rpx;
  font-weight: 700;
  color: #fffaf4;
}

.btn-text-dark {
  color: #6e778d;
}

.btn-text-danger {
  color: #d85e35;
}
</style>

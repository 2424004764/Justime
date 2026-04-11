<template>
  <view class="page">
    <!-- 计时显示 -->
    <view class="timer-section">
      <view class="timer-display-wrap">
        <text class="timer-display">{{ displayTime }}</text><text class="timer-ms">.{{ displayMs }}</text>
      </view>
      <text class="timer-label">{{ isRunning ? '计时中...' : (saving ? '保存中...' : (ended ? '已保存' : '准备开始')) }}</text>
    </view>

    <!-- 表单区 -->
    <view class="form">
      <!-- 标题 -->
      <view class="form-item">
        <text class="form-label">标题</text>
        <view class="title-input-wrap">
          <input class="form-input" v-model="form.title" placeholder="上厕所、到公司..."
            @focus="showTags = true" @blur="onTitleBlur" maxlength="50" />
          <view v-if="showTags && tags.length > 0" class="tag-suggestions">
            <view v-for="tag in tags" :key="tag.title" class="tag-item" @tap="selectTag(tag.title)">
              <text class="tag-text">{{ tag.title }}</text>
              <text class="tag-count">{{ tag.count }}次</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 备注 -->
      <view class="form-item">
        <text class="form-label">备注</text>
        <textarea class="form-textarea" v-model="form.note" placeholder="添加备注（选填）"
          maxlength="200" auto-height />
      </view>
    </view>

    <!-- 操作按钮 -->
    <view class="actions">
      <view v-if="!ended" class="btn btn-stop" @tap="stopTimer">
        <text class="btn-text">结束计时</text>
      </view>
      <view v-if="ended && viewMode" class="btn btn-save" :class="{ disabled: !formChanged || saving }" @tap="updateRecord">
        <text class="btn-text">{{ saving ? '保存中...' : '保存修改' }}</text>
      </view>
      <view v-if="ended && viewMode" class="btn btn-delete" @tap="deleteRecord">
        <text class="btn-text btn-text-danger">删除记录</text>
      </view>
      <view v-if="ended && !viewMode" class="btn btn-discard" @tap="discard">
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
        elapsedMs: 0,     // 毫秒
        timer: null,
        form: { title: '', note: '' },
        tags: [],
        showTags: false,
        saving: false,
        viewMode: false,
        recordId: null,
        originalForm: null,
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
      }
    },
    onLoad(options) {
      if (options.id) {
        this.viewMode = true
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
        this.clearTimer()
        this.endedAt = new Date()
        this.elapsedMs = this.endedAt - this.startedAt
        this.isRunning = false
        this.ended = true
        uni.setNavigationBarTitle({ title: '已结束' })
        await this.saveRecord()
      },
      clearTimer() {
        if (this.timer) { clearInterval(this.timer); this.timer = null }
      },
      async loadTags() {
        try {
          const res = await get('/api/tags')
          if (res.code === 0) this.tags = res.data
        } catch (e) {}
      },
      async loadRecord(id) {
        try {
          const res = await get(`/api/records/${id}`)
          if (res.code === 0) {
            this.recordId = res.data.id
            this.form.title = res.data.title || ''
            this.form.note = res.data.note || ''
            this.elapsedMs = res.data.duration * 1000
            this.ended = true
            // 记录原始值用于对比
            this.originalForm = { title: this.form.title, note: this.form.note }
            uni.setNavigationBarTitle({ title: this.form.title || '记录详情' })
          }
        } catch (e) {}
      },
      selectTag(title) {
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
        uni.showModal({
          title: '丢弃记录',
          content: '确定要丢弃这次计时吗？',
          success: ({ confirm }) => { if (confirm) uni.navigateBack() }
        })
      },
      async updateRecord() {
        if (this.saving || !this.formChanged) return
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
        uni.showModal({
          title: '删除记录',
          content: '确定要删除这条记录吗？',
          confirmColor: '#ff3b30',
          success: async ({ confirm }) => {
            if (!confirm) return
            try {
              const res = await del(`/api/records/${this.recordId}`)
              // 删除成功返回 204，无 body
              uni.$emit('recordSaved')
              uni.showToast({ title: '已删除', icon: 'success' })
              setTimeout(() => uni.navigateBack(), 800)
            } catch (e) {}
          }
        })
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

.timer-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 80rpx 0 64rpx;
  background: #fff;
  margin: 0 0 24rpx;
}

.timer-display-wrap {
  display: flex;
  align-items: baseline;
  justify-content: center;
}

.timer-display {
  font-size: 104rpx;
  font-weight: 200;
  color: #1a1a1a;
  font-family: 'Courier New', Courier, monospace;
}

.timer-ms {
  font-size: 50rpx;
  font-weight: 200;
  color: #c0c0c0;
  font-family: 'Courier New', Courier, monospace;
  width: 76rpx;
  display: inline-block;
}

.timer-label {
  margin-top: 14rpx;
  font-size: 24rpx;
  color: #c0c0c0;
  letter-spacing: 2rpx;
}

.form {
  margin: 0 24rpx 20rpx;
  background: #fff;
  border-radius: 16rpx;
  overflow: visible;
}

.form-item {
  display: flex;
  align-items: flex-start;
  padding: 26rpx 28rpx;
  border-bottom: 1rpx solid #f2f2f7;
  &:last-child { border-bottom: none; }
}

.form-label {
  width: 72rpx;
  font-size: 26rpx;
  color: #b0b0b0;
  padding-top: 5rpx;
  flex-shrink: 0;
}

.title-input-wrap {
  flex: 1;
  position: relative;
}

.form-input {
  flex: 1;
  font-size: 28rpx;
  color: #1a1a1a;
  width: 100%;
}

.form-textarea {
  flex: 1;
  font-size: 28rpx;
  color: #1a1a1a;
  width: 100%;
  min-height: 60rpx;
}

.tag-suggestions {
  position: absolute;
  top: 56rpx;
  left: -28rpx;
  right: -28rpx;
  background: #fff;
  border-radius: 14rpx;
  box-shadow: 0 8rpx 40rpx rgba(0,0,0,0.1);
  z-index: 100;
  overflow: hidden;
}

.tag-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 22rpx 28rpx;
  border-bottom: 1rpx solid #f5f5f5;
  &:last-child { border-bottom: none; }
}

.tag-text { font-size: 28rpx; color: #1a1a1a; }
.tag-count { font-size: 22rpx; color: #c0c0c0; }

.location-row {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.location-text {
  flex: 1;
  font-size: 28rpx;
  color: #1a1a1a;
  &.placeholder { color: #c0c0c0; }
}

.location-btn {
  padding: 10rpx 18rpx;
  background: #f2f2f7;
  border-radius: 10rpx;
}
.location-btn-text { font-size: 26rpx; }

.actions {
  padding: 4rpx 24rpx 60rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.btn {
  border-radius: 16rpx;
  padding: 32rpx;
  display: flex;
  justify-content: center;
  align-items: center;
  &.btn-stop {
    background: #3a7bff;
    box-shadow: 0 6rpx 28rpx rgba(58, 123, 255, 0.3);
  }
  &.btn-save {
    background: #3a7bff;
    box-shadow: 0 6rpx 28rpx rgba(58, 123, 255, 0.3);
    &.disabled { opacity: 0.6; }
  }
  &.btn-discard {
    background: #fff;
  }
  &.btn-delete {
    background: #fff;
  }
}

.btn-text {
  font-size: 30rpx;
  font-weight: 600;
  color: #fff;
  letter-spacing: 1rpx;
}

.btn-text-dark { color: #c0c0c0; font-weight: 400; }
.btn-text-danger { color: #ff3b30; font-weight: 400; }
</style>

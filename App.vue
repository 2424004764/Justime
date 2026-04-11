<script>
	import { post, initLoginReady, resolveLogin } from '@/utils/request.js'

	export default {
		onLaunch: function() {
			// 每次启动重新创建登录信号
			initLoginReady()
			const token = uni.getStorageSync('token')
			const exp = this.getTokenExp(token)
			const now = Math.floor(Date.now() / 1000)
			if (!exp || now >= exp) {
				this.wxLogin()
			} else {
				resolveLogin()
			}
		},
		onShow: function() {},
		onHide: function() {},
		methods: {
			getTokenExp(token) {
				if (!token) return null
				try {
					const payload = JSON.parse(atob(token.split('.')[1]))
					return payload.exp || null
				} catch (e) {
					return null
				}
			},
			async wxLogin() {
				try {
					const { code } = await new Promise((resolve, reject) => {
						uni.login({
							provider: 'weixin',
							success: resolve,
							fail: reject
						})
					})
					const res = await post('/api/user/login', { code })
					if (res.code === 0) {
						uni.setStorageSync('token', res.data.token)
						resolveLogin()
						console.log('登录成功')
					} else {
						console.error('登录失败:', res.msg)
					}
				} catch (err) {
					console.error('登录异常:', err)
				}
			}
		}
	}
</script>

<style>
	/*每个页面公共css */
</style>

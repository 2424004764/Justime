const BASE_URL = process.env.NODE_ENV === 'development'
  ? 'http://127.0.0.1:8787'
  : 'https://justime.fologde.com'

// 登录就绪信号，由 App.vue onLaunch 初始化
let _loginReady = null

export function initLoginReady() {
  let resolve
  const promise = new Promise(r => { resolve = r })
  _loginReady = { promise, resolve }
}

export function resolveLogin() {
  _loginReady && _loginReady.resolve()
}

/**
 * 统一网络请求封装
 */
function request(url, method = 'GET', data = {}) {
  return new Promise(async (resolve, reject) => {
    // 登录接口本身不等待，其他接口等登录完成
    if (url !== '/api/user/login' && _loginReady) {
      try { await _loginReady.promise } catch (e) {}
    }

    uni.request({
      url: BASE_URL + url,
      method,
      data,
      header: {
        'Content-Type': 'application/json',
        'Authorization': uni.getStorageSync('token') || ''
      },
      success(res) {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data)
        } else {
          uni.showToast({ title: res.data?.msg || '请求失败', icon: 'none' })
          reject(res)
        }
      },
      fail(err) {
        uni.showToast({ title: '网络异常', icon: 'none' })
        reject(err)
      }
    })
  })
}

export const get = (url, data) => request(url, 'GET', data)
export const post = (url, data) => request(url, 'POST', data)
export const put = (url, data) => request(url, 'PUT', data)
export const patch = (url, data) => request(url, 'PATCH', data)
export const del = (url, data) => request(url, 'DELETE', data)

export default request

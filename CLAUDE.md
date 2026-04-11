# 项目规则

## 技术栈

- 本项目使用 **UniApp** 开发的**微信小程序**
- 前端框架：UniApp (Vue 3)
- 目标平台：微信小程序

## 后端 API

- API 文档地址：D:\dev\cloudflare\workers\justime\openapi.json
- 所有接口请求基于该文档定义进行开发

## 开发规范

- 网络请求统一使用 `utils/request.js` 封装，提供 `get / post / put / del` 方法
- 登录鉴权通过 `uni.login` 获取微信 code，再换取 openid，token 存入 storage
- 页面文件统一放在 `pages/` 目录下，并在 `pages.json` 中注册
- 公共样式写在 `uni.scss`

## 环境变量

- 开发环境：`.env.development`，API 走本地代理 `/api` → `http://127.0.0.1:8787`
- 生产环境：`.env.production`，`VITE_API_BASE_URL` 替换为正式域名
- 变量名统一以 `VITE_` 开头

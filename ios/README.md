# Python 期末题库 — 安装说明（iPhone）

题库已解析并制作成移动端应用，包含 **选择题 569 题、基本操作题 57 题、简单应用题 38 题、综合运用题 19 套**，
支持在线判分、查看参考答案与解析、随机练习、关键词搜索、深色模式，离线可用。

---

## 方式一（推荐，立刻可用）：PWA 添加到主屏幕

无需电脑、无需签名、永久免费。

1. 在 iPhone 上用 **Safari** 打开：

   **https://37rvuc8zltwf6mi47zd.traesite.cn**

2. 点底部 **分享** 按钮（方框向上箭头）→ 选择 **添加到主屏幕** → **添加**。
3. 主屏幕出现「Python题库」图标，点开即全屏 App，无浏览器地址栏，支持离线使用。

> 说明：PWA 是苹果官方支持的网页应用安装方式，体验与原生 App 一致。

---

## 方式二：打包成 .ipa 安装包（需要编译 + 签名）

iOS 的 `.ipa` 必须包含编译后的原生二进制并经过签名才能安装。下面两条路任选其一：

### A. 云端免费编译出 IPA（无需自己的 Mac）

把本项目推送到一个 **免费 GitHub 仓库**，仓库内置了 GitHub Actions 工作流，会在云端 Mac 上自动编译出 `PythonExam.ipa`（同时也会编译出 Android APK）：

1. 将整个 `ExamApp` 文件夹推送到 GitHub（新建 Public 仓库）。
2. 进入仓库的 **Actions** 标签 → 左侧选 **构建移动端安装包 (APK + IPA)** → 点 **Run workflow**。
3. 等待约 3–5 分钟，运行成功后在该次运行页面底部 **Artifacts** 下载 `PythonExam-ipa`（解压得到 `PythonExam.ipa`）。

### B. 自己有 Mac

在 Mac 上安装 Xcode，然后在终端运行：

```bash
cd ios
bash build_ipa.sh
```

生成的 `PythonExam.ipa` 在 `ios/PythonExam/` 下。

### 安装 IPA 到 iPhone（Windows 也可操作）

得到 `PythonExam.ipa` 后：

1. 电脑安装 **Sideloadly**（Windows / Mac 均可，官网 sideloadly.io）。
2. iPhone 用数据线连接电脑，在 Sideloadly 中拖入 `PythonExam.ipa`，输入你的 **免费 Apple ID**，点 Start。
3. 按提示在 iPhone 上 **设置 → 通用 → VPN与设备管理** 信任该开发者证书，即可打开 App。
4. 免费 Apple ID 签名有效期 7 天，到期重签一次即可；付费 Apple 开发者账号（$99/年）有效期 1 年并可上架 App Store。

> 也可在 Mac 上用 Xcode 连接 iPhone 直接运行调试（免 7 天限制，需登录 Apple ID）。

---

## 数据说明

- 题目数据来自上传的 4 份 PDF，已结构化解析为 `app/data/bank.json`，并内嵌到 `app/data.js`，App 完全离线运行。
- 作答进度与设置保存在手机本地（localStorage），不上传服务器。

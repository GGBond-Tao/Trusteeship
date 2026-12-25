# 打包 APK + IPA 安装包 — 操作指南

本项目内置了 **GitHub Actions 云端构建**，一次推送即可同时产出：

- **Android APK**（`app-debug.apk`，debug 自签名，可直接安装到任意安卓手机，无需付费账号）
- **iOS IPA**（`PythonExam.ipa`，未签名，需用 Sideloadly + 免费 Apple ID 签名后安装到 iPhone）

> 为什么不直接在这里给你 .apk / .ipa 文件？
> 当前环境是 Windows：① 没有 Android SDK / JDK 17，无法本地编译 APK；② iOS 必须在 macOS 的 Xcode 里编译、且必须经过 Apple 签名才能安装。
> 所以采用行业通用的“云端编译”方案——把代码推到你的免费 GitHub 仓库，云端 Linux/Mac 机器自动帮你编译，几分钟后下载安装包即可。

---

## 一、推送到 GitHub（只需做一次）

1. 注册/登录 [github.com](https://github.com)（免费）。
2. 新建一个 Public 仓库，例如 `python-exam`（无需勾选 README）。
3. 在本机把 `ExamApp` 整个文件夹推上去。在 `ExamApp` 目录打开 PowerShell：

```powershell
git init
git add .
git commit -m "init: Python exam bank app"
git branch -M main
git remote add origin https://github.com/你的用户名/python-exam.git
git push -u origin main
```

> 若未登录过 git，首次 push 会提示用 GitHub 账号 / Personal Access Token 认证。

---

## 二、云端编译（出 APK + IPA）

1. 打开你的 GitHub 仓库 → 顶部 **Actions** 标签。
2. 左侧工作流列表选 **构建移动端安装包 (APK + IPA)** → 点右上角 **Run workflow** → 选 `main` 分支 → 确认运行。
3. 等待约 3–5 分钟（两个任务并行：`构建 Android APK` 在 Linux、`构建 iOS IPA` 在 Mac）。
4. 运行成功后，点进该次运行，页面最下方 **Artifacts** 处下载：
   - `PythonExam-apk` → 解压得到 **`app-debug.apk`**
   - `PythonExam-ipa` → 解压得到 **`PythonExam.ipa`**

> 每次修改代码后 `git push`，工作流会自动重新编译；也可手动 Run workflow。

---

## 三、安装到手机

### Android（APK 直接装）

把 `app-debug.apk` 传到手机 → 点击安装（允许“未知来源”）→ 打开「Python题库」。

### iOS（IPA 需签名）

1. 电脑装 [Sideloadly](https://sideloadly.io/)（Windows / Mac 均可）。
2. iPhone 连电脑，Sideloadly 拖入 `PythonExam.ipa`，输入 **免费 Apple ID** → Start。
3. iPhone 上 **设置 → 通用 → VPN与设备管理** 信任该证书，即可打开。
4. 免费 ID 签名 7 天有效，到期重签；付费开发者账号（$99/年）1 年有效并可上架 App Store。

---

## 四、立刻可用（无需打包）

如果只是自己手机上用，最省事的方式（免编译、免签名、永久免费）：

- **iPhone**：Safari 打开 `https://37rvuc8zltwf6mi47zd.traesite.cn` → 分享 → 添加到主屏幕。
- **安卓**：Chrome 打开同一网址 → 添加到主屏幕。

---

## 目录结构

```
ExamApp/
├─ app/                      # 移动端 Web 应用（PWA，已部署到公网）
├─ android/PythonExam/       # Android 原生 WebView 工程（Gradle，出 APK）
├─ ios/PythonExam/           # iOS 原生 WebView 工程（XcodeGen，出 IPA）
├─ .github/workflows/
│  └─ build-mobile.yml       # 云端构建工作流（APK + IPA 并行）
├─ gen_android_project.py    # 重新生成 Android 工程（app/ 改动后运行）
├─ gen_ios_project.py        # 重新生成 iOS 工程（app/ 改动后运行）
└─ android/README.md, ios/README.md   # 各端详细说明
```

> 修改 `app/` 后，记得重新运行 `gen_android_project.py` 和 `gen_ios_project.py`，让原生工程里的离线资源同步更新，再推送。

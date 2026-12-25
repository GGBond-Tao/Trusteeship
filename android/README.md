# Python 期末题库 — 安装说明（Android）

题库已解析并制作成移动端应用，包含 **选择题 569 题、基本操作题 57 题、简单应用题 38 题、综合运用题 19 套**，
支持在线判分、查看参考答案与解析、随机练习、关键词搜索、深色模式与模拟期末考试，离线可用。

---

## 方式一（推荐，立刻可用）：PWA / 浏览器

在安卓手机用 **Chrome** 打开：

**https://37rvuc8zltwf6mi47zd.traesite.cn**

点菜单 → **添加到主屏幕**，即可像 App 一样使用（离线可用）。

---

## 方式二：打包成 .apk 安装包

安卓 APK 可直接安装（debug 签名，无需付费账号）。下面两条路任选其一：

### A. 云端免费编译出 APK（无需本机装 Android Studio）

把本项目推送到一个 **免费 GitHub 仓库**，仓库内置了 GitHub Actions 工作流，会在云端自动编译出 `app-debug.apk`：

1. 将整个 `ExamApp` 文件夹推送到 GitHub（新建 Public 仓库）。
2. 进入仓库的 **Actions** 标签 → 左侧选 **构建移动端安装包 (APK + IPA)** → 点 **Run workflow**。
3. 等待约 2–4 分钟，运行成功后在该次运行页面底部 **Artifacts** 下载 `PythonExam-apk`（解压得到 `app-debug.apk`）。

### B. 本机有 Android Studio / 命令行工具

环境要求：**JDK 17**、Android SDK（platform 34、build-tools 34）。

```bash
cd android/PythonExam
gradle assembleDebug        # 或用 Android Studio 打开本目录直接 Build
```

生成的 APK 在：`android/PythonExam/app/build/outputs/apk/debug/app-debug.apk`

### 安装 APK 到安卓手机

1. 把 `app-debug.apk` 传到手机（微信/数据线/网盘均可）。
2. 手机上点击该文件安装。若提示“未知来源”，到 **设置 → 安全** 允许对应来源安装即可。
3. 打开「Python题库」即用。

> 说明：此为 debug 自签名包，仅供自用/测试。若需上架应用商店，需另行用正式签名打包 release 版本。

---

## 数据说明

- 题目数据解析自上传的 4 份 PDF，结构化存于 `app/data/bank.json` 并内嵌到 `app/data.js`，App 完全离线运行。
- 作答进度与设置保存在手机本地（localStorage），不上传服务器。

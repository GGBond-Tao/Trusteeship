# -*- coding: utf-8 -*-
"""Generate the iOS Xcode project (offline WKWebView wrapper) + cloud build workflow."""
import os, shutil, json

ROOT = r"d:\PythonProject\pythonLianxi\ExamApp"
APP = os.path.join(ROOT, "app")
IOS = os.path.join(ROOT, "ios")
PRJ = os.path.join(IOS, "PythonExam")
SRC = os.path.join(PRJ, "PythonExam")

# clean
if os.path.exists(IOS):
    shutil.rmtree(IOS)
os.makedirs(SRC, exist_ok=True)

# 1) Swift sources
app_swift = '''import SwiftUI

@main
struct PythonExamApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
        }
    }
}
'''
content_swift = '''import SwiftUI
import WebKit

struct ContentView: View {
    var body: some View {
        WebView()
            .ignoresSafeArea()
            .statusBar(hidden: false)
    }
}

struct WebView: UIViewRepresentable {
    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.defaultWebpagePreferences.allowsContentJavaScript = true
        let webView = WKWebView(frame: .zero, configuration: config)
        webView.isOpaque = false
        webView.backgroundColor = .systemBackground
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        let url = Bundle.main.url(forResource: "index", withExtension: "html")
            ?? Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web")
        if let url = url {
            webView.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }
        return webView
    }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}
'''
with open(os.path.join(SRC, "PythonExamApp.swift"), "w", encoding="utf-8") as f:
    f.write(app_swift)
with open(os.path.join(SRC, "ContentView.swift"), "w", encoding="utf-8") as f:
    f.write(content_swift)

# 2) Assets.xcassets / AppIcon (single 1024)
asset_dir = os.path.join(SRC, "Assets.xcassets", "AppIcon.appiconset")
os.makedirs(asset_dir, exist_ok=True)
shutil.copy(os.path.join(APP, "icons", "icon-1024.png"), os.path.join(asset_dir, "icon-1024.png"))
with open(os.path.join(asset_dir, "Contents.json"), "w", encoding="utf-8") as f:
    json.dump({"images":[{"filename":"icon-1024.png","idiom":"universal","platform":"ios","size":"1024x1024"}],"info":{"author":"xcode","version":1}}, f, indent=2)

# 3) Copy web assets into web/ (bundled offline)
web_dir = os.path.join(SRC, "web")
os.makedirs(web_dir, exist_ok=True)
for name in ["index.html","style.css","app.js","data.js","manifest.webmanifest","sw.js"]:
    shutil.copy(os.path.join(APP, name), os.path.join(web_dir, name))
shutil.copytree(os.path.join(APP, "icons"), os.path.join(web_dir, "icons"))

# Flatten icons into web root and patch references so the bundle (which flattens
# resource groups) resolves icon paths correctly at runtime.
icons_src = os.path.join(web_dir, "icons")
for fn in os.listdir(icons_src):
    shutil.move(os.path.join(icons_src, fn), os.path.join(web_dir, fn))
os.rmdir(icons_src)
for fn in ["index.html", "manifest.webmanifest", "sw.js"]:
    p = os.path.join(web_dir, fn)
    with open(p, encoding="utf-8") as fh:
        t = fh.read()
    t = t.replace("icons/", "")
    with open(p, "w", encoding="utf-8") as fh:
        fh.write(t)

# 4) XcodeGen project.yml
project_yml = '''name: PythonExam
options:
  bundleIdPrefix: com.pyexam
  deploymentTarget:
    iOS: "14.0"
  createIntermediateGroups: true
settings:
  base:
    PRODUCT_BUNDLE_IDENTIFIER: com.pyexam.PythonExam
    MARKETING_VERSION: "1.0.0"
    CURRENT_PROJECT_VERSION: "1"
    SWIFT_VERSION: "5.0"
    TARGETED_DEVICE_FAMILY: "1,2"
    INFOPLIST_KEY_CFBundleDisplayName: "python复习"
    INFOPLIST_KEY_CFBundleShortVersionString: "1.0.0"
    INFOPLIST_KEY_CFBundleVersion: "1"
    INFOPLIST_KEY_UILaunchScreen_Generation: YES
    INFOPLIST_KEY_UIApplicationSceneManifest_Generation: YES
    INFOPLIST_KEY_UISupportedInterfaceOrientations: UIInterfaceOrientationPortrait
    INFOPLIST_KEY_UIStatusBarStyle: UIStatusBarStyleDefault
    INFOPLIST_KEY_UIRequiresFullScreen: YES
    ASSETCATALOG_COMPILER_APPICON_NAME: AppIcon
    CODE_SIGN_STYLE: Automatic
    CODE_SIGNING_ALLOWED: NO
    CODE_SIGNING_REQUIRED: NO
targets:
  PythonExam:
    type: application
    platform: iOS
    sources:
      - path: PythonExam
'''
with open(os.path.join(PRJ, "project.yml"), "w", encoding="utf-8") as f:
    f.write(project_yml)

# 5) Local Mac build script
build_sh = '''#!/bin/bash
# 在 Mac 上运行：生成 Xcode 工程并导出 IPA（需要安装 Xcode 与 XcodeGen: brew install xcodegen）
set -e
cd "$(dirname "$0")/PythonExam"
xcodegen generate
xcodebuild -project PythonExam.xcodeproj -scheme PythonExam -configuration Release \\
  -derivedDataPath build CODE_SIGNING_ALLOWED=NO build
APP=build/Build/Products/Release-iphoneos/PythonExam.app
rm -rf Payload PythonExam.ipa
mkdir -p Payload
cp -R "$APP" Payload/
zip -r PythonExam.ipa Payload
echo "IPA 已生成: $(pwd)/PythonExam.ipa"
echo "用 Sideloadly（Windows）+ 免费 Apple ID 签名后安装到 iPhone，或用 Xcode/证书签名后发布。"
'''
with open(os.path.join(IOS, "build_ipa.sh"), "w", encoding="utf-8") as f:
    f.write(build_sh)

# 6) GitHub Actions cloud build workflow (at repo root .github/workflows)
wf_dir = os.path.join(ROOT, ".github", "workflows")
os.makedirs(wf_dir, exist_ok=True)
workflow = '''name: 构建 iOS IPA
on:
  workflow_dispatch:
  push:
    paths:
      - "ios/**"
      - ".github/workflows/build-ipa.yml"
jobs:
  build:
    runs-on: macos-14
    steps:
      - uses: actions/checkout@v4
      - name: 安装 XcodeGen
        run: brew install xcodegen
      - name: 生成 Xcode 工程
        working-directory: ios/PythonExam
        run: xcodegen generate
      - name: 编译（免签名）
        working-directory: ios/PythonExam
        run: |
          xcodebuild -project PythonExam.xcodeproj -scheme PythonExam \\
            -configuration Release -derivedDataPath build CODE_SIGNING_ALLOWED=NO build
      - name: 打包 IPA
        working-directory: ios/PythonExam
        run: |
          APP=build/Build/Products/Release-iphoneos/PythonExam.app
          rm -rf Payload PythonExam.ipa
          mkdir -p Payload
          cp -R "$APP" Payload/
          zip -r PythonExam.ipa Payload
      - name: 上传 IPA 制品
        uses: actions/upload-artifact@v4
        with:
          name: PythonExam-ipa
          path: ios/PythonExam/PythonExam.ipa
          retention-days: 30
'''
with open(os.path.join(wf_dir, "build-ipa.yml"), "w", encoding="utf-8") as f:
    f.write(workflow)

# 7) Chinese README
readme = '''# Python 期末题库 — 安装说明（iPhone）

题库已解析并制作成移动端应用，包含 **选择题 569 题、基本操作题 57 题、简单应用题 38 题、综合运用题 19 套**，
支持在线判分、查看参考答案与解析、随机练习、关键词搜索、深色模式，离线可用。

---

## 方式一（推荐，立刻可用）：PWA 添加到主屏幕

无需电脑、无需签名、永久免费。

1. 在 iPhone 上用 **Safari** 打开：

   **https://37rvuc8zltwf6mi47zd.traesite.cn**

2. 点底部 **分享** 按钮（方框向上箭头）→ 选择 **添加到主屏幕** → **添加**。
3. 主屏幕出现「python复习」图标，点开即全屏 App，无浏览器地址栏，支持离线使用。

> 说明：PWA 是苹果官方支持的网页应用安装方式，体验与原生 App 一致。

---

## 方式二：打包成 .ipa 安装包（需要编译 + 签名）

iOS 的 `.ipa` 必须包含编译后的原生二进制并经过签名才能安装。下面两条路任选其一：

### A. 云端免费编译出 IPA（无需自己的 Mac）

把本目录推送到一个 **免费 GitHub 仓库**，仓库内置了 GitHub Actions 工作流，会在云端 Mac 上自动编译出 `PythonExam.ipa`：

1. 将整个 `ExamApp` 文件夹推送到 GitHub（新建 Public 仓库）。
2. 进入仓库的 **Actions** 标签 → 左侧选 **构建 iOS IPA** → 点 **Run workflow**。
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
'''
with open(os.path.join(IOS, "README.md"), "w", encoding="utf-8") as f:
    f.write(readme)

# verify
print("iOS project generated at:", IOS)
for root, dirs, files in os.walk(IOS):
    for fn in files:
        p = os.path.join(root, fn)
        print("  ", os.path.relpath(p, IOS))

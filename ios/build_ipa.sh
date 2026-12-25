#!/bin/bash
# 在 Mac 上运行：生成 Xcode 工程并导出 IPA（需要安装 Xcode 与 XcodeGen: brew install xcodegen）
set -e
cd "$(dirname "$0")/PythonExam"
xcodegen generate
xcodebuild -project PythonExam.xcodeproj -scheme PythonExam -configuration Release \
  -derivedDataPath build CODE_SIGNING_ALLOWED=NO build
APP=build/Build/Products/Release-iphoneos/PythonExam.app
rm -rf Payload PythonExam.ipa
mkdir -p Payload
cp -R "$APP" Payload/
zip -r PythonExam.ipa Payload
echo "IPA 已生成: $(pwd)/PythonExam.ipa"
echo "用 Sideloadly（Windows）+ 免费 Apple ID 签名后安装到 iPhone，或用 Xcode/证书签名后发布。"

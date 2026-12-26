#!/bin/bash
# One-shot IPA builder for a cloud Mac. Admin/root access is NOT required.
# Usage:  export GH_TOKEN='<GitHub PAT with repo scope>'  &&  bash build_ipa_mac.sh
# Builds PythonExam.app (unsigned) and pushes PythonExam.ipa to the GitHub `dist` branch.
set -e

REPO_ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$REPO_ROOT"
export PATH="$HOME/.local/bin:$PATH"

: "${GH_TOKEN:?ERROR: set GH_TOKEN first  ->  export GH_TOKEN='ghp_...'}"
export GH_TOKEN

echo "==> Toolchain check"
xcodebuild -version || { echo "ERROR: xcodebuild not found. This Mac must have Xcode installed."; exit 1; }
python3 --version >/dev/null
command -v git >/dev/null
command -v unzip >/dev/null
command -v curl >/dev/null

echo "==> [1/4] Install xcodegen (user-local, no admin needed)"
if ! command -v xcodegen >/dev/null 2>&1; then
  XG_URL=$(python3 - <<'PY'
import urllib.request, json
d = json.loads(urllib.request.urlopen(
    "https://api.github.com/repos/yonaskolb/XcodeGen/releases/latest", timeout=60).read())
print([a["browser_download_url"] for a in d["assets"] if a["name"] == "xcodegen.zip"][0])
PY
)
  echo "    downloading $XG_URL"
  mkdir -p "$HOME/.local/bin"
  curl -fsSL -o /tmp/xcodegen.zip "$XG_URL"
  unzip -o /tmp/xcodegen.zip -d "$HOME/.local/bin"
  chmod +x "$HOME/.local/bin/xcodegen"
fi
xcodegen --version

echo "==> [2/4] Generate Xcode project"
cd "$REPO_ROOT/ios/PythonExam"
xcodegen generate

echo "==> [3/4] Build Release (no code signing)"
xcodebuild -project PythonExam.xcodeproj -scheme PythonExam \
  -configuration Release -derivedDataPath build CODE_SIGNING_ALLOWED=NO build

APP=build/Build/Products/Release-iphoneos/PythonExam.app
echo "==> [4/4] Package Payload -> PythonExam.ipa and push to GitHub"
rm -rf Payload PythonExam.ipa
mkdir -p Payload
cp -R "$APP" Payload/
(cd Payload && zip -r ../PythonExam.ipa .)
ls -lh PythonExam.ipa

# Double insurance: also expose IPA as a CI build artifact (Appcircle reads AC_OUTPUT_DIR).
if [ -n "${AC_OUTPUT_DIR:-}" ] && [ -d "$AC_OUTPUT_DIR" ]; then
  cp PythonExam.ipa "$AC_OUTPUT_DIR/PythonExam.ipa" 2>/dev/null && echo "    copied to AC_OUTPUT_DIR" || true
fi

python3 "$REPO_ROOT/ci/push_ipa_to_github.py" PythonExam.ipa

echo "==> DONE: PythonExam.ipa pushed to the 'dist' branch of GGBond-Tao/Trusteeship."

#!/bin/bash
# One-shot IPA builder for a cloud Mac.
# Usage:  export GH_TOKEN='<your GitHub PAT with repo scope>'  &&  bash build_ipa_mac.sh
# Builds PythonExam.app (unsigned) and pushes PythonExam.ipa to the GitHub `dist` branch.
set -e

REPO_ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$REPO_ROOT"

: "${GH_TOKEN:?ERROR: set GH_TOKEN first  ->  export GH_TOKEN='ghp_...'}"
export GH_TOKEN

echo "==> [1/4] Ensure xcodegen is installed"
if ! command -v xcodegen >/dev/null 2>&1; then
  if ! command -v brew >/dev/null 2>&1; then
    echo "Homebrew not found, installing it first..."
    NONINTERACTIVE=1 /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
    eval "$(/opt/homebrew/bin/brew shellenv 2>/dev/null || /usr/local/bin/brew shellenv 2>/dev/null)"
  fi
  brew install xcodegen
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
python3 "$REPO_ROOT/ci/push_ipa_to_github.py" PythonExam.ipa

echo "==> DONE: PythonExam.ipa pushed to the 'dist' branch of GGBond-Tao/Trusteeship."

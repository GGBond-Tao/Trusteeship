#!/usr/bin/env python3
# Push the built IPA to the GitHub `dist` branch via the Git Data API.
# Requires env GH_TOKEN (a PAT with repo scope). Used by buddy.works CI.
import os, sys, json, base64, urllib.request, urllib.error

TOKEN = os.environ.get("GH_TOKEN")
OWNER, REPO, BRANCH = "GGBond-Tao", "Trusteeship", "dist"
API = "https://api.github.com"
assert TOKEN, "GH_TOKEN environment variable is not set"

ipa_path = sys.argv[1]
with open(ipa_path, "rb") as f:
    data = f.read()

H = {
    "Authorization": "token " + TOKEN,
    "User-Agent": "buddy-ci",
    "Accept": "application/vnd.github+json",
    "Content-Type": "application/json",
}

def req(method, path, body=None):
    b = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(API + path, data=b, headers=H, method=method)
    with urllib.request.urlopen(r, timeout=120) as resp:
        raw = resp.read()
        return json.loads(raw.decode()) if raw else {}

# base tree: existing dist branch if present, else main
try:
    ref = req("GET", "/repos/%s/%s/git/ref/heads/%s" % (OWNER, REPO, BRANCH))
    base = ref["object"]["sha"]
except urllib.error.HTTPError:
    main = req("GET", "/repos/%s/%s/git/ref/heads/main" % (OWNER, REPO))
    base = main["object"]["sha"]

blob = req("POST", "/repos/%s/%s/git/blobs" % (OWNER, REPO),
           {"content": base64.b64encode(data).decode(), "encoding": "base64"})
tree = req("POST", "/repos/%s/%s/git/trees" % (OWNER, REPO), {
    "base_tree": base,
    "tree": [{"path": "PythonExam.ipa", "mode": "100644", "type": "blob", "sha": blob["sha"]}],
})
commit = req("POST", "/repos/%s/%s/git/commits" % (OWNER, REPO), {
    "message": "build: IPA (python复习)",
    "tree": tree["sha"],
    "parents": [base],
})
try:
    req("PATCH", "/repos/%s/%s/git/refs/heads/%s" % (OWNER, REPO, BRANCH), {"sha": commit["sha"]})
except urllib.error.HTTPError:
    req("POST", "/repos/%s/%s/git/refs" % (OWNER, REPO),
        {"ref": "refs/heads/" + BRANCH, "sha": commit["sha"]})

print("pushed IPA to branch '%s' (%s)" % (BRANCH, commit["sha"][:7]))

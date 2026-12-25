# -*- coding: utf-8 -*-
"""生成 Android 原生 WebView 工程（离线加载 app/ 静态资源）。
产物：android/PythonExam/ —— 可由 Gradle 直接 assembleDebug 出 APK。
云端构建见 .github/workflows/build-mobile.yml。
"""
import os, shutil, json
from PIL import Image

ROOT = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(ROOT, "app")
OUT = os.path.join(ROOT, "android", "PythonExam")
APP_SRC = os.path.join(OUT, "app", "src", "main")
PKG_DIR = os.path.join(APP_SRC, "java", "com", "pyexam", "pythonexam")

if os.path.exists(OUT):
    shutil.rmtree(OUT)
os.makedirs(PKG_DIR, exist_ok=True)

# ---- Gradle 配置 ----
with open(os.path.join(OUT, "settings.gradle"), "w", encoding="utf-8") as f:
    f.write("""pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "PythonExam"
include ':app'
""")

with open(os.path.join(OUT, "build.gradle"), "w", encoding="utf-8") as f:
    f.write("""// Top-level build file
plugins {
    id 'com.android.application' version '8.5.2' apply false
}
""")

with open(os.path.join(OUT, "gradle.properties"), "w", encoding="utf-8") as f:
    f.write("""org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
android.nonTransitiveRClass=true
""")

with open(os.path.join(OUT, "app", "build.gradle"), "w", encoding="utf-8") as f:
    f.write("""plugins {
    id 'com.android.application'
}

android {
    namespace 'com.pyexam.pythonexam'
    compileSdk 34

    defaultConfig {
        applicationId "com.pyexam.pythonexam"
        minSdk 21
        targetSdk 34
        versionCode 1
        versionName "1.0.0"
    }

    buildTypes {
        release {
            minifyEnabled false
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
    }
    compileOptions {
        sourceCompatibility JavaVersion.VERSION_17
        targetCompatibility JavaVersion.VERSION_17
    }
}

// 无第三方依赖：WebView 为系统框架组件
""")
os.makedirs(os.path.join(OUT, "app"), exist_ok=True)
open(os.path.join(OUT, "app", "proguard-rules.pro"), "w", encoding="utf-8").close()

# ---- Manifest ----
manifest = '''<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:supportsRtl="true"
        android:usesCleartextTraffic="true"
        android:theme="@style/Theme.PythonExam">
        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:configChanges="orientation|screenSize|keyboardHidden"
            android:screenOrientation="portrait">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>

</manifest>
'''
with open(os.path.join(APP_SRC, "AndroidManifest.xml"), "w", encoding="utf-8") as f:
    f.write(manifest)

# ---- 字符串 / 主题 ----
os.makedirs(os.path.join(APP_SRC, "res", "values"), exist_ok=True)
with open(os.path.join(APP_SRC, "res", "values", "strings.xml"), "w", encoding="utf-8") as f:
    f.write('''<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">Python题库</string>
</resources>
''')
with open(os.path.join(APP_SRC, "res", "values", "themes.xml"), "w", encoding="utf-8") as f:
    f.write('''<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.PythonExam" parent="android:Theme.DeviceDefault.Light.NoActionBar">
        <item name="android:windowNoTitle">true</item>
        <item name="android:windowActionBar">false</item>
        <item name="android:statusBarColor">#1a73e8</item>
        <item name="android:windowBackground">#ffffff</item>
    </style>
</resources>
''')

# ---- 启动图标：从 icon-512 生成各密度 mipmap ----
icon_src = os.path.join(APP, "icons", "icon-512.png")
densities = {"mdpi":48, "hdpi":72, "xhdpi":96, "xxhdpi":144, "xxxhdpi":192}
img = Image.open(icon_src).convert("RGBA")
for d, sz in densities.items():
    d_dir = os.path.join(APP_SRC, "res", "mipmap-" + d)
    os.makedirs(d_dir, exist_ok=True)
    r = img.resize((sz, sz), Image.LANCZOS)
    r.save(os.path.join(d_dir, "ic_launcher.png"))
    r.save(os.path.join(d_dir, "ic_launcher_round.png"))

# ---- MainActivity ----
java = '''package com.pyexam.pythonexam;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.os.Bundle;
import android.view.KeyEvent;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {
    private WebView webView;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        webView = new WebView(this);
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        webView.setWebViewClient(new WebViewClient());
        webView.setWebChromeClient(new WebChromeClient());
        webView.loadUrl("file:///android_asset/web/index.html");
        setContentView(webView);
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK && webView.canGoBack()) {
            webView.goBack();
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    @Override
    protected void onDestroy() {
        if (webView != null) { webView.destroy(); webView = null; }
        super.onDestroy();
    }
}
'''
with open(os.path.join(PKG_DIR, "MainActivity.java"), "w", encoding="utf-8") as f:
    f.write(java)

# ---- 复制 Web 静态资源到 assets/web（保留目录结构，Android assets 不扁平化）----
web_dir = os.path.join(APP_SRC, "assets", "web")
os.makedirs(web_dir, exist_ok=True)
for name in os.listdir(APP):
    src = os.path.join(APP, name)
    dst = os.path.join(web_dir, name)
    if os.path.isdir(src):
        shutil.copytree(src, dst)
    else:
        shutil.copy2(src, dst)

print("Android project generated at:", os.path.join(ROOT, "android"))
for root, dirs, files in os.walk(OUT):
    rel = os.path.relpath(root, OUT)
    for fn in files:
        if rel == ".":
            print("  " + fn)
        else:
            print("  " + rel.replace("\\", "/") + "/" + fn)

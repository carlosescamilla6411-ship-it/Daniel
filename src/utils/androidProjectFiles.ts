import type { AppProject } from '../types/studio';

export function sanitizeIdentifier(value: string): string {
  const cleaned = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_]/g, '');
  return cleaned || 'AppItem';
}

function toPascalCase(value: string): string {
  return (
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .split(/[^a-zA-Z0-9]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join('') || 'Screen'
  );
}

function escapeKotlin(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, ' ');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function sanitizePackageName(pkg: string): string {
  const parts = (pkg || 'com.androforge.app')
    .toLowerCase()
    .split('.')
    .map((p) => p.replace(/[^a-z0-9_]/g, ''))
    .filter(Boolean);
  if (parts.length < 2) return 'com.androforge.app';
  return parts.join('.');
}

export function generateKotlinCode(project: AppProject): string {
  const pkg = sanitizePackageName(project.packageName);
  const screensLiteral = project.screens
    .map((s) => {
      const widgetsLiteral = s.widgets
        .filter((w) => w.visible)
        .map(
          (w) =>
            `        WidgetItem(type = "${escapeKotlin(w.type)}", title = "${escapeKotlin(w.title || w.label)}", subtitle = "${escapeKotlin(w.subtitle || '')}")`
        )
        .join(',\n');
      return `    ScreenModel(
        id = "${escapeKotlin(s.id)}",
        name = "${escapeKotlin(s.name)}",
        widgets = listOf(
${widgetsLiteral}
        )
    )`;
    })
    .join(',\n');

  const dbRowsLiteral = (project.databaseTables[0]?.rows || [])
    .map((row) => {
      const summary = Object.entries(row.values)
        .map(([k, v]) => `${k}: ${v}`)
        .join(' · ');
      return `    "${escapeKotlin(summary)}"`;
    })
    .join(',\n');

  const jniBlock = project.ndkConfig.enabled
    ? `object NativeBridge {
    private var loaded = false

    init {
        try {
            System.loadLibrary("androforge_native")
            loaded = true
        } catch (_: UnsatisfiedLinkError) {
            loaded = false
        }
    }

${(project.ndkConfig.jniExports.length > 0 ? project.ndkConfig.jniExports : ['nativeStartVulkanCapture'])
  .map((fn) => `    external fun ${sanitizeIdentifier(fn)}(): Int`)
  .join('\n')}

    fun safeInvokePrimary(): Int = if (loaded) ${sanitizeIdentifier(project.ndkConfig.jniExports[0] || 'nativeStartVulkanCapture')}() else 0
}`
    : `object NativeBridge {
    fun safeInvokePrimary(): Int = 0
}`;

  return `package ${pkg}

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

data class WidgetItem(val type: String, val title: String, val subtitle: String)
data class ScreenModel(val id: String, val name: String, val widgets: List<WidgetItem>)

${jniBlock}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(
                colorScheme = darkColorScheme(
                    primary = Color(0xFF10B981),
                    background = Color(0xFF090D14),
                    surface = Color(0xFF111827)
                )
            ) {
                AndroForgeAppRoot()
            }
        }
    }
}

@Composable
fun AndroForgeAppRoot() {
    val screens = remember {
        listOf(
${screensLiteral}
        )
    }
    var selectedTab by remember { mutableIntStateOf(0) }
    var liveScore by remember { mutableIntStateOf(1250) }
    var isLive by remember { mutableStateOf(${project.liveConfig.isBroadcasting ? 'true' : 'false'}) }
    val dbRecords = remember {
        mutableStateListOf(
${dbRowsLiteral || '            "Registro inicial · Activo"'}
        )
    }

    Scaffold(
        containerColor = Color(0xFF090D14),
        bottomBar = {
            NavigationBar(containerColor = Color(0xFF0D131F)) {
                screens.forEachIndexed { index, screen ->
                    NavigationBarItem(
                        selected = selectedTab == index,
                        onClick = { selectedTab = index },
                        icon = { Text(screen.name.take(2).uppercase(), fontWeight = FontWeight.Bold) },
                        label = { Text(screen.name, maxLines = 1) }
                    )
                }
            }
        }
    ) { innerPadding ->
        val current = screens[selectedTab.coerceIn(0, (screens.size - 1).coerceAtLeast(0))]
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            items(current.widgets) { widget ->
                Card(
                    colors = CardDefaults.cardColors(containerColor = Color(0xFF111827)),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text(
                            text = widget.title,
                            color = Color.White,
                            fontSize = 16.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                        if (widget.subtitle.isNotBlank()) {
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = widget.subtitle,
                                color = Color(0xFF94A3B8),
                                fontSize = 13.sp
                            )
                        }
                        when (widget.type) {
                            "button" -> {
                                Spacer(modifier = Modifier.height(10.dp))
                                Button(
                                    onClick = {
                                        val nativeResult = NativeBridge.safeInvokePrimary()
                                        liveScore += 100 + nativeResult
                                        dbRecords.add(0, "Acción ejecutada · Puntaje \$liveScore")
                                    },
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Text(widget.title)
                                }
                            }
                            "live_stage", "tik_feed" -> {
                                Spacer(modifier = Modifier.height(10.dp))
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Text(
                                        text = if (isLive) "EN VIVO · ${escapeKotlin(project.liveConfig.resolution)}" else "Señal en pausa",
                                        color = if (isLive) Color(0xFFF43F5E) else Color(0xFF94A3B8),
                                        fontWeight = FontWeight.Bold
                                    )
                                    Button(onClick = { isLive = !isLive }) {
                                        Text(if (isLive) "Detener" else "Transmitir")
                                    }
                                }
                            }
                            "game_hud" -> {
                                Spacer(modifier = Modifier.height(10.dp))
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Button(onClick = { liveScore += 50 }) { Text("Acción A (+50)") }
                                    Button(onClick = {
                                        NativeBridge.safeInvokePrimary()
                                        liveScore += 250
                                    }) { Text("Turbo NDK (+250)") }
                                }
                            }
                            "db_list" -> {
                                Spacer(modifier = Modifier.height(8.dp))
                                dbRecords.take(6).forEach { row ->
                                    Text(
                                        text = "• \$row",
                                        color = Color(0xFFCBD5E1),
                                        fontSize = 12.sp,
                                        modifier = Modifier.padding(vertical = 2.dp)
                                    )
                                }
                            }
                            "metrics_row" -> {
                                Spacer(modifier = Modifier.height(6.dp))
                                Text(
                                    text = "Puntaje: \$liveScore · Registros: \${dbRecords.size}",
                                    color = Color(0xFF34D399),
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
`;
}

export function generateCppNdkCode(project: AppProject): string {
  const pkgPath = sanitizePackageName(project.packageName).replace(/\./g, '_');
  const activeAbis = Object.entries(project.ndkConfig.abis)
    .filter(([, enabled]) => enabled)
    .map(([abi]) => abi)
    .join(', ');

  const functions = (
    project.ndkConfig.jniExports.length > 0
      ? project.ndkConfig.jniExports
      : ['nativeStartVulkanCapture']
  )
    .map(
      (fn) => `extern "C" JNIEXPORT jint JNICALL
Java_${pkgPath}_NativeBridge_${sanitizeIdentifier(fn)}(JNIEnv* env, jobject thiz) {
    (void)env;
    (void)thiz;
    LOGI("Ejecutando módulo nativo ${sanitizeIdentifier(fn)} (${project.ndkConfig.graphicsApi})");
    return 1;
}`
    )
    .join('\n\n');

  return `#include <jni.h>
#include <android/log.h>
#include <cstdint>

#define LOG_TAG "AndroForgeNDK"
#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, LOG_TAG, __VA_ARGS__)

/*
 * Android NDK ${project.ndkConfig.ndkVersion} | Estándar: ${project.ndkConfig.cppStandard}
 * ABIs habilitadas: ${activeAbis || 'arm64-v8a'}
 * Gráficos: ${project.ndkConfig.graphicsApi} | Audio: ${project.ndkConfig.audioEngine}
 */

struct LiveFrameBuffer {
    uint32_t width = ${project.liveConfig.resolution.startsWith('1440') ? 1440 : project.liveConfig.resolution.startsWith('1080') ? 1080 : 720};
    uint32_t height = ${project.liveConfig.resolution.startsWith('1440') ? 2560 : project.liveConfig.resolution.startsWith('1080') ? 1920 : 1280};
    uint32_t targetFps = ${project.liveConfig.resolution.includes('120') ? 120 : 60};
};

${functions}
`;
}

export function generateCMakeLists(project: AppProject): string {
  const stdNum = project.ndkConfig.cppStandard.replace('C++', '') || '20';
  return `cmake_minimum_required(VERSION 3.22.1)
project("${sanitizeIdentifier(project.name)}_native")

set(CMAKE_CXX_STANDARD ${stdNum})
set(CMAKE_CXX_STANDARD_REQUIRED ON)

add_library(androforge_native SHARED
    native_engine.cpp
)

find_library(log-lib log)
find_library(android-lib android)

target_link_libraries(androforge_native
    \${log-lib}
    \${android-lib}
)
`;
}

export function generateRootBuildGradle(): string {
  return `plugins {
    id("com.android.application") version "8.7.3" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
    id("org.jetbrains.kotlin.plugin.compose") version "2.0.21" apply false
}
`;
}

export function generateSettingsGradle(project: AppProject): string {
  return `pluginManagement {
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
rootProject.name = "${escapeKotlin(project.name)}"
include(":app")
`;
}

export function generateGradleProperties(): string {
  return `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
android.enableJetifier=false
kotlin.code.style=official
`;
}

export function generateAppBuildGradle(project: AppProject): string {
  const pkg = sanitizePackageName(project.packageName);
  const abis = Object.entries(project.ndkConfig.abis)
    .filter(([, v]) => v)
    .map(([k]) => `"${k}"`)
    .join(', ');

  const optionalDeps: string[] = [];
  if (project.sdkConfig.modules.cameraX) {
    optionalDeps.push(`    implementation("androidx.camera:camera-camera2:1.4.1")`);
    optionalDeps.push(`    implementation("androidx.camera:camera-lifecycle:1.4.1")`);
  }
  if (project.sdkConfig.modules.media3ExoPlayer) {
    optionalDeps.push(`    implementation("androidx.media3:media3-exoplayer:1.5.1")`);
  }
  if (project.sdkConfig.modules.roomDatabase) {
    optionalDeps.push(`    implementation("androidx.room:room-ktx:2.6.1")`);
  }
  if (project.sdkConfig.modules.playBilling) {
    optionalDeps.push(`    implementation("com.android.billingclient:billing-ktx:7.1.1")`);
  }
  if (project.sdkConfig.modules.workManager) {
    optionalDeps.push(`    implementation("androidx.work:work-runtime-ktx:2.10.0")`);
  }

  return `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "${pkg}"
    compileSdk = ${project.sdkConfig.compileSdk}
    ${project.ndkConfig.enabled ? `ndkVersion = "${project.ndkConfig.ndkVersion}"` : ''}

    defaultConfig {
        applicationId = "${pkg}"
        minSdk = ${project.sdkConfig.minSdk}
        targetSdk = ${project.sdkConfig.targetSdk}
        versionCode = 1
        versionName = "1.0.0"
        ${project.ndkConfig.enabled ? `ndk { abiFilters += listOf(${abis || '"arm64-v8a"'}) }` : ''}
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
    }
    ${
      project.ndkConfig.enabled
        ? `
    externalNativeBuild {
        cmake {
            path = file("src/main/cpp/CMakeLists.txt")
            version = "3.22.1"
        }
    }`
        : ''
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.10.01")
    implementation(composeBom)
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
${optionalDeps.join('\n')}
}
`;
}

export function generateAndroidManifest(project: AppProject): string {
  const permissionsXml = project.sdkConfig.permissions
    .filter((p) => p.enabled)
    .map((p) => `    <uses-permission android:name="${p.id}" />`)
    .join('\n');

  return `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
${permissionsXml}

    <application
        android:allowBackup="true"
        android:hardwareAccelerated="true"
        android:label="@string/app_name"
        android:theme="@style/Theme.AndroForge">
        <activity
            android:name=".MainActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`;
}

export function generateGradleAndManifest(project: AppProject): string {
  return `// ===== app/build.gradle.kts =====
${generateAppBuildGradle(project)}

<!-- ===== app/src/main/AndroidManifest.xml ===== -->
${generateAndroidManifest(project)}`;
}

export function generateGitHubApkWorkflow(project: AppProject): string {
  const ndkStep = project.ndkConfig.enabled
    ? `      - name: Instalar Android SDK, CMake y NDK ${project.ndkConfig.ndkVersion}
        run: |
          yes | sdkmanager --licenses || true
          sdkmanager "platforms;android-${project.sdkConfig.compileSdk}" "build-tools;35.0.0" "ndk;${project.ndkConfig.ndkVersion}" "cmake;3.22.1"`
    : `      - name: Instalar Android SDK API ${project.sdkConfig.compileSdk}
        run: |
          yes | sdkmanager --licenses || true
          sdkmanager "platforms;android-${project.sdkConfig.compileSdk}" "build-tools;35.0.0"`;

  return `name: Compilar APK Real (Java + Gradle + Android SDK + NDK)

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build-android-apk:
    runs-on: ubuntu-latest

    steps:
      - name: Descargar código del proyecto
        uses: actions/checkout@v4

      - name: Instalar Java JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 17

      - name: Configurar Android SDK
        uses: android-actions/setup-android@v3

${ndkStep}

      - name: Instalar Gradle 8.10 y compilar APK final
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: 8.10.2

      - name: Generar APK instalable (Debug)
        working-directory: android-sdk
        run: gradle assembleDebug --no-daemon

      - name: Publicar APK descargable
        uses: actions/upload-artifact@v4
        with:
          name: androforge-apk
          path: android-sdk/app/build/outputs/apk/debug/*.apk
`;
}

export function generateLocalBuildScriptSh(project: AppProject): string {
  return `#!/usr/bin/env bash
set -e
echo "Compilando APK real para ${project.name} con Java + Gradle + Android SDK/NDK..."
cd "$(dirname "$0")/../android-sdk"
gradle assembleDebug
echo ""
echo "APK generado en: android-sdk/app/build/outputs/apk/debug/app-debug.apk"
`;
}

export function generateLocalBuildScriptBat(project: AppProject): string {
  return `@echo off
echo Compilando APK real para ${project.name} con Java + Gradle + Android SDK/NDK...
cd /d "%~dp0..\\android-sdk"
gradle assembleDebug
echo.
echo APK generado en: android-sdk\\app\\build\\outputs\\apk\\debug\\app-debug.apk
pause
`;
}

export function generateBuildReadme(project: AppProject): string {
  return `# Cómo generar tu APK real de ${project.name}

Este paquete incluye el proyecto completo Android Gradle + NDK C++ y compilación automática en la nube.

## Opción 1 · Compilación automática directa desde AndroForge IA
Configura en **Settings > Secrets**:
- \`GITHUB_TOKEN\` (token personal de GitHub con permisos \`repo\` y \`workflow\`)
- \`GITHUB_OWNER\` (tu usuario de GitHub)
- \`GITHUB_REPO\` (nombre de un repositorio vacío en tu GitHub)

Una vez configurado, cada vez que pidas una app en **Creador IA**, AndroForge compilará y te entregará el archivo \`.apk\` real automáticamente en pantalla.

## Opción 2 · Compilar en tu PC (Java + Gradle + Android SDK/NDK)
- Windows: ejecuta \`scripts/build-apk.bat\`
- Linux/macOS: ejecuta \`bash scripts/build-apk.sh\`
`;
}

export function generateCSharpCode(project: AppProject): string {
  const ns = toPascalCase(project.name);
  const models = project.databaseTables
    .map((table) => {
      const props = table.columns
        .map((col) => {
          const csType =
            col.type === 'numero'
              ? 'double'
              : col.type === 'booleano'
                ? 'bool'
                : 'string';
          return `    public ${csType} ${toPascalCase(col.name)} { get; set; }${csType === 'string' ? ' = string.Empty;' : ''}`;
        })
        .join('\n');
      return `public sealed class ${toPascalCase(table.name)}Record
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
${props}
}`;
    })
    .join('\n\n');

  const flowMethods = project.logicFlows
    .map(
      (flow) => `    public void ${toPascalCase(flow.name)}()
    {
${flow.actions
  .map(
    (a) =>
      `        Console.WriteLine("Acción visual ejecutada: ${a.type} ${escapeKotlin(a.message || a.giftName || a.ndkFunction || '')}");`
  )
  .join('\n')}
    }`
    )
    .join('\n\n');

  return `using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;

namespace ${ns}.AndroidApp;

public sealed class LiveGameController
{
    public string StreamTitle { get; set; } = "${escapeKotlin(project.liveConfig.streamTitle)}";
    public string Protocol { get; set; } = "${escapeKotlin(project.liveConfig.protocol)}";
    public string Resolution { get; set; } = "${escapeKotlin(project.liveConfig.resolution)}";
    public int BitrateKbps { get; set; } = ${project.liveConfig.bitrateKbps};

${project.ndkConfig.enabled ? `    [DllImport("androforge_native")]\n    private static extern int nativeStartVulkanCapture();\n` : ''}
${flowMethods}
}

${models}
`;
}

export function generateDartCode(project: AppProject): string {
  const appClass = `${toPascalCase(project.name)}App`;
  const tableClasses = project.databaseTables
    .map((table) => {
      const fields = table.columns
        .map((c) => {
          const dartType =
            c.type === 'numero' ? 'num' : c.type === 'booleano' ? 'bool' : 'String';
          return `  final ${dartType} ${sanitizeIdentifier(c.name)};`;
        })
        .join('\n');
      const params = table.columns
        .map((c) => `required this.${sanitizeIdentifier(c.name)},`)
        .join(' ');
      return `class ${toPascalCase(table.name)}Model {
${fields}
  const ${toPascalCase(table.name)}Model({${params}});
}`;
    })
    .join('\n\n');

  return `import 'package:flutter/material.dart';

void main() => runApp(const ${appClass}());

class ${appClass} extends StatelessWidget {
  const ${appClass}({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: '${escapeKotlin(project.name)}',
      debugShowCheckedModeBanner: false,
      theme: ThemeData.dark(useMaterial3: true).copyWith(
        scaffoldBackgroundColor: const Color(0xFF090D14),
        colorScheme: const ColorScheme.dark(primary: Color(0xFF10B981)),
      ),
      home: const StudioHomePage(),
    );
  }
}

class StudioHomePage extends StatefulWidget {
  const StudioHomePage({super.key});

  @override
  State<StudioHomePage> createState() => _StudioHomePageState();
}

class _StudioHomePageState extends State<StudioHomePage> {
  int _selectedScreen = 0;
  final List<String> _routes = [${project.screens.map((s) => `'${escapeKotlin(s.name)}'`).join(', ')}];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(_routes[_selectedScreen])),
      body: Center(
        child: Text(
          'Live: ${escapeKotlin(project.liveConfig.streamTitle)} (${project.liveConfig.resolution})',
          textAlign: TextAlign.center,
        ),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _selectedScreen,
        onDestinationSelected: (i) => setState(() => _selectedScreen = i),
        destinations: _routes
            .map((r) => NavigationDestination(icon: const Icon(Icons.layers), label: r))
            .toList(),
      ),
    );
  }
}

${tableClasses}
`;
}

export function generateDatabaseSql(project: AppProject): string {
  return project.databaseTables
    .map((table) => {
      const cols = table.columns
        .map((c) => {
          const sqlType =
            c.type === 'numero'
              ? 'REAL'
              : c.type === 'booleano'
                ? 'INTEGER'
                : 'TEXT';
          return `  ${sanitizeIdentifier(c.name)} ${sqlType}${c.required ? ' NOT NULL' : ''}`;
        })
        .join(',\n');

      const inserts = table.rows
        .map((row) => {
          const colNames = table.columns.map((c) => sanitizeIdentifier(c.name)).join(', ');
          const vals = table.columns
            .map((c) => {
              const raw = row.values[c.name];
              if (c.type === 'numero') return Number(raw ?? 0);
              if (c.type === 'booleano') return raw ? 1 : 0;
              return `'${String(raw ?? '').replace(/'/g, "''")}'`;
            })
            .join(', ');
          return `INSERT INTO ${sanitizeIdentifier(table.name)} (${colNames}) VALUES (${vals});`;
        })
        .join('\n');

      return `-- Tabla visual: ${table.name} (${table.description})
CREATE TABLE IF NOT EXISTS ${sanitizeIdentifier(table.name)} (
  id TEXT PRIMARY KEY,
${cols}
);
${inserts}`;
    })
    .join('\n\n');
}

export function buildAndroidGradleFileMap(project: AppProject): Record<string, string> {
  const pkgPath = sanitizePackageName(project.packageName).replace(/\./g, '/');
  const files: Record<string, string> = {
    'README_COMPILAR_APK.md': generateBuildReadme(project),
    'android-sdk/settings.gradle.kts': generateSettingsGradle(project),
    'android-sdk/build.gradle.kts': generateRootBuildGradle(),
    'android-sdk/gradle.properties': generateGradleProperties(),
    'android-sdk/app/build.gradle.kts': generateAppBuildGradle(project),
    'android-sdk/app/proguard-rules.pro': '# Reglas ProGuard generadas por AndroForge Studio\n',
    'android-sdk/app/src/main/AndroidManifest.xml': generateAndroidManifest(project),
    [`android-sdk/app/src/main/java/${pkgPath}/MainActivity.kt`]: generateKotlinCode(project),
    'android-sdk/app/src/main/res/values/strings.xml': `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <string name="app_name">${escapeXml(project.name)}</string>\n</resources>\n`,
    'android-sdk/app/src/main/res/values/themes.xml': `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <style name="Theme.AndroForge" parent="android:Theme.Material.NoActionBar" />\n</resources>\n`,
    '.github/workflows/build-apk.yml': generateGitHubApkWorkflow(project),
  };

  if (project.ndkConfig.enabled) {
    files['android-sdk/app/src/main/cpp/native_engine.cpp'] = generateCppNdkCode(project);
    files['android-sdk/app/src/main/cpp/CMakeLists.txt'] = generateCMakeLists(project);
  }

  return files;
}

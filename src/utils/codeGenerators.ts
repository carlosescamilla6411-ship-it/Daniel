import JSZip from 'jszip';
import type { AppProject } from '../types/studio';
import {
  buildAndroidGradleFileMap,
  generateCMakeLists,
  generateCppNdkCode,
  generateCSharpCode,
  generateDartCode,
  generateDatabaseSql,
  generateGitHubApkWorkflow,
  generateGradleAndManifest,
  generateKotlinCode,
  generateLocalBuildScriptBat,
  generateLocalBuildScriptSh,
  sanitizeIdentifier,
} from './androidProjectFiles';

export {
  buildAndroidGradleFileMap,
  generateCMakeLists,
  generateCppNdkCode,
  generateCSharpCode,
  generateDartCode,
  generateDatabaseSql,
  generateGitHubApkWorkflow,
  generateGradleAndManifest,
  generateKotlinCode,
};

export async function exportProjectZip(
  project: AppProject,
  selected: {
    kotlin: boolean;
    cpp_ndk: boolean;
    csharp: boolean;
    dart: boolean;
    database: boolean;
    cloudApkBuilder?: boolean;
  }
): Promise<void> {
  const zip = new JSZip();
  const slug = sanitizeIdentifier(project.name).toLowerCase();

  zip.file('project_blueprint.json', JSON.stringify(project, null, 2));

  const androidFiles = buildAndroidGradleFileMap(project);
  Object.entries(androidFiles).forEach(([filePath, content]) => {
    if (filePath.startsWith('.github/') && selected.cloudApkBuilder === false) return;
    if (filePath.includes('/cpp/') && !selected.cpp_ndk) return;
    if (filePath.startsWith('android-sdk/') && !selected.kotlin && !filePath.includes('/cpp/')) {
      return;
    }
    zip.file(filePath, content);
  });

  if (selected.kotlin) {
    zip.file('scripts/build-apk.sh', generateLocalBuildScriptSh(project));
    zip.file('scripts/build-apk.bat', generateLocalBuildScriptBat(project));
  }

  if (selected.csharp) {
    zip.file('csharp-maui-unity/LiveGameController.cs', generateCSharpCode(project));
  }

  if (selected.dart) {
    zip.file('flutter-dart/lib/main.dart', generateDartCode(project));
  }

  if (selected.database) {
    zip.file('database/schema_and_seed.sql', generateDatabaseSql(project));
    zip.file('database/collections.json', JSON.stringify(project.databaseTables, null, 2));
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}-android-apk-ready.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

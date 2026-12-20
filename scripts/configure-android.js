/* =========================================================
   Configura permissões (Câmera e GPS), cores do tema Android,
   versionCode automático e assinatura Release fixa no Gradle
   ========================================================= */

const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const manifestPath = path.join(rootDir, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
const colorsPath = path.join(rootDir, 'android', 'app', 'src', 'main', 'res', 'values', 'colors.xml');
const buildGradlePath = path.join(rootDir, 'android', 'app', 'build.gradle');
const keystorePath = path.join(rootDir, 'android', 'app', 'release-keystore.p12');

// 1. Permissões de Câmera e GPS
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');

  const permissions = [
    'android.permission.CAMERA',
    'android.permission.ACCESS_COARSE_LOCATION',
    'android.permission.ACCESS_FINE_LOCATION'
  ];

  const missingPerms = permissions
    .filter((perm) => !manifest.includes(perm))
    .map((perm) => `    <uses-permission android:name="${perm}" />`);

  if (missingPerms.length > 0) {
    manifest = manifest.replace(
      '</manifest>',
      `${missingPerms.join('\n')}\n    <uses-feature android:name="android.hardware.camera" android:required="false" />\n    <uses-feature android:name="android.hardware.location.gps" android:required="false" />\n</manifest>`
    );
    fs.writeFileSync(manifestPath, manifest, 'utf8');
    console.log('[configure-android] Permissões de câmera e GPS adicionadas.');
  }
}

// 2. Cores do tema Android (FaunaLog Escola)
fs.mkdirSync(path.dirname(colorsPath), { recursive: true });
const colorsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="colorPrimary">#0D6B56</color>
    <color name="colorPrimaryDark">#094F3F</color>
    <color name="colorAccent">#D9A043</color>
</resources>
`;
fs.writeFileSync(colorsPath, colorsXml, 'utf8');
console.log('[configure-android] Cores do tema escolar atualizadas (#0D6B56).');

// 3. versionCode automático + assinatura Release fixa (se keystore presente)
if (fs.existsSync(buildGradlePath)) {
  let gradle = fs.readFileSync(buildGradlePath, 'utf8');

  const verCode = parseInt(process.env.APP_VERSION_CODE || '', 10);
  const verName = (process.env.APP_VERSION_NAME || '').trim();

  if (!isNaN(verCode) && verCode > 0) {
    gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${verCode}`);
    console.log(`[configure-android] versionCode definido para ${verCode}`);
  }
  if (verName) {
    gradle = gradle.replace(/versionName\s+"[^"]+"/, `versionName "${verName}"`);
    console.log(`[configure-android] versionName definido para ${verName}`);
  }

  if (fs.existsSync(keystorePath) && !gradle.includes('signingConfigs')) {
    const signingAndBuildTypes = `signingConfigs {
        release {
            storeFile file("release-keystore.p12")
            storeType "PKCS12"
            storePassword System.getenv("KEYSTORE_PASSWORD")?.trim()
            keyAlias (System.getenv("KEY_ALIAS")?.trim() ?: "faunalog")
            keyPassword (System.getenv("KEY_PASSWORD")?.trim() ?: System.getenv("KEYSTORE_PASSWORD")?.trim())
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release`;

    const regex = /buildTypes\s*\{\s*release\s*\{/;
    if (!regex.test(gradle)) {
      throw new Error('[configure-android] Bloco buildTypes { release { nao encontrado no build.gradle!');
    }
    gradle = gradle.replace(regex, signingAndBuildTypes);
    console.log('[configure-android] Assinatura Release fixa (PKCS12) configurada no build.gradle!');
  }

  fs.writeFileSync(buildGradlePath, gradle, 'utf8');
}

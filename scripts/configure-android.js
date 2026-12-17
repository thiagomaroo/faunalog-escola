/* =========================================================
   Configura permissões (Câmera e GPS) e cores do tema Android
   após `npx cap add android`
   ========================================================= */

const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const manifestPath = path.join(rootDir, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
const colorsPath = path.join(rootDir, 'android', 'app', 'src', 'main', 'res', 'values', 'colors.xml');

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
    console.log('[configure-android] Permissões de câmera e GPS adicionadas ao AndroidManifest.xml');
  }
} else {
  console.warn('[configure-android] AndroidManifest.xml não encontrado em:', manifestPath);
}

// Garante cores esmeralda FaunaLog na barra de status / tema Android
fs.mkdirSync(path.dirname(colorsPath), { recursive: true });
const colorsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="colorPrimary">#1B5E43</color>
    <color name="colorPrimaryDark">#144933</color>
    <color name="colorAccent">#C86D3B</color>
</resources>
`;
fs.writeFileSync(colorsPath, colorsXml, 'utf8');
console.log('[configure-android] Cores do tema Android atualizadas (#1B5E43)');

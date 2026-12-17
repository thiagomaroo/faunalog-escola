/* =========================================================
   Prepara a pasta www/ para empacotamento no Capacitor
   (copia apenas os arquivos do web app, sem duplicar no repo)
   ========================================================= */

const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const wwwDir = path.join(rootDir, 'www');

const itemsToCopy = [
  'index.html',
  'styles.css',
  'manifest.json',
  'js',
  'assets'
];

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.copyFileSync(src, dest);
  }
}

if (fs.existsSync(wwwDir)) {
  fs.rmSync(wwwDir, { recursive: true, force: true });
}
fs.mkdirSync(wwwDir, { recursive: true });

for (const item of itemsToCopy) {
  const srcPath = path.join(rootDir, item);
  if (fs.existsSync(srcPath)) {
    copyRecursive(srcPath, path.join(wwwDir, item));
    console.log(`[prepare-www] Copiado: ${item}`);
  }
}

console.log('[prepare-www] Pasta www/ pronta para o Capacitor!');

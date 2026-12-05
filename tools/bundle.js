/**
 * Empaquetador y generador del entregable de distribución /dist (RNF-09, RNF-10)
 * Copia y organiza todos los módulos ES6, activos 3D glTF, iconos SVG, estilos CSS3
 * y el archivo HTML para distribución lista para producción.
 * Proyecto: Simulación y Telemetría de Cohete Orbital Reutilizable (Equipo 9)
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.resolve(rootDir, 'dist');

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

console.log("Generando distribución en /dist (RNF-10)...");

// 1. Limpiar o crear dist
if (fs.existsSync(distDir)) {
  fs.rmSync(distDir, { recursive: true, force: true });
}
fs.mkdirSync(distDir, { recursive: true });

// 2. Copiar index.html adaptado
let indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf-8');
fs.writeFileSync(path.join(distDir, 'index.html'), indexHtml, 'utf-8');

// 3. Copiar src completa (módulos ES6, modelos glTF, iconos SVG, estilos CSS)
copyDirRecursive(path.join(rootDir, 'src'), path.join(distDir, 'src'));
copyDirRecursive(path.join(rootDir, 'data'), path.join(distDir, 'data'));
copyDirRecursive(path.join(rootDir, 'docs'), path.join(distDir, 'docs'));
for (const name of ['manifest.json', 'sw.js', 'proyectos.html']) {
  if (fs.existsSync(path.join(rootDir,name))) fs.copyFileSync(path.join(rootDir,name),path.join(distDir,name));
}

console.log("✓ Entregable de distribución generado exitosamente en /dist");

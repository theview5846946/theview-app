import { build } from 'esbuild';
import { cpSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
rmSync('docs', { recursive: true, force: true });
cpSync('public', 'docs', { recursive: true });
await build({ entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'iife', target: 'safari16', outfile: 'docs/app.js' });
// Einzelne Datei zum Ausprobieren im Demo-Modus
const js = readFileSync('docs/app.js', 'utf8').replaceAll('</script', '<\\/script'), css = readFileSync('public/style.css', 'utf8');
writeFileSync('preview.html', readFileSync('public/index.html', 'utf8')
  .replace(/<link rel="(manifest|apple-touch-icon|icon)".*>\n/g, '')
  .replace(/<link rel="stylesheet".*>/, () => `<style>${css}</style>`)
  .replace('<script src="config.js"></script>', '<script>window.PREVIEW=true</script>')
  .replace('<script src="app.js"></script>', () => `<script>${js}</script>`));

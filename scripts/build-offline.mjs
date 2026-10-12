import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

// Bundle the production assets into one file that works with file:// URLs.
const root = resolve('dist');
let html = await readFile(resolve(root, 'index.html'), 'utf8');
const scriptMatch = html.match(/<script[^>]+src="([^"]+)"[^>]*><\/script>/);
const cssMatch = html.match(/<link[^>]+href="([^"]+\.css)"[^>]*>/);
if (!scriptMatch || !cssMatch) throw new Error('Production assets were not found. Run pnpm build first.');
const js = await readFile(resolve(root, scriptMatch[1]), 'utf8');
const css = await readFile(resolve(root, cssMatch[1]), 'utf8');
html = html.replace(scriptMatch[0], () => `<script type="module">${js.replace(/<\/script/gi, '<\\/script')}</script>`);
html = html.replace(cssMatch[0], () => `<style>${css.replace(/<\/style/gi, '<\\/style')}</style>`);
const favicon = await readFile('public/favicon.svg', 'utf8');
html = html.replace(/href="[^\"]*favicon\.svg"/, `href="data:image/svg+xml;base64,${Buffer.from(favicon).toString('base64')}"`);
await writeFile(resolve(root, 'NEXUS-Abrir.html'), html);
console.log('Ready: dist/NEXUS-Abrir.html (double click, no server required).');

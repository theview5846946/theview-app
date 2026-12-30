// Erzeugt die App-Icons (braucht Playwright).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180" width="100%" height="100%" style="display:block"><rect width="180" height="180" fill="#3b2f58"/><g fill="#d9a066"><circle cx="54" cy="50" r="20"/><circle cx="126" cy="50" r="20"/><circle cx="90" cy="88" r="50"/></g><ellipse cx="90" cy="102" rx="21" ry="16" fill="#f6dfba"/><path d="M62 84q8 7 16 0M102 84q8 7 16 0M90 96v8" fill="none" stroke="#2b2140" stroke-width="4.500" stroke-linecap="round"/><path d="M0 128q90-20 180 0v52H0z" fill="#fbf3e6"/><g><path d="M0 140h45v40H0z" fill="#f08a8a"/><path d="M45 140h45v40H45z" fill="#ffcf70"/><path d="M90 140h45v40H90z" fill="#8fb996"/><path d="M135 140h45v40h-45z" fill="#7d9fd1"/></g></svg>`;
const b = await chromium.launch(), p = await b.newPage();
for (const s of [180, 192, 512]) { await p.setViewportSize({ width: s, height: s }); await p.setContent(`<body style="margin:0">${svg}`); await p.screenshot({ path: `public/icon-${s}.png` }); }
await b.close();

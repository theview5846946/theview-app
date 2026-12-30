// Zwei Geräte gegen die lokalen Firebase-Emulatoren, mit den echten Zugriffsregeln.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
const { chromium } = createRequire(import.meta.url)('playwright');

const PROJECT = 'demo-stofftier', types = { js: 'text/javascript', css: 'text/css', html: 'text/html', png: 'image/png' };
const signUp = async email => (await (await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: 'geheim123' }) })).json()).localId;

test('Abgleich, Offline-Betrieb und Zugriffsschutz', { timeout: 60000 }, async () => {
  const [a, b] = await Promise.all(['a@test.ch', 'b@test.ch', 'fremd@test.ch'].map(signUp));
  const env = await initializeTestEnvironment({ projectId: PROJECT, firestore: { host: '127.0.0.1', port: 8080, rules: readFileSync('firestore.rules', 'utf8').replace('UID_PERSON_1', a).replace('UID_PERSON_2', b) } });
  const server = http.createServer((q, r) => {
    const f = q.url.split('?')[0].slice(1) || 'index.html';
    try {
      const body = f === 'config.js' ? `window.FIREBASE_CONFIG={apiKey:"x",projectId:"${PROJECT}",emulator:true}` : readFileSync(`docs/${f}`);
      r.writeHead(200, { 'content-type': types[f.split('.').pop()] || 'application/json' }).end(body);
    } catch { r.writeHead(404).end(); }
  }).listen(5055);
  const browser = await chromium.launch({ args: ['--no-proxy-server'] });
  const device = async email => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage();
    p.setDefaultTimeout(12000);
    await p.goto('http://127.0.0.1:5055/');
    await p.fill('[name=email]', email); await p.fill('[name=pw]', 'geheim123'); await p.click('.login button');
    return p;
  };
  try {
    const [p1, p2, p3] = await Promise.all(['a@test.ch', 'b@test.ch', 'fremd@test.ch'].map(device));
    await p1.waitForSelector('.empty'); await p2.waitForSelector('.empty');
    await p1.click('.empty button'); await p1.fill('[name=name]', 'Testbär');
    await p1.setInputFiles('[name=file]', 'docs/icon-512.png'); await p1.waitForSelector('#pic img'); await p1.click('form .primary');
    await p2.waitForSelector('.bed img'); // Foto kommt auf dem zweiten Gerät an
    await p2.click('[data-act=accept]'); await p1.waitForSelector('.asleep');
    // Offline: zweites Gerät löscht den Eintrag, der Abgleich folgt danach
    await p2.context().setOffline(true);
    await p2.click('[data-act=pick]'); await p2.click('[data-act=clearnight]'); await p2.waitForSelector('[data-act=accept]');
    assert.equal(await p1.locator('.asleep').count(), 1);
    await p2.context().setOffline(false);
    await p1.waitForSelector('[data-act=accept]', { timeout: 30000 });
    await p1.reload(); await p1.waitForSelector('.bed'); // bleibt angemeldet
    await p3.waitForSelector('#toast.on, .load');
    assert.equal(await p3.locator('.bed, .empty').count(), 0); // Fremde sehen nichts
    const deny = async ctx => assert.rejects(ctx.firestore().collection('plush').get(), /PERMISSION_DENIED|permission/i);
    await deny(env.unauthenticatedContext()); await deny(env.authenticatedContext('fremd'));
  } finally { await browser.close(); server.close(); await env.cleanup(); }
});

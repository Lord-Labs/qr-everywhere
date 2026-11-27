import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyScans, destination, detectFile, vcard } from '../worker/model.mjs';

test('normalizes a web address and rejects schemes and credentials', () => {
  assert.deepEqual(destination('link', { url: 'example.com/menu' }), { url: 'https://example.com/menu' });
  for (const url of ['javascript:alert(1)', 'https://name:password@example.com', 'https://']) {
    assert.throws(() => destination('link', { url }), /valid web address/);
  }
});

test('validates public contact information and escapes vCard punctuation', () => {
  const details = destination('contact', { name: 'Lina; Studio', email: 'lina@example.com', phone: '+20 123 456 7890' });
  assert.match(vcard(details), /FN:Lina\\; Studio\r\n/);
  assert.match(vcard(details), /EMAIL:lina@example.com\r\n/);
  assert.throws(() => destination('contact', { name: 'Lina', email: 'invalid' }), /email/);
});

test('detects uploads by bytes', () => {
  assert.equal(detectFile(new TextEncoder().encode('%PDF-1.7\n')), 'application/pdf');
  assert.equal(detectFile(new TextEncoder().encode('<html>')), null);
});

test('reports seven UTC calendar days and fills missing dates', () => {
  const result = dailyScans([{ day: '2026-11-25', count: 3 }], new Date('2026-11-27T01:30:00Z'));
  assert.equal(result.length, 7);
  assert.deepEqual(result[0], { day: '2026-11-21', count: 0 });
  assert.deepEqual(result[4], { day: '2026-11-25', count: 3 });
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { emailParts, groupCode } from '../../../frontend/src/utils/labels.ts';

test('the header splits an email so the name can outlast the domain', () => {
  assert.deepEqual(emailParts('demo.one@example.test'), [
    'demo.one',
    '@example.test',
  ]);
  assert.deepEqual(emailParts('"a@b"@example.test'), [
    '"a@b"',
    '@example.test',
  ]);
  assert.deepEqual(emailParts('no-domain'), ['no-domain', '']);
});

test('the header shows the same short group code as the group list', () => {
  assert.equal(groupCode('22222222-2222-4222-8222-222222222222'), '22222222');
});

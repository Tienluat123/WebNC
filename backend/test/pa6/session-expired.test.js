import test from 'node:test';
import assert from 'node:assert/strict';
import { problemMessage } from '../../../frontend/src/utils/problemMessage.ts';

test('an expired session is explained in Vietnamese', () => {
  assert.equal(
    problemMessage(401, 'The token is invalid or has expired.'),
    'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.',
  );
});

test('other problems keep the detail from the server', () => {
  assert.equal(problemMessage(409, 'Nhóm đã đủ người.'), 'Nhóm đã đủ người.');
  assert.equal(problemMessage(500), 'Yêu cầu thất bại (500).');
});

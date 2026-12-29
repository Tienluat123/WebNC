import test from 'node:test';
import assert from 'node:assert/strict';
import { accountInitial } from '../../../frontend/src/utils/labels.ts';
import { signOut } from '../../../frontend/src/utils/signOut.ts';

/** @param {{ message: string } | null} error */
const clientWith = (error) => ({ auth: { signOut: async () => ({ error }) } });

test('the account button shows the first letter of the email name', () => {
  assert.equal(accountInitial('demo.one@example.test'), 'D');
  assert.equal(accountInitial('đào@example.test'), 'Đ');
  assert.equal(accountInitial('"a@b"@example.test'), 'A');
  assert.equal(accountInitial('.7up@example.test'), '7');
  assert.equal(accountInitial(null), '?');
  assert.equal(accountInitial('@example.test'), '?');
});

test('signing out reports success only when the session really ended', async () => {
  assert.equal(await signOut(clientWith(null)), true);
  assert.equal(await signOut(clientWith({ message: 'network' })), false);
});

test('a sign-out that throws counts as not signed out', async () => {
  const client = {
    auth: {
      signOut: async () => {
        throw new Error('offline');
      },
    },
  };
  assert.equal(await signOut(client), false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { runCode } from '../../../frontend/src/utils/labels.ts';

test('a run is shown by the first eight characters of its ID', () => {
  assert.equal(runCode('698090f4-f625-489d-a6ea-3ed30a0f706c'), '698090f4');
});

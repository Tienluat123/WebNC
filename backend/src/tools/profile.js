import { parseToolArgs, parseToolResult } from '../contracts/validate.js';

/** The authenticated caller binds the profile source; model arguments stay {}.
 * @param {()=>Promise<import('../contracts/types.ts').Profile>} readProfile */
export function createProfileTool(readProfile) {
  return async (args) => {
    parseToolArgs('get_profile', args);
    return parseToolResult('get_profile', await readProfile());
  };
}

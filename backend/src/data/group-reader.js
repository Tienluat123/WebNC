import { DataReaderError } from './reader.js';
import { parseSession, parseToolResult } from '../contracts/validate.js';

/** Read membership and caps from the same store used by the Groups API.
 * @param {import('../contracts/types.ts').DataReader} reader
 * @param {{ findGroupById: (id: string) => any }} store
 * @returns {import('../contracts/types.ts').DataReader} */
export function withGroupStore(reader, store) {
  async function getGroup(context) {
    const session = parseSession(context);
    const group = await store.findGroupById(session.groupId);
    if (
      !group ||
      !group.members.some((member) => member.userId === session.userId)
    )
      throw new DataReaderError('GROUP_ACCESS_DENIED');
    return {
      id: group.id,
      totalBudgetVnd: group.totalBudgetVnd,
      members: group.members.map((member) => ({
        userId: member.userId,
        memberRef: member.memberRef,
        capVnd: member.capVnd,
        interests: member.interests ?? [],
        visitedPlaceIds: member.visitedPlaceIds ?? [],
      })),
    };
  }
  return {
    ...reader,
    getGroup,
    async getProfile(session) {
      const group = await getGroup(session);
      return parseToolResult('get_profile', {
        members: group.members.map(
          ({ memberRef, interests, visitedPlaceIds }) => ({
            memberRef,
            interests,
            visitedPlaceIds,
          }),
        ),
      });
    },
  };
}

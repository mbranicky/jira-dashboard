import test from 'node:test';
import assert from 'node:assert/strict';
import { createBoardReader } from '../server/board-refresh';
import { connectionSchema, type Board } from '../shared/contracts';

const board: Board = {
  site: 'https://example.atlassian.net',
  boardId: 1,
  name: 'Team',
  checkedAt: new Date().toISOString(),
  user: { displayName: 'Tester' },
  columns: [],
  sprints: [],
  selectedSprintId: null,
  issues: [],
};

for (const transport of ['rest', 'mcp', 'twg'] as const) {
  const config = connectionSchema.parse({ transport, boardUrl: board.site + '/boards/1' });
  const unexpected = async (): Promise<Board> => assert.fail('wrong adapter');
  test(
    transport +
      ' shares only overlapping dashboard reads for the same connection, board and sprint',
    async () => {
      let calls = 0;
      const read = createBoardReader({
        rest: unexpected,
        mcp: unexpected,
        twg: unexpected,
        [transport]: async () => {
          calls++;
          return board;
        },
      });
      const [first, second] = await Promise.all([
        read(config, 'a', 1),
        read(config, 'a', 1),
        read(config, 'b', 1),
        read(config, 'a'),
        read({ ...config, boardUrl: board.site + '/boards/2' }, 'a', 1),
      ]);
      assert.equal(calls, 4);
      assert.notEqual(first, second);
      first.issues = [];
      assert.equal(second.issues, board.issues);
      await read(config, 'a', 1);
      assert.equal(calls, 5);
    },
  );
  test(transport + ' releases a shared failed request before a retry', async () => {
    let calls = 0;
    const read = createBoardReader({
      rest: unexpected,
      mcp: unexpected,
      twg: unexpected,
      [transport]: async () => {
        if (++calls === 1) throw Error('rate limited');
        return board;
      },
    });
    await Promise.all([
      assert.rejects(read(config, 'a'), /rate limited/),
      assert.rejects(read(config, 'a'), /rate limited/),
    ]);
    assert.deepEqual(await read(config, 'a'), board);
    assert.equal(calls, 2);
  });
}

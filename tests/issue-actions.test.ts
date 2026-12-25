import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { connectionSchema, type Board } from '../shared/contracts';
import { changeSchema, safeWebUrl, type Change } from '../shared/issue-actions';
import { normalizeComment } from '../server/comments';
import { editableComment } from '../server/comment-edit';
import { createOperations } from '../server/operations';
import { inspect, prepareAction, type Services } from '../server/issue-actions';
import { plainDoc } from '../server/issue-creation';
import {
  mcpTransport,
  restTransport,
  twgTransport,
  type ActionTransport,
} from '../server/action-transport';
import { TwgConnection } from '../server/twg-client';
import { OperationFailure } from '../server/operation-errors';
const site = 'https://example.atlassian.net',
  key = 'APP-20',
  account = 'owner:1',
  cloudId = randomUUID();
const relation = { id: '2', direction: 'outward', label: 'blocks' } as const;
const reference = {
  kind: 'reference',
  title: 'Build',
  url: 'https://example.org/build/20',
} as const;
const create = {
  kind: 'create',
  project: 'APP',
  summary: 'Check setup',
  description: 'Verify changes',
  typeName: 'Test',
  typeId: '5',
  values: { customfield_10: '12' },
  relation,
} as const;
const planning = { kind: 'planning', current: 1, target: 2, targetName: 'Next' } as const;
const visibility = { type: 'role', value: 'Developers' };
const original = {
  id: '15',
  created: '2026-10-10',
  updated: '2026-10-11',
  author: { accountId: account, displayName: 'Alex' },
  body: plainDoc('Draft'),
};
const types = [
  { id: '5', name: 'Test', subtask: false },
  { id: '3', name: 'Subtask', subtask: true },
];
const fields = [
  {
    fieldId: 'customfield_10',
    name: 'Team',
    schema: { type: 'option' },
    required: true,
    allowedValues: [{ id: '12', value: 'Product' }],
  },
];
const fixture = (mode: ActionTransport['mode']) => {
  const calls: Parameters<ActionTransport['prepare']>[0][] = [];
  const state = {
    watching: false,
    linked: false,
    created: false,
    failLink: false,
    hasReference: false,
    sprint: 1,
    comment: original,
    failReadback: false,
  };
  const services: Services = {
    account,
    site,
    contains: async (k, id) => k === key && state.sprint === (id ?? 0),
    verify: async () => {},
    comment: async () => normalizeComment(state.comment),
    board: async (id) =>
      ({
        selectedSprintId: id,
        sprints: [
          { id: 1, name: 'Now', state: 'active' },
          { id: 2, name: 'Next', state: 'future' },
          { id: 3, name: 'Old', state: 'closed' },
        ],
        issues: state.sprint === id ? [{ key }] : [],
      }) as Board,
  };
  const io: ActionTransport = {
    mode,
    available: () => true,
    async read({ rest }) {
      if (state.failReadback && calls.length) throw new OperationFailure('auth', 'read denied');
      if (rest.startsWith('issue/createmeta/'))
        return rest.includes('/issuetypes/') ? { fields } : { issueTypes: types };
      if (rest === 'issueLinkType')
        return {
          issueLinkTypes: [{ id: '2', name: 'Blocks', outward: 'blocks', inward: 'is blocked by' }],
        };
      if (rest.includes('/comment/')) return state.comment;
      if (rest.startsWith('mypermissions'))
        return { permissions: { EDIT_OWN_COMMENTS: { havePermission: true } } };
      if (rest.endsWith('watchers')) return { isWatching: state.watching };
      if (rest.endsWith('remotelink')) {
        const links = state.hasReference ? [{ object: reference }] : [];
        return mode === 'twg' ? [{ key, remoteLinks: links }] : links;
      }
      const issue = {
        key: rest.split('/')[1].split('?')[0],
        issuetype: { subtask: false },
        summary: 'Source',
        watches: { isWatching: state.watching },
        issuelinks: state.linked ? [{ type: { id: '2' }, outwardIssue: { key: 'APP-21' } }] : [],
      };
      return mode === 'twg' ? [issue] : { key: issue.key, fields: issue };
    },
    prepare(call) {
      return async () => {
        calls.push(call);
        if (call.rest === 'issue') {
          state.created = true;
          return { key: 'APP-21' };
        }
        if (call.rest === 'issueLink') {
          if (state.failLink) throw Error('timeout');
          state.linked = true;
        }
        if (call.rest.endsWith('remotelink')) state.hasReference = true;
        if (call.rest.includes('watchers')) state.watching = !state.watching;
        if (call.rest.includes('agile/')) state.sprint = call.rest.includes('backlog') ? 0 : 2;
        if (call.method === 'PUT')
          state.comment = { ...state.comment, ...(call.body as { body: typeof original.body }) };
      };
    },
  };
  return {
    state,
    io,
    calls,
    services,
    prepare: (c: Change) => prepareAction(io, key, c, services),
  };
};
for (const mode of ['rest', 'mcp', 'twg'] as const) {
  test(
    mode + ' creates configured types, validates fields and records partial success separately',
    async () => {
      const { prepare, calls, state } = fixture(mode);
      await assert.rejects(prepare({ ...create, typeName: 'Bug' }));
      await assert.rejects(prepare({ ...create, values: { customfield_10: '99' } }));
      await assert.rejects(prepare({ ...create, values: { summary: 'override' } }));
      await assert.rejects(prepare({ ...create, relation: undefined, parent: key }));
      assert.equal(calls.length, 0);
      state.failLink = true;
      const send = await prepare(create);
      assert.deepEqual(await send(), { resultId: 'APP-21', linkUnverified: true });
      assert.deepEqual(
        calls.map((c) => c.rest),
        ['issue', 'issueLink'],
      );
      assert.equal(calls[0].mcp[0], 'createJiraIssue');
      assert.ok(calls[0].twg.includes('--type=Test'));
    },
  );
  test(mode + ' validates parent and does not also link a subtask', async () => {
    const { prepare, calls } = fixture(mode);
    const sub = { ...create, typeName: 'Subtask', typeId: '3', parent: key, relation: undefined };
    await assert.rejects(prepare({ ...sub, parent: 'OTHER-1' }));
    assert.deepEqual(await (await prepare(sub))(), { resultId: 'APP-21' });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].mcp[1].parent, key);
    assert.ok(calls[0].twg.includes('--parent'));
  });
  test(mode + ' checks link direction, self-links, duplicates and delivery', async () => {
    const { prepare, calls } = fixture(mode);
    const link = { kind: 'link', target: 'APP-21', relation } as const;
    await assert.rejects(prepare({ ...link, target: key }));
    await assert.rejects(prepare({ ...link, relation: { ...relation, label: 'is blocked by' } }));
    await (
      await prepare(link)
    )();
    await assert.rejects(prepare(link), /already/);
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].body, {
      type: { name: 'Blocks' },
      inwardIssue: { key },
      outwardIssue: { key: 'APP-21' },
    });
    assert.equal(calls[0].mcp[0], 'createJiraIssueLink');
    assert.deepEqual(calls[0].twg.slice(0, 6), [
      'link',
      'workitem',
      '--id',
      key,
      '--target-id',
      'APP-21',
    ]);
  });
  test(mode + ' updates only the original author’s unchanged comment', async () => {
    const { state, prepare, calls } = fixture(mode);
    const edit = {
      kind: 'editComment',
      body: 'Updated',
      version: editableComment(original)!.version,
      commentId: '15',
    } as const;
    state.comment = { ...original, updated: '2026-10-12' };
    await assert.rejects(prepare(edit), /changed/);
    state.comment = { ...original, author: { ...original.author, accountId: 'other' } };
    await assert.rejects(prepare({ ...edit, version: editableComment(state.comment)!.version }));
    state.comment = original;
    await (
      await prepare(edit)
    )();
    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, 'PUT');
    assert.equal(calls[0].mcp[1].commentId, '15');
    assert.deepEqual(calls[0].twg.slice(0, 4), ['comment', 'update', '--id', '15']);
  });
  test(
    mode + ' moves a team backlog issue only after checking membership and the destination',
    async () => {
      const { services, state, calls, prepare, io } = fixture(mode);
      const change = { ...planning, current: null };
      await assert.rejects(prepare(change), /left the backlog/);
      state.sprint = 0;
      await assert.rejects(prepare({ ...change, target: null }));
      await assert.rejects(prepare({ ...change, target: 3 }));
      await assert.rejects(prepare({ ...change, targetName: 'Replaced' }));
      assert.equal(calls.length, 0);
      const meta = await inspect(io, key, { kind: 'planning', current: null }, services);
      assert.deepEqual(
        meta.sprints?.map((s) => s.id),
        ['1', '2'],
      );
      const submit = await prepare(change);
      assert.equal(state.sprint, 0);
      await submit();
      assert.equal(state.sprint, 2);
      assert.equal(calls.length, 1);
      assert.equal(calls[0].rest, 'agile/1.0/sprint/2/issue');
      await assert.rejects(prepare(change), /left the backlog/);
    },
  );
  test(
    mode + ' moves sprint membership without a status transition, including backlog',
    async () => {
      const { prepare, calls } = fixture(mode);
      await assert.rejects(prepare({ ...planning, target: 3 }));
      await assert.rejects(prepare({ ...planning, current: 2 }));
      await (
        await prepare(planning)
      )();
      await (
        await prepare({ ...planning, current: 2, target: null, targetName: 'Backlog' })
      )();
      assert.deepEqual(
        calls.map((c) => c.rest),
        ['agile/1.0/sprint/2/issue', 'agile/1.0/backlog/issue'],
      );
      assert.deepEqual(calls[0].mcp[1], { issueIdOrKey: key, sprintId: 2 });
      assert.deepEqual(calls[1].twg.slice(-2), ['--sprint', 'none']);
    },
  );
  test(mode + ' reads back external links without overwriting existing metadata', async () => {
    const { prepare, calls } = fixture(mode);
    await (
      await prepare(reference)
    )();
    await assert.rejects(prepare(reference), /already/);
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].body, { object: { title: 'Build', url: reference.url } });
    assert.equal(calls[0].mcp[0], 'createJiraIssueRemoteIssueLink');
    assert.ok(calls[0].twg.includes('weblink'));
  });
  test(mode + ' reads back the current account watch state and guards stale actions', async () => {
    const { prepare, calls, state, io, services } = fixture(mode);
    assert.equal((await inspect(io, key, { kind: 'watch' }, services)).watching, false);
    await (
      await prepare({ kind: 'watch', watching: true })
    )();
    assert.ok(state.watching);
    await assert.rejects(prepare({ kind: 'watch', watching: true }));
    await (
      await prepare({ kind: 'watch', watching: false })
    )();
    assert.equal(calls[0].body, account);
    assert.equal(calls[1].rest, 'issue/APP-20/watchers?accountId=owner%3A1');
    assert.deepEqual(calls[1].mcp[1], { issueIdOrKey: key, watch: false });
    assert.deepEqual(calls[1].twg, ['watcher', 'remove', '--id', key]);
  });
}
test('unsafe links, forged operation kinds and rich text cannot be submitted', () => {
  for (const bad of [
    'https://x:y@example.org',
    'javascript:print()',
    'file:///tmp',
    'http://example.org',
  ])
    assert.equal(safeWebUrl.safeParse(bad).success, false);
  assert.equal(changeSchema.safeParse({ ...create, project: 'APP/..' }).success, false);
  assert.equal(changeSchema.safeParse({ kind: 'delete' }).success, false);
  assert.equal(editableComment({ ...original, jsdPublic: false }), undefined);
  assert.equal(
    editableComment({ ...original, body: { type: 'doc', content: [{ type: 'table' }] } }),
    undefined,
  );
});
test('REST retains the exact linked reply and restricted audience', async () => {
  const { prepare, state, calls } = fixture('rest');
  const heading = {
    type: 'paragraph',
    content: [
      {
        type: 'text',
        text: 'Linked reply to Sam',
        marks: [{ type: 'link', attrs: { href: site + '/browse/APP-20?focusedCommentId=9' } }],
      },
    ],
  };
  Object.assign((state.comment = { ...original }), {
    visibility,
    body: { ...original.body, content: [heading, ...original.body.content] },
  });
  const send = await prepare({
    kind: 'editComment',
    version: editableComment(state.comment)!.version,
    body: 'Updated',
    commentId: '15',
  });
  assert.deepEqual(await send(), { resultId: '15' });
  const body = calls[0].body as { body: { content: unknown[] }; visibility: unknown };
  assert.deepEqual(body.body.content[0], heading);
  assert.deepEqual(body.visibility, visibility);
});
test('failed verification after submission blocks retries until the outcome is reviewed', async () => {
  const ops = createOperations({ read: async () => undefined, write: async () => {} });
  const { prepare, state, calls } = fixture('rest');
  const scope = { revision: '1', site, accountId: account };
  const request = { issueKey: key, id: randomUUID(), kind: 'watch' as const };
  const change = { kind: 'watch', watching: true } as const;
  state.failReadback = true;
  await ops.enqueue(scope, request, change, () => prepare(change));
  assert.equal((await ops.wait(scope, request.id)).state, 'unknown');
  assert.equal(calls.length, 1);
  assert.equal(state.watching, true);
});
test('uncertain creation cannot be submitted twice, even with a fresh ID', async () => {
  const ops = createOperations({ read: async () => undefined, write: async () => {} });
  const scope = { revision: '1', site, accountId: account };
  const request = { issueKey: key, id: randomUUID(), kind: 'create' as const };
  let calls = 0;
  const prepare = async () => async () => {
    calls++;
    throw Error('timeout');
  };
  await ops.enqueue(scope, request, create, prepare);
  assert.equal((await ops.wait(scope, request.id)).state, 'unknown');
  await ops.enqueue(scope, request, create, prepare);
  await assert.rejects(
    ops.enqueue(scope, { ...request, id: randomUUID() }, create, prepare),
    /unfinished/,
  );
  assert.equal(calls, 1);
  await ops.close();
});
test('REST uses the bound cloud, prevents redirects and handles empty acknowledgements', async () => {
  const io = restTransport(cloudId, 'fixture', async (url, init) => {
    assert.equal(
      String(url),
      'https://api.atlassian.com/ex/jira/' + cloudId + '/rest/api/3/issue/APP-20/watchers',
    );
    assert.equal(init?.redirect, 'error');
    assert.equal(init?.body, JSON.stringify(account));
    return new Response(null, { status: 204 });
  });
  assert.equal(
    await io.prepare({
      rest: 'issue/APP-20/watchers',
      body: account,
      mcp: ['watchJiraIssue'],
      twg: [],
    })(),
    null,
  );
});
test('MCP chooses only advertised arguments, does not dispatch unsupported writes', async () => {
  let count = 0;
  const tools = [
    {
      name: 'watchJiraIssue',
      inputSchema: {
        type: 'object' as const,
        properties: {
          cloudId: { type: 'string' },
          issueIdOrKey: { type: 'string' },
          action: { enum: ['watch', 'unwatch'] },
        },
      },
    },
  ];
  const io = mcpTransport(
    {
      verifiedBinding: () => ({
        accountId: account,
        cloudId,
        siteUrl: site,
        displayName: 'Alex',
        siteName: 'Example',
      }),
      boardTools: async () => tools,
      hasWriteAccess: () => true,
      readContentTool: async () => {},
      writeJiraTool: async (_, args) => {
        count++;
        assert.deepEqual(args, { cloudId, issueIdOrKey: key, action: 'watch' });
      },
    },
    tools,
  );
  assert.throws(() =>
    io.prepare({ rest: '', mcp: ['createJiraIssue', { summary: 'Test' }], twg: [] }),
  );
  await io.prepare({
    rest: '',
    mcp: [
      'watchJiraIssue',
      { issueIdOrKey: key, watch: true },
      { issueIdOrKey: key, action: 'watch' },
    ],
    twg: [],
  })();
  assert.equal(count, 1);
});
test('TWG uses the selected profile, never a supplied watcher account', async () => {
  const config = connectionSchema.parse({
    boardUrl: site + '/boards/1',
    transport: 'twg',
    twgProfile: 'dev',
    twgWrites: true,
  });
  const io = twgTransport(
    config,
    () =>
      new TwgConnection('twg', async ({ args }) => {
        if (args[0] === '--help') return '  --profile <name>';
        assert.deepEqual(args.slice(0, 10), [
          'jira',
          'workitem',
          'watcher',
          'add',
          '--id',
          key,
          '--site',
          'example.atlassian.net',
          '--profile',
          'dev',
        ]);
        return JSON.stringify({
          apiVersion: 'v2',
          command: 'jira.workitem.watcher.add',
          data: { success: true },
        });
      }),
  );
  await io.prepare({ rest: '', mcp: ['watchJiraIssue'], twg: ['watcher', 'add', '--id', key] })();
  assert.throws(() =>
    twgTransport({ ...config, twgWrites: false }).prepare({
      rest: '',
      mcp: ['watchJiraIssue'],
      twg: [],
    }),
  );
});

test('REST discovers required fields across pages and rejects repeated offsets', async () => {
  const { io, services } = fixture('rest');
  const read = io.read;
  let repeat = false;
  io.read = async (call) => {
    if (!call.rest.includes('/issuetypes/')) return read(call);
    return call.rest.endsWith('&startAt=1') && !repeat
      ? { startAt: 1, total: 2, fields }
      : { startAt: 0, total: 2, fields: [{ fieldId: 'summary' }] };
  };
  const request = { kind: 'create', project: 'APP', typeId: '5' } as const;
  assert.equal((await inspect(io, key, request, services)).fields?.[0].id, 'customfield_10');
  repeat = true;
  await assert.rejects(inspect(io, key, request, services), /Incomplete/);
});
test('partial web link reads preserve safe references and block duplicate-prone writes', async () => {
  const { io, services, prepare, calls } = fixture('mcp');
  io.read = async () => ({
    values: [reference, { object: { url: 'javascript:alert(0)', title: 'bad' } }],
    total: 3,
  });
  assert.deepEqual(await inspect(io, key, { kind: 'reference' }, services), {
    links: [{ title: reference.title, url: reference.url }],
    incomplete: true,
    unavailable: undefined,
  });
  await assert.rejects(
    prepare({ ...reference, url: 'https://example.org/other' }),
    /could not be checked/,
  );
  assert.equal(calls.length, 0);
});
test('comment readback rejects a changed restricted audience', async () => {
  const { state, services, prepare } = fixture('rest');
  state.comment = Object.assign({ ...original }, { visibility });
  const version = editableComment(state.comment)!.version;
  const send = await prepare({ kind: 'editComment', commentId: '15', body: 'Updated', version });
  services.comment = async () =>
    normalizeComment({ ...state.comment, visibility: { type: 'role', value: 'Administrators' } });
  await assert.rejects(send, /verified/);
});

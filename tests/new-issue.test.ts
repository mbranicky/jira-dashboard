import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { connectionSchema, type Board } from '../shared/contracts';
import { type Creation, inspectAction, submitAction } from '../shared/issue-actions';
import { operationReceipt } from '../shared/operations';
import { creationUsers, projectsForCreation } from '../server/create-projects';
import { inspect, prepareAction, type Services } from '../server/issue-actions';
import {
  restTransport,
  mcpTransport,
  twgTransport,
  type ActionTransport,
} from '../server/action-transport';
import { TwgConnection } from '../server/twg-client';
import { createOperations } from '../server/operations';

const project = 'APP',
  site = 'https://example.atlassian.net',
  cloudId = randomUUID(),
  account = 'owner';
const scope = { site, accountId: account, revision: '1' };
const types = [
  { id: '4', name: 'Bug', subtask: false },
  { id: '3', name: 'Subtask', subtask: true },
];
const allowedValues = [
  { id: '2', value: 'Platform' },
  { id: '1', value: 'Product' },
  { id: '3', value: 'Archived', disabled: true },
];
const fields = [
  { fieldId: 'summary', required: true },
  { fieldId: 'description', required: false },
  {
    fieldId: 'customfield_10',
    name: 'Teams',
    required: true,
    schema: { type: 'array', items: 'option' },
    allowedValues,
  },
  {
    fieldId: 'customfield_11',
    name: 'Feature description',
    required: true,
    schema: { type: 'string', custom: 'jira:textarea' },
  },
  {
    fieldId: 'customfield_12',
    name: 'Sprint',
    required: false,
    schema: { type: 'array', custom: 'jira:gh-sprint' },
  },
  {
    fieldId: 'customfield_13',
    name: 'Version',
    required: true,
    schema: { type: 'option' },
    allowedValues,
  },
  { fieldId: 'priority', required: false, allowedValues },
  { fieldId: 'assignee', required: false },
  { fieldId: 'labels', required: false },
  { fieldId: 'parent', required: false },
  { fieldId: 'reporter', required: true, hasDefaultValue: true },
];
const draft: Creation = {
  kind: 'create',
  standalone: true,
  project,
  typeId: '4',
  typeName: 'Bug',
  summary: 'Fix the filter',
  description: '- Reproduce',
  values: {
    customfield_10: ['1', '2'],
    customfield_11: '**Expected** results',
    customfield_12: '7',
    customfield_13: '1',
    assignee: account,
    labels: 'desktop mobile',
    priority: '2',
  },
};
const services: Services = {
  account,
  site,
  verify: async () => {},
  contains: async () => false,
  comment: async () => {
    throw Error('unexpected comment read');
  },
  board: async () =>
    ({
      sprints: [
        { id: 7, name: 'Sprint', state: 'active' },
        { id: 8, name: 'Done', state: 'closed' },
      ],
    }) as Board,
};
const permissions = {
  permissions: {
    BROWSE_PROJECTS: { havePermission: true },
    CREATE_ISSUES: { havePermission: true },
  },
};
const projects = [{ key: project, name: 'Product' }];
const custom = {
  customfield_10: [{ id: '1' }, { id: '2' }],
  customfield_13: { id: '1' },
  customfield_12: 7,
};
const created = { key: 'APP-10' };
function checkFields(data: any) {
  assert.deepEqual(data.customfield_10, custom.customfield_10);
  assert.equal(data.customfield_11.content[0].content[0].marks[0].type, 'strong');
  assert.equal(data.customfield_12, 7);
  assert.deepEqual(data.customfield_13, custom.customfield_13);
}
async function run(io: ActionTransport, writes: unknown[]) {
  assert.deepEqual(await projectsForCreation(io, 1), projects);
  const request = { kind: 'create', project } as const;
  assert.deepEqual((await inspect(io, project, request, services)).types, types);
  const result = await inspect(io, project, { ...request, typeId: '4' }, services);
  assert.deepEqual(
    result.fields?.find((f) => f.id === 'customfield_10')?.options.map((o) => o.id),
    ['2', '1'],
  );
  assert.equal(result.fields?.find((f) => f.id === 'customfield_11')?.kind, 'textarea');
  const send = await prepareAction(io, project, draft, services);
  assert.equal(writes.length, 0);
  assert.deepEqual(await send(), { resultId: 'APP-10' });
  assert.equal(writes.length, 1);
}
test('REST standalone creation checks project permissions, requires no source or link and sends one reviewed POST', async () => {
  const writes: unknown[] = [];
  const io = restTransport(cloudId, 'mock', async (url, options) => {
    const path = new URL(String(url));
    if (options?.method === 'POST') {
      assert.ok(path.pathname.endsWith('/rest/api/3/issue'));
      const { fields } = JSON.parse(String(options.body));
      checkFields(fields);
      assert.equal(fields.description.content[0].type, 'bulletList');
      assert.deepEqual(fields.assignee, { accountId: account });
      assert.equal(fields.parent, undefined);
      assert.deepEqual(fields.labels, ['desktop', 'mobile']);
      writes.push(fields);
      return Response.json(created);
    }
    assert.equal(options?.method, 'GET');
    if (path.pathname.endsWith('/project'))
      return Response.json({ values: projects, isLast: true });
    if (path.pathname.endsWith('/mypermissions')) {
      assert.equal(path.searchParams.get('projectKey'), project);
      return Response.json(permissions);
    }
    if (path.pathname.endsWith('/issuetypes')) return Response.json({ issueTypes: types });
    assert.ok(path.pathname.endsWith('/issuetypes/4'));
    return Response.json({ fields });
  });
  await run(io, writes);
});
test('MCP chooses only advertised tools and passes additional fields without a link', async () => {
  const writes: unknown[] = [];
  const tool = (name: string, keys: string[]) => ({
    name,
    inputSchema: {
      type: 'object' as const,
      properties: Object.fromEntries(['cloudId', ...keys].map((k) => [k, {}])),
      additionalProperties: false,
    },
  });
  const tools = [
    tool('listJiraProjects', []),
    tool('listJiraIssueAssignableUsers', ['projectKey', 'query']),
    tool('listJiraProjectIssueTypesMetadata', ['projectKey']),
    tool('getJiraIssueTypeMetaWithFields', ['projectKey', 'issueTypeId']),
    tool('createJiraIssue', [
      'projectKey',
      'issueTypeName',
      'summary',
      'description',
      'additionalFields',
    ]),
  ];
  const io = mcpTransport(
    {
      verifiedBinding: () => ({
        accountId: account,
        siteUrl: site,
        displayName: 'Alex',
        siteName: 'Example',
        cloudId,
      }),
      boardTools: async () => tools,
      hasWriteAccess: () => true,
      readContentTool: async (name, args) => {
        assert.equal(args.cloudId, cloudId);
        if (name === 'listJiraProjects') return { projects };
        assert.equal(args.projectKey, project);
        if (name === 'listJiraIssueAssignableUsers') {
          assert.equal(args.query, 'user-2');
          return {
            users: [
              { accountId: 'user-2', displayName: 'Sam Taylor', active: true },
              { accountId: 'user-3', displayName: 'Inactive', active: false },
            ],
          };
        }
        if (name === 'listJiraProjectIssueTypesMetadata') return { types };
        assert.equal(name, 'getJiraIssueTypeMetaWithFields');
        return { data: { fields } };
      },
      writeJiraTool: async (name, args) => {
        assert.equal(name, 'createJiraIssue');
        assert.equal(args.issueTypeName, 'Bug');
        assert.equal(args.parent, undefined);
        checkFields(args.additionalFields);
        writes.push(args);
        return { data: { issue: created } };
      },
    },
    tools,
  );
  assert.deepEqual(await creationUsers(io, project, 'user-2', true), [
    { value: 'user-2', label: 'Sam Taylor' },
  ]);
  await run(io, writes);
});
test('TWG uses the selected profile, native create arguments and JSON custom fields', async () => {
  const writes: unknown[] = [];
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
        const command = args
          .slice(
            0,
            args.findIndex((a) => a.startsWith('--')),
          )
          .join('.');
        assert.equal(args[args.indexOf('--profile') + 1], 'dev');
        assert.equal(args[args.indexOf('--site') + 1], 'example.atlassian.net');
        let data: unknown;
        if (command === 'jira.board.projects.query') {
          const first = args[args.indexOf('--start-at') + 1] === '0';
          return JSON.stringify({
            command,
            apiVersion: 'v2',
            data: first ? projects : [],
            pageInfo: { hasNextPage: first },
          });
        } else if (command === 'jira.workitem.types.query') data = types;
        else if (command === 'jira.workitem.field.create-metadata')
          data = { fields: fields.filter((f) => f.fieldId.startsWith('customfield')) };
        else {
          assert.equal(command, 'jira.workitem.create');
          assert.ok(
            args.includes('--assignee=me') &&
              args.includes('--priority=2') &&
              args.includes('--labels=desktop,mobile'),
          );
          assert.ok(!args.includes('--parent'));
          checkFields(JSON.parse(args[args.indexOf('--fields-json') + 1]));
          writes.push(args);
          data = { workItem: created };
        }
        return JSON.stringify({ command, data, apiVersion: 'v2' });
      }),
  );
  await run(io, writes);
});
function fake(metadata: unknown[] = fields): ActionTransport {
  return {
    mode: 'rest',
    available: () => true,
    read: async ({ rest }) => {
      if (rest.startsWith('mypermissions')) return permissions;
      if (rest.startsWith('issue/createmeta/'))
        return rest.includes('issuetypes/') ? { fields: metadata } : { issueTypes: types };
      if (rest.startsWith('issue/APP-1?'))
        return { key: 'APP-1', fields: { issuetype: { subtask: false } } };
      throw Error('unexpected read ' + rest);
    },
    prepare: () => async () => created,
  };
}
test('optional dates and custom numbers are validated and sent with Jira value types', async () => {
  const io = fake([
    {
      fieldId: 'customfield_51',
      name: 'Story points',
      required: false,
      schema: { type: 'number' },
    },
    { fieldId: 'customfield_52', name: 'Start date', required: false, schema: { type: 'date' } },
    { fieldId: 'duedate', name: 'Due date', required: false },
  ]);
  const values = { customfield_51: '0', customfield_52: '2028-02-29', duedate: '2028-03-05' };
  const change = { ...draft, description: '', values };
  io.prepare =
    ({ body }) =>
    async () => {
      assert.deepEqual(body?.fields, {
        project: { key: project },
        issuetype: { id: draft.typeId },
        summary: draft.summary,
        ...values,
        customfield_51: 0,
      });
      return created;
    };
  await (
    await prepareAction(io, project, change, services)
  )();
  for (const bad of [
    { customfield_51: 'NaN' },
    { customfield_52: '2027-02-29' },
    { duedate: 'tomorrow' },
  ]) {
    await assert.rejects(
      prepareAction(io, project, { ...change, values: { ...values, ...bad } }, services),
    );
  }
});
test('new issue rejects disallowed fields, stale choices, missing requirements and inactive sprints', async () => {
  for (const patch of [
    { customfield_10: [] },
    { customfield_10: ['3'] },
    { customfield_10: ['1', '1'] },
    { customfield_10: '1' },
    { customfield_11: ' ' },
    { customfield_12: '8' },
    { customfield_13: '3' },
    { customfield_99: 'forged' },
    { parent: 'not a key' },
    { summary: 'override' },
  ]) {
    await assert.rejects(
      prepareAction(fake(), project, { ...draft, values: { ...draft.values, ...patch } }, services),
    );
  }
  await assert.rejects(
    prepareAction(fake(), project, { ...draft, typeId: '3', typeName: 'Subtask' }, services),
  );
  await assert.rejects(
    prepareAction({ ...fake(), available: () => false }, project, draft, services),
  );
  await assert.rejects(
    prepareAction({ ...fake(), read: async () => ({ permissions: {} }) }, project, draft, services),
    /Create issues/,
  );
  await assert.rejects(
    prepareAction(
      fake([...fields, { fieldId: 'security', required: true }]),
      project,
      draft,
      services,
    ),
    /security/,
  );
});
test('standard types can require a parent without becoming subtasks or linked creations', async () => {
  const io = fake(fields.map((f) => (f.fieldId === 'parent' ? { ...f, required: true } : f)));
  await assert.rejects(prepareAction(io, project, draft, services), /parent/);
  io.prepare =
    ({ body, mcp, twg }) =>
    async () => {
      assert.deepEqual((body?.fields as any).parent, { key: 'APP-1' });
      assert.equal(mcp[1].parent, 'APP-1');
      assert.equal(twg[twg.indexOf('--parent') + 1], 'APP-1');
      return created;
    };
  assert.deepEqual(
    await (
      await prepareAction(
        io,
        project,
        { ...draft, values: { ...draft.values, parent: 'APP-1' } },
        services,
      )
    )(),
    { resultId: created.key },
  );
});
test('project operation targets are restricted to standalone creates, with duplicate delivery protection', async () => {
  const id = randomUUID();
  const input = { key: project, scope, id, change: draft };
  assert.ok(submitAction.input.safeParse(input).success);
  for (const change of [
    { ...draft, project: 'X' },
    { ...draft, parent: 'APP-1' },
    { kind: 'watch', desired: true },
    { ...draft, standalone: undefined },
  ])
    assert.ok(!submitAction.input.safeParse({ ...input, change }).success);
  assert.ok(
    !inspectAction.input.safeParse({ revision: '1', key: project, request: { kind: 'link' } })
      .success,
  );
  const ops = createOperations({ read: async () => undefined, write: async () => {} });
  const request = { issueKey: project, kind: 'create' as const, id };
  const prepare = async () => async () => {
    throw Error('lost response');
  };
  await ops.enqueue(scope, request, draft, prepare);
  const receipt = await ops.wait(scope, id);
  assert.equal(receipt.state, 'unknown');
  assert.ok(operationReceipt.safeParse(receipt).success);
  assert.ok(!operationReceipt.safeParse({ ...receipt, kind: 'move' }).success);
  await assert.rejects(
    ops.enqueue(scope, { ...request, id: randomUUID() }, draft, prepare),
    /unfinished/,
  );
});

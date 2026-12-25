import { z } from 'zod';

// TWG can describe up to ten commands per call, entirely from local help.
// Never run a workitem command to find out whether it can change an issue.
const batch = z.object({
  type: z.literal('describe_batch'),
  results: z.array(
    z.object({
      target: z.string(),
      ok: z.boolean(),
      record: z
        .object({ cmd: z.string(), opts: z.array(z.object({ long: z.string() })) })
        .nullish(),
    }),
  ),
});
export async function twgActionContracts(describe: (args: string[]) => Promise<unknown>) {
  const flags = new Map<string, Set<string> | false>();
  async function inspect(commands: string[]) {
    const targets = commands.map((c) => 'jira workitem ' + c);
    const data = batch.safeParse(
      await describe(['help', 'describe', ...targets, '--detail', 'full']).catch(() => null),
    );
    if (!data.success) return;
    for (const entry of data.data.results) {
      if (!targets.includes(entry.target)) continue;
      if (!entry.ok) flags.set(entry.target, false);
      else if (entry.record?.cmd === 'twg ' + entry.target)
        flags.set(entry.target, new Set(entry.record.opts.map((o) => o.long)));
    }
  }
  await Promise.all([
    inspect([
      'types query',
      'field create-metadata',
      'get',
      'create',
      'link-types query',
      'link workitem',
    ]),
    inspect([
      'comment query',
      'comment update',
      'update',
      'link weblink',
      'watcher add',
      'watcher remove',
    ]),
  ]);
  const has = (command: string, ...args: string[]) => {
    const help = flags.get('jira workitem ' + command);
    return help === undefined ? null : help !== false && args.every((a) => help.has('--' + a));
  };
  const all = (...states: (boolean | null)[]) =>
    states.includes(false) ? false : states.includes(null) ? null : true;
  const get = has('get', 'issue-id', 'fields');
  const create = all(
    get,
    has(
      'create',
      'space',
      'type',
      'summary',
      'description',
      'description-format',
      'fields-json',
      'yes',
    ),
    has('types query', 'project-id'),
    has('field create-metadata', 'space', 'type'),
  );
  const link = all(
    get,
    has('link-types query'),
    has('link workitem', 'id', 'target-id', 'link-type-id'),
  );
  return {
    create: all(create, link),
    subtask: all(create, has('create', 'parent')),
    link,
    editComment: all(
      has('comment query', 'issue-id', 'first', 'order-by', 'after'),
      has('comment update', 'id', 'issue-id', 'body', 'body-format'),
    ),
    planning: has('update', 'id', 'sprint'),
    reference: all(get, has('get', 'remote-links'), has('link weblink', 'id', 'url', 'title')),
    watch: all(get, has('watcher add', 'id'), has('watcher remove', 'id')),
  };
}

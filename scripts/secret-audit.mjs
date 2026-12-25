// Read-only pre-commit audit. Reports paths/categories, never matching values.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, lstatSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const temp = mkdtempSync(join(tmpdir(), 'jira-secret-audit-'));
const findings = [];
try {
  const gitDir = existsSync(join(root, '.git')) ? join(root, '.git') : join(temp, '.git');
  if (!existsSync(join(root, '.git'))) execFileSync('git', ['init', '--quiet', temp]);
  const git = (args) =>
    execFileSync('git', [`--git-dir=${gitDir}`, `--work-tree=${root}`, ...args], {
      encoding: 'utf8',
    });
  const files = [
    ...new Set(
      git(['ls-files', '--cached', '--others', '--exclude-standard', '-z'])
        .split('\0')
        .filter(Boolean),
    ),
  ];
  let secrets = [];
  const env = join(root, '.local/jira.env');
  if (existsSync(env)) {
    const text = readFileSync(env, 'utf8');
    const token = text
      .match(/^JIRA_API_TOKEN\s*=\s*(.+)$/m)?.[1]
      ?.trim()
      .replace(/^['"]|['"]$/g, '');
    const email = text
      .match(/^JIRA_EMAIL\s*=\s*(.+)$/m)?.[1]
      ?.trim()
      .replace(/^['"]|['"]$/g, '');
    if (token && token.length > 12)
      secrets = [token, ...(email ? [Buffer.from(`${email}:${token}`).toString('base64')] : [])];
  }
  const patterns = [
    ['private key', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
    ['Atlassian token', /ATATT3x[A-Za-z0-9_=-]{20,}/],
    ['GitHub token', /gh[pousr]_[A-Za-z0-9]{30,}/],
    ['AWS access key', /AKIA[0-9A-Z]{16}/],
    [
      'literal credential',
      /(?:api[_-]?token|client[_-]?secret|password|authorization)\s*[:=]\s*['"][A-Za-z0-9_+\/=.-]{32,}['"]/i,
    ],
  ];
  for (const file of files) {
    const path = join(root, file);
    if (!existsSync(path)) continue;
    if (lstatSync(path).isSymbolicLink()) {
      findings.push([file, 'symlink requires review']);
      continue;
    }
    const data = readFileSync(path);
    const text = data.toString('utf8');
    // Exact digests of visually reviewed public media; replacements require review again.
    const reviewedMedia = {
      'assets/backlog-sort-mobile.png':
        'fd7cea2ce014dc36cd79f25f1fd9e7145bc586a90302b5c09a1d6f57714402fe',
      'assets/create-related-issue.png':
        'cc08757ad630e799df4851e64589abd01013b532079effadc14de9c392591e6a',
      'assets/views.png': '6fbaa243278337dc740b87711ce95774fcb3879fc57fe66e70bbc9a191bccdd1',
      'assets/search.png': '896dcd875252226a08075b452a2d5f490bc5ee572523570ca1547da874b476f1',
      'assets/related.png': '5892de8a9049147b89fa457c4794303313cf1905a48f765482671e853195d7ed',
      'assets/refresh.png': '7fd05e619f97ef62de61429f8376f24da54007b15b2d70b03aad672e0b1d9acb',
      'assets/personal.png': '7721e7e91802227228869214156543435d38067c3e0cce2c87f70d23222397cc',
      'assets/layout.png': 'f2a06f582c227930e4f3c105aee33903e4ed85474f4f09cff0feac4b0b4adf60',
      'assets/history.png': '8818846dcda40df525efb4c41900dbdd1096a371ea7a8fe0353ff0c4556f18d4',
      'assets/commands.png': 'b17a1c93327384f728ebd9a4e9a88de7925b6ada10f4bcfc855be1b6b6874994',
      'assets/move-pending.png': '3210e4ad70ca35e9cd990c799755ae3d46b58d6a3aa7f13cb3fcc8d675bcbb92',
      'assets/mapping-labels.png':
        '423e324fa7479459a694fc75b3b284c9f38681f700513d581998835f596bb12e',
      'assets/project-chooser.png':
        'fdbecc8654ab4bc8d721435bcd1e138819c3118951d857dc47be03a5816ceeb1',
      'assets/mappings.png': '1aaeaae4ce7545ba7c1f4244170c8d715b60a5253027bf898202ee53046d80b4',
      'assets/bulk-review.png': 'bdcdb6fff09cf1064d3874725df3b415afcc3e04c72d8a706163890ac3946220',
      'assets/attention-inbox.png':
        '9615b184aca70c15c568a47fef0b7a8bb0e7b1bf87e181d2bc697cfebf1f7ef7',
      'assets/issue-fields.png': '2224721d859b17ecfd5d9ad346fc8508697159991b67122c40dc5c73c6ab9085',
      'assets/worklog-review.png':
        '33fc166ec689924cef454a07479b4b5e628e59de446e33459c1a7c4a316d6f49',
      'assets/icon.png': '2c809a274cf8d89f5587f97f60b3e4f0315bd52ccadae777c9856d066e50e677',
      'assets/dashboard.png': '68bc994fb67a8cc68ded735bf007b3fbf0af4e92fc5274c89a4e81969f225ae9',
      'assets/details.png': '8c0b2f2320166ad8f9e1149a7f0e73af9ccd105d80c8769c332e5052829606ec',
      'assets/settings.png': '8d236a71670bf87a35b079ca530af151149f719a129d1050086040b8ec9c609c',
      'assets/mobile.png': 'a78510f5e5315356fadc2491d7ca18988fe2df7cf571379705c4b4c9f623e496',
      'assets/appearance.png': 'abb7e6d5b4c4a937fb1425e5342ba60e431b81f64e795842a5661adf4effe010',
      'assets/filters.png': '842501f52284fee5a706b658d9745de61627f0e5d75a8bda5e2a97507e03db25',
      'assets/boards.png': '37504f98248c70621469e577a0fd6c61a7b7ebddaf85c5d2a514ec9206213296',
      'assets/empty-selection.png':
        '4fc3c3ffb88f1c82130b6ea8f0ecba92cf1acd805e3b37d466d62ecd4506e629',
      'assets/transitions.png': '3def9f8d91acdd9e88694a535dc9b38c54fa4182f63cc27d10ece109708fafce',
      'assets/agent-states.png': 'd9b26bffe352b93d658c8aa6553e32abf3c05e9e68e32cd9d8812ed2acbd78d7',
    };
    if (reviewedMedia[file] === createHash('sha256').update(data).digest('hex')) continue;
    if (/(?:^|\/)\.local\/|(?:^|\/)jira\.env$|\.(?:png|jpe?g|webp|zip|pdf|tgz)$/i.test(file))
      findings.push([file, 'private artifact or binary requires review']);
    if (secrets.some((secret) => text.includes(secret)))
      findings.push([file, 'matches local Jira credential']);
    for (const [label, pattern] of patterns) if (pattern.test(text)) findings.push([file, label]);
  }
  console.log(
    `Scanned ${files.length} Git candidate files (tracked files included even if ignored).`,
  );
  for (const [path, kind] of findings) console.log(`${path}: ${kind}`);
  console.log(
    findings.length
      ? `${findings.length} finding(s) require review.`
      : 'No credential-pattern or private-artifact findings.',
  );
  console.log(
    'Point-in-time heuristic scan; not a guarantee. Review staged changes before committing.',
  );
  process.exitCode = findings.length ? 1 : 0;
} finally {
  rmSync(temp, { recursive: true, force: true });
}

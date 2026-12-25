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
      'assets/agent-states.png': 'be143cf35fd071c65f0dca1fbb5d6dd551ea7f240b3b821fc4fa0263ba359949',
      'assets/appearance.png': 'abb7e6d5b4c4a937fb1425e5342ba60e431b81f64e795842a5661adf4effe010',
      'assets/attention-inbox.png':
        '9615b184aca70c15c568a47fef0b7a8bb0e7b1bf87e181d2bc697cfebf1f7ef7',
      'assets/backlog-details.png':
        '1e85648c1779920c411c6d7f5fd8c34cf259ca6c507840b51be58830b010a190',
      'assets/backlog-picker.png':
        'ce37fd50a02eee54549673ef0423c11cb80797e0261e6b94842ee26af66f5d4b',
      'assets/backlog-sort-mobile.png':
        'fd7cea2ce014dc36cd79f25f1fd9e7145bc586a90302b5c09a1d6f57714402fe',
      'assets/boards.png': 'fe2caf2187e1e1a6bc40a4872d069ba387eed17274715a2a0521d09f428e1336',
      'assets/bulk-review.png': 'bdcdb6fff09cf1064d3874725df3b415afcc3e04c72d8a706163890ac3946220',
      'assets/commands.png': 'b17a1c93327384f728ebd9a4e9a88de7925b6ada10f4bcfc855be1b6b6874994',
      'assets/create-related-issue.png':
        'cc08757ad630e799df4851e64589abd01013b532079effadc14de9c392591e6a',
      'assets/create-subtask.png':
        'fdff08231c4de9d3ccd152a3eb2fc8dbe9306671a53c92a03f75e0da3b86466d',
      'assets/dashboard.png': '25390eccbc852a01c74f941d3b7cba988016fe6d3bf09add4a849d0e30e7a77e',
      'assets/details.png': '443753fc0f630d59c29c643422f1b1b9f24dfd3ba55d4f7f514904b36113c14f',
      'assets/edit-comment.png': '2ec68d2b0a1835ff517a019fa682923ec3907a6b43b19deee99ff4fa9514a940',
      'assets/empty-selection.png':
        '03605f5e8600ffa53d58bdf581e7e4a3063e4698d5c311160f7017193d85a2ef',
      'assets/filters.png': 'f5524174dea93a5c96e3ec77a1485040ea5c0845cfad61af057c4c9f45d902ea',
      'assets/history.png': '8818846dcda40df525efb4c41900dbdd1096a371ea7a8fe0353ff0c4556f18d4',
      'assets/icon.png': '2c809a274cf8d89f5587f97f60b3e4f0315bd52ccadae777c9856d066e50e677',
      'assets/issue-actions.png':
        '262a468e07722ecb43ee0faaaef0b4e8bf02d6828acb5d73b4b98778651f3f5e',
      'assets/issue-diagnostics.png':
        '17d21ce75ae80d140b7bd7793944dbcb93520ab1ed0c2b09d2515448a4b2cd0a',
      'assets/issue-fields.png': '2224721d859b17ecfd5d9ad346fc8508697159991b67122c40dc5c73c6ab9085',
      'assets/layout.png': '55f24b6b93c7af7e41113cf47e48c9c98dcb1e10482e07bb666b8187aca1c9b8',
      'assets/link-issue.png': '0ffde0be070f0d920e7bdf1af06623e8a4bb52bafa4726c5a5a259f841b58486',
      'assets/mapping-labels.png':
        '292437ebc20970ddd63626c1e28112a3f1fd7ed47ad03db7bd40f4e2856f4dad',
      'assets/mappings.png': '56fd8f0035812b4bc18213e4761c5fa72d84aa6b6019c4903e7da922f6a137d0',
      'assets/mobile.png': '4cbdb4b5de04f073d8ab0a7e626dbfaa7512c03d2935a8087756e660542281c9',
      'assets/move-pending.png': '9c40f6272725e024a9deec80ca334d336efdba05efb899a91545d39af8866bd3',
      'assets/move-sprint.png': '97d0a6e975f58e7f9063dfab869dc051e3a5df106df0864cb84e5f29cc18582d',
      'assets/new-issue-desktop.png':
        '91f2d738c40e711ce7fb0889bdc88c1b5c76d069d34c5042daaeb3bce0f32c8a',
      'assets/new-issue-mobile.png':
        'f3164fc3dff5a6618f31defc1933edcbcfcfc5151c4468961f41007206952f02',
      'assets/personal.png': '7721e7e91802227228869214156543435d38067c3e0cce2c87f70d23222397cc',
      'assets/project-chooser.png':
        '65180e4b58a071249cd3ab05628cdf255c066941582d90ec18f06cebf272de79',
      'assets/ranked-backlog.png':
        'a37f48adf1babfbf5bf164b698350a1e95db32a80629ef78ea3b3f3e4073505a',
      'assets/refresh.png': 'ef4e1217ca348b6387c365ae9f45f443acc0b8d5a1f49be6d00cb415bd53d606',
      'assets/related.png': '5892de8a9049147b89fa457c4794303313cf1905a48f765482671e853195d7ed',
      'assets/review-related-issue.png':
        'bc0a7b95e316e24503e93c136b00bfd9ccec4109c485535ab19085b2c4b60831',
      'assets/search.png': '896dcd875252226a08075b452a2d5f490bc5ee572523570ca1547da874b476f1',
      'assets/settings.png': '8d236a71670bf87a35b079ca530af151149f719a129d1050086040b8ec9c609c',
      'assets/transitions.png': '4384be5044051d1ccb83783234a7c36c723bd952c83ba47e07e4400fc18a477c',
      'assets/views.png': '6fbaa243278337dc740b87711ce95774fcb3879fc57fe66e70bbc9a191bccdd1',
      'assets/watch-issue.png': 'b3bc750fc0353e63abe8d06777536da45b49dbdb7261acf6a6db12b876a955b9',
      'assets/web-links.png': 'bdecb20850d79849cad47846e438ed848e1663f3e03d8561cf138d254d0ae706',
      'assets/worklog-review.png':
        'dbfa869a255f2c4ca4ceee24c7895f323edc933079b70703fb3a76f84d38fc5b',
      'assets/workspace-tools-mobile.png':
        '222e817726b52a693daec637a7dbfeb5beb70bbacb4a482802baf643eb36d045',
      'assets/workspace-tools.png':
        '37faa967f0ff5258674fe222fe2dc436d04f60787d003afceca588a5264c7b95',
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

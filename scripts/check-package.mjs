import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
// npm is npm.cmd on Windows, which Node cannot launch without a shell; the command line is constant.
const [pack] = JSON.parse(
  process.platform === 'win32'
    ? execFileSync('cmd.exe', ['/d', '/s', '/c', 'npm pack --dry-run --json --ignore-scripts'], {
        encoding: 'utf8',
        windowsHide: true,
      })
    : execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {
        encoding: 'utf8',
      }),
);
const files = pack.files.map((file) => file.path);
const manifest = JSON.parse(readFileSync('paseo-plugin.json', 'utf8'));
// Paseo only loads imported modules within client/, server/ and shared/.
const clientInfo = JSON.parse(readFileSync('server/mcp-client-info.json', 'utf8'));
assert(files.includes('server/mcp-client-info.json'), 'Missing MCP handshake metadata');
assert.deepEqual(
  clientInfo,
  { name: pack.name, version: pack.version },
  'MCP metadata must match the package',
);
assert.equal(pack.name, manifest.id, 'Package name and default Paseo ID should agree');
assert(
  Array.isArray(manifest.media) && manifest.media.length > 0,
  'Visual plugin requires listing screenshots',
);
for (const asset of [manifest.icon, ...(manifest.media ?? [])])
  assert(files.includes(asset), `Missing manifest asset: ${asset}`);
// Keep the full visual tour available offline, including screenshots outside the listing.
const screenshots = readdirSync('assets')
  .filter((name) => name.endsWith('.png') && name !== 'icon.png')
  .map((name) => 'assets/' + name);
const tour = readFileSync('docs/VISUAL_TOUR.md', 'utf8');
const references = (text) =>
  [...text.matchAll(/\(([^()\s]*?)(assets\/[\w-]+\.png)\)/g)].map(([, prefix, asset]) => {
    if (prefix && prefix !== '../')
      assert.equal(
        prefix,
        `https://raw.githubusercontent.com/mbranicky/jira-dashboard/v${pack.version}/`,
        'README screenshots must point to the matching release',
      );
    return asset;
  });
assert.deepEqual(
  [...new Set(references(tour))].sort(),
  screenshots.sort(),
  'Update the visual tour for the current screenshots',
);
for (const asset of [...screenshots, ...references(readFileSync('README.md', 'utf8'))])
  assert(files.includes(asset), 'Missing screenshot in package: ' + asset);
for (const required of [
  'docs/VISUAL_TOUR.md',
  'assets/icon.png',
  'LICENSE',
  'README.md',
  'CHANGELOG.md',
  'OVERVIEW.md',
  'paseo-plugin.json',
  'index.client.tsx',
  'index.server.ts',
  'docs/JIRA_SETUP.md',
  'docs/GETTING_STARTED.md',
  'scripts/prepare-native.mjs',
])
  assert(files.includes(required), `Missing package file: ${required}`);
assert(
  !files.includes('server/mcp-native-location.json'),
  'Installation-host paths must not be published',
);
for (const file of files)
  assert(
    !/(^|\/)(?:\.local|\.git|node_modules|tests|cypress|test-results|prototype)(?:\/|$)|\.env$|\.(?:log|tgz|pem|key)$/.test(
      file,
    ),
    `Unexpected package file: ${file}`,
  );
console.log(
  `Package contents checked: ${files.length} files; required entries present, private/test artifacts excluded.`,
);

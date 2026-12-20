import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHostClient } from '@getpaseo/client/node';
import type { PaseoApi } from '@getpaseo/client';

// On Windows the Paseo CLI is installed as paseo.cmd, which Node cannot launch without a shell.
// The command line is a constant, so routing it through cmd.exe adds no injection surface.
export function daemonStatusCommand(
  platform: NodeJS.Platform = process.platform,
): [string, string[]] {
  return platform === 'win32'
    ? ['cmd.exe', ['/d', '/s', '/c', 'paseo daemon status --json']]
    : ['paseo', ['daemon', 'status', '--json']];
}

// Paseo 0.14 exposes label assignment only on its lower-level client.
// Verify identity before using a separately authenticated local connection.
export function localTransport(status: { home: string; listen: string; ownerEndpoint?: string }) {
  // Paseo 0.22 authenticates local clients through the daemon owner socket.
  if (status.ownerEndpoint) return { endpoint: status.ownerEndpoint, options: {} };
  return {
    endpoint: status.listen,
    options: {
      localCredential: async () =>
        (await readFile(join(status.home, 'local-credential'), 'utf8')).trim(),
    },
  };
}

export async function connectLocalHost(paseo: PaseoApi) {
  const { self } = await paseo.hosts.list();
  const [command, args] = daemonStatusCommand();
  const { stdout } = await promisify(execFile)(command, args, {
    timeout: 15000,
    windowsHide: true,
  });
  const status = JSON.parse(stdout) as {
    home: string;
    listen: string;
    ownerEndpoint?: string;
    serverId: string;
  };
  if (status.serverId !== self.serverId)
    throw new Error(
      'Cannot connect to this Paseo host for workspace labels. Check the daemon home configuration.',
    );
  const { endpoint, options } = localTransport(status);
  const client = createHostClient(endpoint, {
    clientId: 'paseo-jira-sprint-workspace',
    clientType: 'cli',
    ...options,
    logger: { debug() {}, info() {}, warn() {}, error() {} },
  });
  try {
    await client.connect();
  } catch (error) {
    await client.close();
    throw error;
  }
  return { client, home: status.home, serverId: self.serverId };
}

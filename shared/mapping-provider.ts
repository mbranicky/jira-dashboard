import type { PaseoApi } from '@getpaseo/client';
import type { Mapping } from './contracts';

export class MappingCompatibilityError extends Error {}

// Import and Start work must agree on exactly which models, modes and isolation a host supports.
export async function resolveMappingProvider(
  providers: PaseoApi['providers'],
  project: { projectRootPath: string; projectKind: string },
  mapping: Mapping,
) {
  if (!mapping.isolation)
    throw new MappingCompatibilityError('Choose workspace isolation in Settings.');
  if (mapping.isolation === 'worktree' && project.projectKind !== 'git')
    throw new MappingCompatibilityError(
      'This Paseo project is not a Git repository. Choose project-directory isolation.',
    );
  const provider = mapping.provider.split('/')[0];
  const models = await providers.listModels(provider, { cwd: project.projectRootPath });
  if (models.error)
    throw new MappingCompatibilityError(
      `Cannot load models for ${provider}. Check the provider in Paseo.`,
    );
  const selected =
    mapping.model ||
    mapping.provider.split('/').slice(1).join('/') ||
    models.models?.find((m) => m.isDefault && m.isSelectable !== false)?.id;
  if (!selected)
    throw new MappingCompatibilityError(
      'This provider has no advertised default model. Specify a model in the mapping.',
    );
  if (
    !models.models?.some(
      (m) => m.isSelectable !== false && (m.id === selected || m.aliases?.includes(selected)),
    )
  )
    throw new MappingCompatibilityError('The configured model is unavailable. Check the mapping.');
  if (mapping.modeId) {
    const modes = await providers.listModes(provider, { cwd: project.projectRootPath });
    if (modes.error || !modes.modes?.some((mode) => mode.id === mapping.modeId))
      throw new MappingCompatibilityError(
        'The configured agent mode is unavailable. Check the project mapping.',
      );
  }
  return `${provider}/${selected}`;
}

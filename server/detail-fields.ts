import { z } from 'zod';

export const detailFields =
  'description,assignee,reporter,duedate,created,updated,issuelinks,subtasks,components,versions,resolution,resolutiondate,timetracking';
export const workspaceFields =
  'summary,status,issuetype,priority,project,parent,fixVersions,labels,' + detailFields;

export function boardPointsField(board: unknown) {
  const result = z
    .object({
      estimation: z.object({
        field: z.object({
          fieldId: z.string().regex(/^customfield_\d+$/),
          displayName: z.string(),
        }),
      }),
    })
    .safeParse(board);
  const field = result.data?.estimation.field;
  return field && /^story points?( estimate)?$/i.test(field.displayName.trim())
    ? field.fieldId
    : undefined;
}

const named = z.object({ name: z.string() });
export function extraIssueFields(fields: Record<string, unknown>, pointsIds: string[]) {
  const points = pointsIds.map((id) => fields[id]);
  const tracking = z
    .object({
      originalEstimate: z.string().optional(),
      remainingEstimate: z.string().optional(),
      timeSpent: z.string().optional(),
    })
    .safeParse(fields.timetracking).data;
  return {
    storyPoints:
      points.find((v): v is number => typeof v === 'number' && Number.isFinite(v)) ??
      (points.includes(null) ? null : undefined),
    components: z
      .array(named)
      .safeParse(fields.components)
      .data?.map((v) => v.name),
    affectsVersions: z
      .array(named)
      .safeParse(fields.versions)
      .data?.map((v) => v.name),
    resolution: named.safeParse(fields.resolution).data?.name,
    resolved: typeof fields.resolutiondate === 'string' ? fields.resolutiondate : undefined,
    ...tracking,
  };
}

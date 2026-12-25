import { useState } from 'react';
import type { PluginScreenProps } from '@getpaseo/plugin/client';
import type { Board } from '../shared/contracts';
import { canStartWork } from '../shared/work-eligibility';
import { IssueRelationships } from './related-inspector';
import { RelatedAction } from './related-actions';
import { Action } from './settings-ui';
import { IconAction } from './icon-action';
import { StartWork } from './start-work';

type Props = Pick<PluginScreenProps, 'theme' | 'navigation'> & {
  hostId: string;
  revision: string;
  board: Board;
  mapped: string[];
  visible: string[];
  compact: boolean;
  backlog: boolean;
  onStarted: () => void;
};
export function NewIssue({
  hostId,
  revision,
  theme,
  board,
  mapped,
  visible,
  compact,
  backlog,
  navigation,
  onStarted,
}: Props) {
  const [open, setOpen] = useState(false);
  const show = () => setOpen(true);
  return (
    <IssueRelationships
      source={backlog ? 'backlog' : 'board'}
      theme={theme}
      trigger={(inspect) => (
        <>
          {compact ? (
            <IconAction theme={theme} label="Create issue" icon="Plus" onPress={show} />
          ) : (
            <Action theme={theme} icon="Plus" label="Create issue" onPress={show} />
          )}
          {open ? (
            <RelatedAction
              ctx={{ theme, revision, hostId, issueKey: '' }}
              mode="standalone"
              suggestions={[...mapped, ...visible]}
              sprints={board.sprints}
              inspect={inspect}
              close={() => setOpen(false)}
              afterCreate={(key) => {
                const issue = board.issues.find((i) => i.key === key);
                if (
                  !issue ||
                  !board.selectedSprintId ||
                  !mapped.includes(issue.projectKey) ||
                  !canStartWork(issue)
                )
                  return null;
                return (
                  <StartWork
                    issueKey={key}
                    theme={theme}
                    showLabel
                    canStart
                    mappingReady
                    navigation={navigation}
                    sprintId={board.selectedSprintId}
                    linkedWorkspace={issue.linkedWorkspace}
                    onStarted={onStarted}
                    footer={null}
                  />
                );
              }}
            />
          ) : null}
        </>
      )}
    />
  );
}

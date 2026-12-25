import { useState } from 'react';
import { Text, View } from 'react-native';
import { Action } from './settings-ui';
import { type Context, Input, Note, row, useSubmit } from './action-controls';
import type { JiraComment } from '../shared/comments';
import { type } from './design';
import { radii } from './radii';

export function EditComment({
  ctx,
  comment,
  identity,
  refresh,
  disabled,
}: {
  ctx: Context;
  comment: JiraComment;
  identity: { site: string; accountId: string };
  refresh: () => void;
  disabled: boolean;
}) {
  const { theme, revision } = ctx,
    c = theme.colors;
  const [draft, setDraft] = useState<typeof comment.edit>(),
    [preview, setPreview] = useState(false);
  const submit = useSubmit(ctx, 'editComment');
  if (!draft)
    return comment.edit && comment.edit.accountId === identity.accountId ? (
      <Action
        theme={theme}
        icon="Pencil"
        label="Edit comment"
        disabled={disabled || submit.blocked}
        onPress={() => {
          setDraft(comment.edit);
          setPreview(false);
          submit.reset();
        }}
      />
    ) : null;
  const changed = comment.edit?.version !== draft.version;
  return (
    <View
      testID="edit-comment"
      style={{
        width: '100%',
        gap: 8,
        padding: 12,
        backgroundColor: c.surface1,
        borderRadius: radii.card,
      }}
    >
      <Text style={{ ...type.meta, color: c.foregroundMuted }}>
        {comment.author} · {comment.restricted ? 'Restricted audience' : 'Original audience'}
        {draft.prefix ? ' · ' + draft.prefix.label : ''}
      </Text>
      {preview ? (
        <Text selectable style={{ ...type.body, color: c.foreground }}>
          {draft.text}
        </Text>
      ) : (
        <Input
          multi
          theme={theme}
          label="Edit comment"
          value={draft.text}
          update={(text) => setDraft({ ...draft, text })}
        />
      )}
      {changed || submit.error ? (
        <Note theme={theme} error>
          {changed ? 'This comment changed. Copy your draft before reloading.' : submit.error}
        </Note>
      ) : null}
      <View style={{ ...row, justifyContent: 'flex-end' }}>
        <Action
          theme={theme}
          label="Cancel"
          disabled={submit.busy}
          onPress={() => setDraft(undefined)}
        />
        <Action
          theme={theme}
          label={preview ? 'Back' : 'Preview'}
          disabled={submit.busy || !draft.text.trim()}
          onPress={() => setPreview(!preview)}
        />
        <Action
          theme={theme}
          label="Save comment"
          primary
          busy={submit.busy}
          disabled={
            changed || submit.blocked || !draft.text.trim() || draft.text === comment.edit?.text
          }
          onPress={() =>
            void submit.save(
              {
                kind: 'editComment',
                body: draft.text,
                commentId: comment.id,
                version: draft.version,
              },
              { ...identity, revision },
              () => {
                setDraft(undefined);
                refresh();
              },
            )
          }
        />
      </View>
    </View>
  );
}

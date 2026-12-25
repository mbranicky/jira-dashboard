# Jira connection setup and API token scopes

This is the official connection guide for Jira Sprint Workspace. It covers credentials, required API scopes and token replacement for the supported Jira Cloud REST connection. No hosted authentication service, Atlassian password or MCP connection is required.

These API token scopes apply only to REST. For OAuth connections, see [Atlassian MCP](MCP_SETUP.md) or [Teamwork Graph CLI](TWG_SETUP.md).

## Configure the connection

1. Create a scoped Jira API token using the checklist below.
2. Create a private `jira.env` file on the machine running your Paseo daemon. You may choose its location; keep it outside the project repository, for example `~/.config/paseo/jira-dashboard/jira.env`.
3. Add the token owner's email and token to that file:

   ```dotenv
   JIRA_EMAIL=your.work.email@example.com
   JIRA_API_TOKEN=your-scoped-api-token
   ```

4. On macOS/Linux, restrict the file to its owner with `chmod 600 /absolute/path/to/jira.env`. On Windows, restrict access through file permissions. Never commit this file or share its contents.
5. Open Jira Sprint Workspace connection settings. Enter your full Jira Cloud board URL and the **absolute path** to the secret file. Expand `~` to your actual home directory; the plugin requires an absolute path. For remote Paseo hosts, this is a path on the daemon machine, not your phone or desktop client.
6. Use **Test connection** to check the entered values without saving or writing to Jira, then save and refresh the dashboard. The workspace Jira issue tab uses the same connection.

A board URL looks like `https://your-company.atlassian.net/jira/software/c/projects/PROJECT/boards/123`. The plugin supports one Jira Cloud site. The board determines columns and sprints; sprints show only issues assigned to the token owner. **Backlog** shows every backlog issue that account can see on the board, including unassigned work. Workspace issue lookup can read other issues visible to that account. Authorized Paseo clients connected to the host share that account's Jira view.

[Start with the complete list](#all-44-scopes-in-alphabetical-order) or grant only the features you use. The dashboard starts with 12 read scopes. Transitions add eight, comments and attachments add seven, the six issue actions add ten and reading the backlog adds one. That gives **38 scopes**. [Worklogs](#manual-worklogs) add four, for **42 scopes**.

**Story points** can require two more reads. When the board configuration identifies its story points field, the plugin uses that field directly. Otherwise it looks up the [Jira field catalog](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-fields/#api-rest-api-3-field-get). Add `read:field:jira` and `read:project-category:jira` for that fallback. Without them the board still loads, but the estimate can be missing. If you already have 42 scopes and see the expected estimates, you can keep your token.

**44 scopes** cover every REST endpoint including both optional sets. One Jira token fits within [Atlassian’s documented limit of 50 scopes per token](https://jira.atlassian.com/browse/ID-9094), with six slots left. Project preferences, settings transfer and Paseo notifications use no Jira scopes.

For **Jira history**, include `read:issue.changelog:jira`, `read:issue-meta:jira` and `read:avatar:jira`. Expand the section in issue details to request the first page. A successful board connection alone does not verify history access.

## Complete token scope checklist

Create a **new API token with scopes**, selecting **Jira** (not Atlassian MCP or MCP V2), at [Atlassian API tokens](https://id.atlassian.com/manage-profile/security/api-tokens).

Existing token scopes cannot be edited. To change scopes, create a replacement token with the complete applicable list below, replace `JIRA_API_TOKEN` in your configured `jira.env` file, verify the connection, then revoke the superseded token. Keep `JIRA_EMAIL` set to the token owner's email. Do not paste tokens into chat. Keep the file owner-only (`chmod 600`), owned by the Paseo host user, and use a regular file rather than a symlink. The plugin reads credentials on each request; use Refresh after replacement.

### All 44 scopes in alphabetical order

Choose these for full REST coverage. For a smaller token, see the [38-scope list](#combined-checklist-for-the-dashboard-and-issue-actions-38-scopes) and the optional sets above.

```text
read:application-role:jira
read:attachment:jira
read:audit-log:jira
read:avatar:jira
read:board-scope.admin:jira-software
read:board-scope:jira-software
read:comment.property:jira
read:comment:jira
read:field-configuration:jira
read:field:jira
read:group:jira
read:instance-configuration:jira
read:issue-details:jira
read:issue-link-type:jira
read:issue-meta:jira
read:issue-security-level:jira
read:issue-worklog.property:jira
read:issue-worklog:jira
read:issue.changelog:jira
read:issue.remote-link:jira
read:issue.transition:jira
read:issue.vote:jira
read:issue.watcher:jira
read:issue:jira
read:jql:jira
read:permission:jira
read:project-category:jira
read:project-role:jira
read:project:jira
read:sprint:jira-software
read:status:jira
read:user:jira
write:attachment:jira
write:board-scope:jira-software
write:comment.property:jira
write:comment:jira
write:issue-link:jira
write:issue-worklog.property:jira
write:issue-worklog:jira
write:issue.property:jira
write:issue.remote-link:jira
write:issue.watcher:jira
write:issue:jira
write:sprint:jira-software
```

### Upgrading from 2.1.0

If you used the previous 27-scope list, add these 11 scopes for the new features. Keep the four worklog scopes if needed. The two optional story point scopes above cover an existing fallback. If you already granted `read:permission:jira` for diagnostics, keep it once.

| Action                                                                                                                                                                                                           | Additional granular scopes                                                                         | Jira checks                                                                                                                                                                                          |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Read the board backlog](https://developer.atlassian.com/cloud/jira/software/rest/api-group-board/)                                                                                                              | `read:board-scope:jira-software`                                                                   | Keep `read:issue-details:jira` from the dashboard list. The board configuration and backlog write scopes have different names.                                                                       |
| [Create an issue, related issue or subtask](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues/)                                                                                       | `write:comment.property:jira`                                                                      | Browse projects and Create issues in the target project. Related issues also need the link scopes below. A subtask needs an eligible parent in that project.                                         |
| [List link types](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-link-types/) and [link issues](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-links/) | `read:issue-link-type:jira`, `write:issue-link:jira`                                               | Browse both issues and have Link issues for the relevant direction.                                                                                                                                  |
| [Edit your own comments](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-comments/)                                                                                                  | `read:permission:jira`                                                                             | The plugin checks Edit own comments or Edit all comments before offering Edit on your own supported comments. The existing `write:comment:jira` scope covers the update.                             |
| Move to a [sprint](https://developer.atlassian.com/cloud/jira/software/rest/api-group-sprint/) or the [backlog](https://developer.atlassian.com/cloud/jira/software/rest/api-group-backlog/)                     | `write:sprint:jira-software` for sprint moves, `write:board-scope:jira-software` for backlog moves | [Edit and Schedule issues](https://support.atlassian.com/jira-cloud-administration/docs/how-permissions-interact-with-each-other/). This changes sprint membership independently of workflow status. |
| [View and add web links](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-remote-links/)                                                                                              | `read:issue.remote-link:jira`, `write:issue.remote-link:jira`                                      | Browse the issue and have Link issues to add a reference.                                                                                                                                            |
| [Watch and unwatch](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-watchers/)                                                                                                       | `read:issue.watcher:jira`, `write:issue.watcher:jira`                                              | Browse the issue. Watching must be enabled. Only the connected account's subscription changes.                                                                                                       |

The Create issue endpoint requires `write:comment.property:jira` even when you create an issue without a comment. Unwatch uses the watcher write scope. None of these actions requires a delete scope.

**Create issue** in the Sprint and Backlog headers uses the same REST scopes as existing issue creation. You can reuse a token with the full list above. Standalone creation needs no link permission. REST checks project permissions before listing issue types. MCP and TWG require Jira changes to be enabled and use the types and fields available through the connected account.

The form supports custom text, rich text, numbers, dates and single or multiple choices. A required field without a supported editor blocks submission and is named in the form. TWG can omit standard required fields from its metadata. If your issue type requires a parent, enter its key under **More fields**. TWG offers self-assignment or the Jira default.

### Combined checklist for the dashboard and issue actions (38 scopes)

```text
read:application-role:jira
read:attachment:jira
read:audit-log:jira
read:avatar:jira
read:board-scope.admin:jira-software
read:board-scope:jira-software
read:comment.property:jira
read:comment:jira
read:field-configuration:jira
read:group:jira
read:instance-configuration:jira
read:issue-details:jira
read:issue-link-type:jira
read:issue-meta:jira
read:issue-security-level:jira
read:issue.changelog:jira
read:issue.remote-link:jira
read:issue.transition:jira
read:issue.vote:jira
read:issue.watcher:jira
read:issue:jira
read:jql:jira
read:permission:jira
read:project-role:jira
read:project:jira
read:sprint:jira-software
read:status:jira
read:user:jira
write:attachment:jira
write:board-scope:jira-software
write:comment.property:jira
write:comment:jira
write:issue-link:jira
write:issue.property:jira
write:issue.remote-link:jira
write:issue.watcher:jira
write:issue:jira
write:sprint:jira-software
```

### How to read the diagnostic report

In **Settings → Jira connection**, choose **Test connection**, then **Diagnostic report**. The test uses the values in the form without saving them. It sends only GET requests to Jira. It never submits a test change.

- **Board backlog** checks a single page for one visible issue, without an assignee restriction. An empty page is a successful read. This optional check runs separately from the eight REST connection checks, so unavailable backlog access does not prevent sprint use. For a scope mismatch compare the two backlog scopes above, then rerun **Test connection**.
- **Read check** shows what Jira returned for issue and subtask types, link types, comments, sprint access, web links and your watch status. A project may offer no subtask type even if you have Create issues.
- **Jira permission** uses [Get my permissions](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-permissions/) on the first assigned issue in the active sprint, falling back to an available future sprint when there is no active sprint. **Connection results** identifies the sample. The shareable **Diagnostic report** omits the key and personal details. A different project, target issue or comment can have different permissions.
- **Issue permission not checked** means Jira did not confirm a grant or denial. With no assigned issue, rerun the test when the checked sprint contains one. For a scope mismatch, use **Show token scopes**, compare the suggested scopes with your token and replace it if needed. Update `JIRA_API_TOKEN` in the configured file, choose **Test connection** again and refresh the board.
- **Permission granted** describes the account's permission on the sample. A read-only check cannot establish write scopes, workflow conditions, target eligibility or the outcome of an actual change. A successful board check can coexist with limited access to optional actions.

### Required for dashboard and workspace issue details (12 scopes)

```text
read:application-role:jira
read:audit-log:jira
read:avatar:jira
read:board-scope.admin:jira-software
read:field-configuration:jira
read:group:jira
read:issue-details:jira
read:issue-meta:jira
read:jql:jira
read:project:jira
read:sprint:jira-software
read:user:jira
```

These cover the assigned-sprint board, dashboard details modal and independent workspace issue panel. These reads do not need write scopes. Play creates or reuses a workspace and agent without changing Jira status. Comment posting and attachment uploads require their own write scopes below.

### Also required for board Jira status transitions (8 additional scopes)

Add **all eight** below to the twelve dashboard scopes for board drag-and-drop transitions (20 scopes total):

```text
read:issue:jira
read:issue-security-level:jira
read:issue.changelog:jira
read:issue.transition:jira
read:issue.vote:jira
read:status:jira
write:issue:jira
write:issue.property:jira
```

The extra read scopes cover the existing issue-status lookup and available transitions. The two write scopes cover the transition endpoint. Moving a card to a different column requests a Jira transition. The mapping's **Start work on move to column** option controls whether a successful move also starts work in Paseo; Play itself never changes Jira. No delete scope is needed. Jira account permissions and workflow rules still apply.

### Editing issue fields

Open **Jira fields → Edit fields** in dashboard details or the workspace Jira tab. The editor loads the current values and editable fields for that issue. Save sends the fields you changed. If someone edited one of those fields in the meantime, **Reload fields** loads their version for review. A confirmed reassignment can remove the issue from your assigned-sprint board.

The REST token needs access to issue edit metadata (`read:issue-meta:jira` and `read:field-configuration:jira`), issue updates and assignable-user search. The account also needs the relevant project permissions. [Jira issue endpoints](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues/) · [Assignable-user search](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-user-search/)

Atlassian MCP uses the connected site's editable-field metadata and assignable-user search. TWG offers assignee selection when its issue metadata supplies eligible accounts. When it cannot list them, the editor directs you to Jira for reassignment.

### Comments and attachments (7 additional scopes)

Add these seven to the twenty current-feature scopes above:

```text
read:attachment:jira
read:comment:jira
read:comment.property:jira
read:instance-configuration:jira
read:project-role:jira
write:attachment:jira
write:comment:jira
```

This corrects the earlier five-scope suggestion: comment endpoints also require `read:project-role:jira`; reading attachment enabled/size-limit settings requires `read:instance-configuration:jira`. The latter is for upload preflight, not the upload POST itself. Other comment/attachment dependencies (user, avatar, group, project and application-role reads) are already included in the current-feature list.

Read comments through the paginated per-issue GET endpoint. Do not use the bulk `POST /rest/api/3/comment/list` endpoint, whose documented granular scope list includes `delete:comment.property:jira`; that endpoint is unnecessary for this feature. Adding a normal comment does not require `write:comment.property:jira`.

Posting new comments and linked replies uses the verified Add comment endpoint. A linked reply is a top-level comment with a link to the original, clearly labelled in the editor; it is not a native threaded reply. Existing native threads are read through the dedicated comments endpoint, retaining `parentId` when present. The currently published Add comment schema does not document a parent-comment field. Linked replies preserve the original comment's visibility restriction; internal service-management comments must be replied to in Jira. [Atlassian's parent-ID tracking issue](https://jira.atlassian.com/browse/JRACLOUD-99839) documents the difference between search and dedicated comment reads.

Jira project permissions still apply: Browse projects, Add comments, and Create attachments as applicable, plus issue security and restricted-comment visibility. Attachment settings may disable uploads or impose size limits. Uploads use multipart form data with a `file` field and `X-Atlassian-Token: no-check`; credentials remain on the host. No comment posting or attachment upload was performed for this documentation verification.

### Endpoint coverage and sources

The table below lists the dashboard and issue action endpoints. Scope lists are endpoint-level requirements even when only selected fields are requested. The `admin` in the board configuration scope is part of a read scope. The plugin does not read audit logs or votes; those scopes appear in Atlassian's requirements for the search/issue endpoints.

| Endpoint                                                            | Required granular scopes                                                                                                                                                                                  |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET /rest/api/3/status                                              | read:status:jira                                                                                                                                                                                          |
| GET /rest/api/3/myself                                              | read:application-role:jira, read:group:jira, read:user:jira, read:avatar:jira                                                                                                                             |
| GET /rest/agile/1.0/board/{boardId}/configuration                   | read:board-scope.admin:jira-software, read:project:jira                                                                                                                                                   |
| GET /rest/agile/1.0/board/{boardId}/project                         | read:board-scope.admin:jira-software, read:project:jira                                                                                                                                                   |
| GET /rest/agile/1.0/board/{boardId}/sprint                          | read:sprint:jira-software                                                                                                                                                                                 |
| GET /rest/software/1.0/board/{boardId}/backlog                      | read:board-scope:jira-software, read:issue-details:jira                                                                                                                                                   |
| GET /rest/software/1.0/board/{boardId}/sprint/{sprintId}/issue      | read:sprint:jira-software, read:issue-details:jira, read:jql:jira                                                                                                                                         |
| GET /rest/api/3/search/jql                                          | read:issue-details:jira, read:audit-log:jira, read:avatar:jira, read:field-configuration:jira, read:issue-meta:jira                                                                                       |
| GET /rest/api/3/issue/{key}/changelog                               | read:issue.changelog:jira, read:issue-meta:jira, read:avatar:jira                                                                                                                                         |
| GET /rest/api/3/issue/{key}?fields=status                           | read:issue-meta:jira, read:issue-security-level:jira, read:issue.vote:jira, read:issue.changelog:jira, read:avatar:jira, read:issue:jira, read:status:jira, read:user:jira, read:field-configuration:jira |
| GET /rest/api/3/issue/{key}/transitions                             | read:issue.transition:jira, read:status:jira, read:field-configuration:jira                                                                                                                               |
| POST /rest/api/3/issue/{key}/transitions                            | write:issue:jira, write:issue.property:jira                                                                                                                                                               |
| GET /rest/api/3/issue/{issueIdOrKey}/comment                        | read:comment:jira, read:comment.property:jira, read:group:jira, read:project:jira, read:project-role:jira, read:user:jira, read:avatar:jira                                                               |
| POST /rest/api/3/issue/{issueIdOrKey}/comment                       | read:comment:jira, read:comment.property:jira, read:group:jira, read:project:jira, read:project-role:jira, read:user:jira, write:comment:jira, read:avatar:jira                                           |
| GET /rest/api/3/issue/{issueIdOrKey}/comment/{id}                   | read:comment:jira, read:comment.property:jira, read:group:jira, read:project:jira, read:project-role:jira, read:user:jira, read:avatar:jira                                                               |
| GET /rest/api/3/attachment/{id}                                     | read:attachment:jira, read:user:jira, read:application-role:jira, read:avatar:jira, read:group:jira                                                                                                       |
| GET /rest/api/3/attachment/content/{id}                             | read:attachment:jira                                                                                                                                                                                      |
| GET /rest/api/3/attachment/thumbnail/{id}                           | read:attachment:jira                                                                                                                                                                                      |
| GET /rest/api/3/attachment/meta                                     | read:instance-configuration:jira                                                                                                                                                                          |
| POST /rest/api/3/issue/{issueIdOrKey}/attachments                   | read:user:jira, write:attachment:jira, read:attachment:jira, read:avatar:jira                                                                                                                             |
| GET /rest/api/3/field                                               | read:field:jira, read:avatar:jira, read:project-category:jira, read:project:jira, read:field-configuration:jira                                                                                           |
| GET /rest/api/3/issue/{key}/editmeta                                | read:issue-meta:jira, read:field-configuration:jira                                                                                                                                                       |
| PUT /rest/api/3/issue/{key}                                         | write:issue:jira                                                                                                                                                                                          |
| GET /rest/api/3/user/assignable/search                              | read:issue:jira, read:project:jira, read:user:jira, read:application-role:jira, read:avatar:jira, read:group:jira                                                                                         |
| GET /rest/api/3/issue/{key}/worklog                                 | read:group:jira, read:issue-worklog:jira, read:issue-worklog.property:jira, read:project-role:jira, read:user:jira, read:avatar:jira                                                                      |
| POST /rest/api/3/issue/{key}/worklog                                | write:issue-worklog:jira, write:issue-worklog.property:jira, read:avatar:jira, read:group:jira, read:issue-worklog:jira, read:project-role:jira, read:user:jira, read:issue-worklog.property:jira         |
| GET /rest/api/3/mypermissions                                       | read:permission:jira                                                                                                                                                                                      |
| GET /rest/api/3/issue/createmeta/{project}/issuetypes and /{typeId} | read:issue-meta:jira, read:avatar:jira, read:field-configuration:jira                                                                                                                                     |
| POST /rest/api/3/issue                                              | read:issue:jira, write:issue:jira, write:comment:jira, write:comment.property:jira, write:attachment:jira                                                                                                 |
| GET /rest/api/3/issueLinkType                                       | read:issue-link-type:jira                                                                                                                                                                                 |
| POST /rest/api/3/issueLink                                          | write:comment:jira, write:issue:jira, write:issue-link:jira                                                                                                                                               |
| PUT /rest/api/3/issue/{key}/comment/{id}                            | read:avatar:jira, read:comment.property:jira, read:comment:jira, read:group:jira, read:project-role:jira, read:project:jira, read:user:jira, write:comment:jira                                           |
| POST /rest/agile/1.0/sprint/{sprintId}/issue                        | write:sprint:jira-software                                                                                                                                                                                |
| POST /rest/agile/1.0/backlog/issue                                  | write:board-scope:jira-software                                                                                                                                                                           |
| GET /rest/api/3/issue/{key}/remotelink                              | read:issue.remote-link:jira, read:status:jira                                                                                                                                                             |
| POST /rest/api/3/issue/{key}/remotelink                             | read:issue.remote-link:jira, write:issue.remote-link:jira, write:issue:jira                                                                                                                               |
| GET /rest/api/3/issue/{key}/watchers                                | read:avatar:jira, read:issue.watcher:jira, read:user:jira                                                                                                                                                 |
| POST or DELETE /rest/api/3/issue/{key}/watchers                     | write:issue.watcher:jira                                                                                                                                                                                  |

See [current user](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-myself/#api-rest-api-3-myself-get), [board and sprint reads](https://developer.atlassian.com/cloud/jira/software/rest/api-group-board/), [enhanced search](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-search/#api-rest-api-3-search-jql-get), [issue and transition operations](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues/), [comments](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-comments/), [attachments](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-attachments/), [full platform OpenAPI specification](https://dac-static.atlassian.com/cloud/jira/platform/swagger-v3.v3.json), [software OpenAPI specification](https://dac-static.atlassian.com/cloud/jira/software/swagger.v3.json).

The plugin discovers the cloud ID from the configured site's public `/_edge/tenant_info` endpoint without sending credentials. Authenticated calls go only to `https://api.atlassian.com/ex/jira/{cloudId}`. Redirects are rejected. The env file is parsed as data and never executed or loaded into the process environment.

## Troubleshooting and verification

- **Scope mismatch:** compare the token's selected scopes with the complete applicable checklist. Token scopes cannot be edited; create a replacement and update the configured file.
- **Credentials rejected:** check the email, token expiry and whether Jira was selected as the token product.
- **Access denied or no visible issue:** token scopes do not override Jira project permissions, issue security or comment visibility.
- **File cannot be read:** check the absolute path on the daemon host and owner-only permissions.
- **Status transition unavailable:** check the issue workflow and the account's Transition issues permission. The move dialog supports editable fields supplied by Jira. Unsupported fields are identified as requiring completion in Jira. Failed moves leave the issue in its original column.

After replacing a token, use Refresh. Validate reads before enabling board status transitions. Scope requirements here are verified against the official endpoint contracts; granting scopes alone does not establish that a particular account can perform every operation.

For developers, the repository's read-only connection harness can be run with Node 22 or newer:

```sh
npm run rest -- /absolute/path/to/jira.env 'https://your-company.atlassian.net/jira/software/c/projects/PROJECT/boards/123'
```

The harness performs GET requests and writes a private local result; it does not test comment posting, attachments or Jira transitions. Historical development results live in `prototype/VALIDATION.md` in the source repository.

### Attachment transfer limits and clients

Both issue details surfaces list attachments with filename, size, author and creation time. Safe raster images can be previewed. Desktop and browser clients can download files and select a single file for explicit upload. Native iOS/Android clients use Open/Upload in Jira because this plugin does not provide a native file picker.

In-app transfers are limited to 25 MiB per file and uploads also respect Jira’s configured limit. Larger files remain accessible in Jira. Credentials stay on the host; files transfer in bounded chunks. Uploads are not automatically retried after uncertain delivery. Refresh and check Jira before selecting the file again. Attachments are added to the issue, not a restricted comment. Deleting attachments and embedding them in comments are not supported.

Read-only verification on 2026-11-01 confirmed attachment listing, upload-limit discovery and downloading an existing attachment for DEMO-7415. Upload behavior is covered by mocked tests; no test file was uploaded to Jira.

Local browser image previews: the attachment external action opens PNG, JPEG, GIF and WebP inline through a temporary server bound only to 127.0.0.1. Random preview URLs expire after five minutes, images remain in memory (25 MiB per file, 50 MiB combined), and plugin shutdown removes them. Jira tokens never enter the browser URL. A nonce probe checks that the selected host is reachable on the client’s loopback; mobile clients, remote hosts and failed local previews fall back to the existing in-app image preview. Non-image external actions continue to open the containing Jira issue. This supersedes the earlier external-action description for images.

### Start work status for board moves

Choose **Start work on move to column** in each project mapping. The selector lists unique configured board columns alphabetically. It reads the cached board configuration only, without requesting a project workflow or status-name catalog. All underlying Jira statuses in the selected column participate in the trigger. Jira still checks each issue's actual transitions. Existing saved individual status selections resolve to their containing column. Refresh columns bypasses the board configuration cache. No new token scopes are needed.

### Metadata caching

Only HTTP 200 responses containing valid JSON are cached in host memory. Workflow status names are cached for one hour; the remaining lifetimes are:

- Site/cloud ID: 24 hours, shared across board, issue, comments and attachments operations.
- Current-user identity: 1 hour.
- Board configuration: 10 minutes.

Caches are bounded, isolated by URL and credentials, coalesce concurrent requests and reset on plugin reload. Credential changes use a different cache key; secrets are never written to disk by this cache. Errors are not cached. Issue content, sprint lists, transitions and all writes remain fresh. The unused status-observation cache has been removed.

### Public distribution review

Research completed on 3 November 2026: **public-distribution clearance is not established**. Atlassian documents API tokens for personal scripts but warns against third-party apps collecting them. No explicit exception was found for our user-hosted, open-source plugin. Reading a user-owned secret file is a security distinction, not confirmed policy permission. See the [authentication policy review](ATLASSIAN_AUTH_POLICY.md) for official sources, implementation boundaries and the precise questions for Atlassian. The maintainer accepted this open question for npm 1.0.0. Submission to the Paseo directory remains pending written clarification or a supported authentication design.

### Credential security

See the [credential-handling audit](CREDENTIAL_SECURITY.md) for enforced file checks, credential lifetime, destination/redirect restrictions, cache isolation and safe errors. Tokens necessarily exist in host memory while authenticating; the plugin does not promise memory-free handling or secure erasure of JavaScript strings.

### Manual worklogs

Open **Worklogs** in issue details to view the entries Jira makes visible to your account. Choose **Log time** to enter minutes and review the issue, account, start time, UTC offset and remaining estimate before submitting. New entries use default issue visibility. If delivery is uncertain, open **Jira operations** and check the existing entry before logging time again.

Keep these four additional scopes if you use worklogs. Reading uses `read:issue-worklog:jira` and `read:issue-worklog.property:jira`. Submitting also uses `write:issue-worklog:jira` and `write:issue-worklog.property:jira`. The Jira project must allow time tracking and grant **Work on issues** to record time. [Jira worklog permissions and scopes](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-worklogs/)

### Local work timer

In an issue's **Worklogs**, choose **Start timer**. Pause and resume as needed, or choose **Stop and review** to create a local draft. You can navigate away while timing. Only one timer runs on this client at a time. Other devices track their own timers.

Review the recorded intervals, correct the duration in whole minutes, and add an optional comment. If the intervals span midnight, **Split by recorded date** prepares a separate entry for each date. Review and submit each entry individually. **Log time in Jira** is the only step that sends time to Jira.

After an interruption or a clock change, the timer pauses at its last observed time. Check the intervals before resuming. Desktop and browser clients keep drafts on this device. A **Session only** message indicates that local storage is unavailable. Use **Discard timer** to clear an unsent draft. For an uncertain submission, check **Jira operations** before resolving the entry.

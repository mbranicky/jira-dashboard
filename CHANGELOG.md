# Changelog

## 2.2.0

### Backlog and Jira issues

- Choose **Backlog** in the sprint picker to see everyone’s work, including unassigned issues. Search, filter and sort across pages without changing Jira rank or your sprint layout.
- Move issues between the backlog, active sprints and future sprints. Review the destination before submitting. Sprint membership changes leave workflow status, assignee and workspace intact.
- Create related issues and subtasks from issue details. Review the parent or link direction first. If Jira creates an issue but the link fails, use the returned key to finish linking it.
- Find and link existing issues, add named HTTPS references and watch or unwatch an issue with the connected Jira account.
- Edit your own supported comments while preserving their audience. Open Jira for edits that would lose formatting or visibility restrictions.

### Workspace preferences

- Duplicate a mapping’s agent settings and mark a preferred project for a Jira key. Play and Start work on move still let you choose another eligible destination. Existing linked workspaces open directly.
- Transfer project mappings, saved boards or saved views between hosts on the same Jira site. Preview a merge or replacement and resolve missing projects. Exports exclude credentials, notification choices, drafts, pins and device layouts.
- Opt in to Paseo notifications when a linked agent requests permission, fails or finishes a turn. Each category starts off. Notifications open the agent and omit prompts and issue details.

### Setup and compatibility

- Check backlog access, issue actions and available permissions in the read-only diagnostic report. The [REST upgrade guide](docs/JIRA_SETUP.md#upgrading-from-210) lists 11 additions to the previous 27 scopes. Worklogs add four scopes. Discovering the story points field when the board omits it adds two more.
- Retain REST, Atlassian MCP and Teamwork Graph CLI on Paseo 0.21.x and 0.22.x. Available actions depend on Jira permissions and the tools exposed by each connection.
- Update parse5 to 8.1.1 and Hono to 4.13.28. Patch Vite and semver in the development dependencies.

## 2.1.0

- Keep the last successful board visible during refresh failures. Automatic refresh pauses while hidden, backs off after errors and refreshes affected data after changes.
- Keep the board usable when an assigned sprint issue has a status outside every board column. Teamwork Graph and Atlassian MCP now show these issues under **Unmapped status**, matching REST. Thanks to Zachery Hostens for [#91](https://github.com/mbranicky/jira-dashboard/pull/91).
- Collapse individual, empty or finished columns. Sort by priority, issue key or recent workspace activity without changing Jira rank.
- Save sorting, collapsed columns, card spacing and column width with a view on this device. Shared searches and filters still work on other devices.
- Search Jira beyond the current sprint by key, URL or summary. Inspect related issues and subtasks in Paseo, then return to the original issue or results.
- Pin issues and revisit the last 20 opened issues per device, host, site and account. Clearing recent history keeps pins.
- Load Jira field history on demand with timestamps, authors, before and after values, pagination and incomplete-result notices.
- Press `.` for Commands, `/` for the board filter and `J` or `K` to update expanded details as you browse. Escape leaves the filter without clearing it.
- Tighten board and toolbar spacing and align connection and mapping controls with Paseo.
- Connect through Paseo 0.22’s local owner socket for workspace operations and retain the 0.21 credential fallback.
- Update the locked runtime dependencies for semver, WebSocket and Zod fixes.

Paseo 0.21.x and 0.22.x are supported with REST, Atlassian MCP and Teamwork Graph CLI. History access depends on Jira permissions and the tools available on the connection.

## 2.0.3

- Add compatibility with Paseo 0.21.x and move the supported window to 0.20.x and 0.21.x.

## 2.0.2

- Support Paseo 0.20.x, verified against exact 0.20.2 SDKs and an isolated 0.20.2 daemon and desktop app. No application code changed.
- Support follows the latest two stable Paseo release lines, now 0.19.x and 0.20.x (`>=0.19.0 <0.21.0`). Paseo 0.18.x is no longer supported.
- Raise the locked minimum SDK to 0.19.0 and run the latest-SDK CI job against 0.20.2. Keep all three Jira connection methods.

## 2.0.1

- Restore Jira operations on Windows by resolving the daemon’s receipt directory through `paseo.cmd`. Windows launch coverage now uses a temporary CLI fixture.
- Show story points and additional read-only Jira fields in dashboard details and the workspace Jira tab. Open the parent issue directly from its key.
- Clear finished entries from Jira operations while retaining pending changes and outcomes awaiting review.
- Place the Attention Inbox review and dismiss actions together, and remove redundant tooltips from external-link icons.

## 2.0.0

- Review assigned issues in the Attention inbox. Mappings can opt into a Jira status review after an agent finishes.
- Edit issue summaries, priorities, labels, due dates and assignees. Preview bulk field edits and review each issue’s transition before a bulk move.
- Review Jira-only moves and track queued, confirmed, failed and uncertain changes in Jira operations. Check an uncertain delivery before trying again.
- Browse paginated worklogs, record time manually or start a local timer. Review the issue, account, duration and estimate behavior before submitting. Interrupted timers pause for review, and multi-day intervals can be split by date.
- Inspect connection checks and issue-specific action permissions in Settings. REST, Atlassian MCP and Teamwork Graph CLI remain available on Paseo 0.18.x and 0.19.x.
- Refresh the dark-theme dashboard, settings and documentation gallery, including new previews of the inbox, bulk review and worklogs.
- Improve Start work and MCP credential storage on Windows hosts. Handle missing attachment fields and first-upload responses in MCP.

- Recognize existing active workspaces by an exact, unique Jira issue key across all Paseo projects when refreshing the sprint. Creation mappings no longer hide work created elsewhere before an issue entered the sprint. Preserve saved links and leave ambiguous matches unresolved.

## 1.4.5

- Refresh all 14 public screenshots in a consistent dark theme, with clearer framing and fictional product-team issues.
- Curate the README and plugin gallery around the board, docked details, agent activity, multi-repository selection and mobile browsing.

- Limit supported Paseo versions to the latest two stable release lines: 0.18.x and 0.19.x (`>=0.18.0 <0.20.0`). Older lines are no longer supported.
- Raise the locked minimum SDK to 0.18.0 and reduce CI to the minimum and latest supported SDKs. Keep all three Jira connection methods.

## 1.4.4

- Support Paseo 0.19.x, verified against exact 0.19.0 SDKs and an isolated daemon and desktop profile. Preserve 0.14.x through 0.18.x compatibility and the locked 0.14.0 minimum SDK.
- Add full 0.19.0 checks to the existing compatibility CI job while retaining earlier checks and required job names.
- Refresh compatible transitive dependencies: cross-spawn, ws and terser, addressing newly reported security advisories.

All three Jira connection methods remain supported. No application behavior or screenshots changed.

## 1.4.3

- Support Paseo 0.18.x, verified against exact 0.18.1 SDKs and an isolated 0.18.1 daemon and desktop profile. Preserve 0.14.x through 0.17.x compatibility.
- Add full 0.18.1 checks to the existing compatibility CI job while retaining all earlier checks and the locked 0.14.0 minimum SDK.
- Update the Cypress test dependency to 16.3.0 to fix test-run startup with Chrome 158.

All three Jira connection methods remain supported. No application behavior or screenshots changed.

## 1.4.2

- Fix expanded project mappings being clipped when opened through Settings → Plugins with Chat Polish enabled. Keep the form at its natural height instead of allowing text-field styling to constrain it.
- Add desktop and mobile regression coverage for the expanded form and Add destination placement.

All three Jira connection methods and the supported Paseo range remain unchanged. Verified the fix in Paseo 0.17.4; no live Jira writes.

## 1.4.1

- Support Paseo 0.17.x, verified against exact 0.17.1 SDKs and an isolated 0.17.1 daemon with the installed desktop app. Preserve compatibility with 0.14.x, 0.15.x and 0.16.x.
- Add full 0.17.1 checks to the existing compatibility CI job without removing earlier-version checks.
- Keep browser-only tooltip positioning in the web platform adapter; native tooltip behavior and visual styling are unchanged.

REST API, Teamwork Graph CLI OAuth and Atlassian MCP OAuth remain included. Jira writes are verified with mocks only.

## 1.4.0

- Show approval, running, review, done, error and idle icons on linked-workspace buttons. Cards and issue details share activity data; tooltips explain the state and clicking still opens the workspace.
- Distinguish review from done using Paseo attention metadata; keep unknown activity explicit rather than guessing completion.
- Present ambiguous Jira transitions as clear buttons in a full-width, compact desktop panel, with stacked accessible controls on mobile. Review and confirmation remain required before a Jira write.
- Render web tooltips above clipped card and column containers, keep them within the viewport and flip their placement when necessary without stealing focus.
- Refresh the screenshot gallery and visual tour with agent-state and transition-choice examples.

REST API, Teamwork Graph CLI OAuth and Atlassian MCP OAuth remain included. Paseo requirements stay `>=0.14.0 <0.17.0`. Jira writes are verified with mocks only.

## 1.3.2

- Move issues with existing workspaces without choosing a destination or restarting an agent. Required Jira fields and ambiguous transitions still prompt.
- Move linked cards immediately while Jira processes the request; restore their prior position on failure and retain confirmed positions through stale board refreshes.
- Run board and workspace preflight reads in parallel and avoid an extra transition lookup after a rejected direct move.
- Support Paseo 0.16.x while retaining 0.14.x and 0.15.x; verify exact 0.16.0 SDKs and an isolated 0.16.0 host.

REST API, Teamwork Graph CLI OAuth and Atlassian MCP OAuth remain included. Jira writes are tested with mocks only. Host and MCP upload limitations are unchanged.

## 1.3.1

- Add a violet Test workspace label for Jira Test issues alongside the existing Story and Bug labels.
- Add a default-on **Label workspaces by issue type** toggle per mapping destination, covering Play and Start work on move. Disabling it preserves existing labels and the In Progress label.
- Align the labeling toggle with adjacent dropdowns using Paseo's shared settings row, and refresh public screenshots.

REST API, Teamwork Graph CLI OAuth and Atlassian MCP OAuth remain included. Existing mappings default to enabled; Paseo requirements and host/upload limitations are unchanged. Jira writes remain mock-tested only.

## 1.3.0

- Map one Jira project to multiple Paseo projects, grouped in one Settings card with separate agent, skill and workspace preferences per destination.
- Choose the destination before Start work when several projects are mapped. Carry that choice through branch selection and workspace creation; open existing linked workspaces directly.
- Include destination selection in Start work on move. Reject missing, stale or unavailable destinations before a Jira transition, and keep existing active workspace links bound to their original project.
- Enable Save connection and Save mappings only when their respective settings differ from saved values. Reverting edits or saving successfully disables the button again; failed saves retain the draft for retry.

- Update locked Hono dependencies to compatible patched versions addressing dependency advisories.

Existing single-project mappings remain compatible. REST API, Teamwork Graph CLI OAuth and Atlassian MCP OAuth remain included; Paseo requirements and host/upload limitations are unchanged. Jira writes are tested with mocks only.

## 1.2.2

- Open Filters and Manage boards in anchored popovers without shifting the board. Keep filter dropdowns together and actions on a separate row; prevent flicker when opening nested menus with Native Polish enabled.
- Dock issue details beside the columns below the full-width toolbar, keeping search and board controls accessible.
- Share Start work progress between cards and details, preventing duplicate starts and updating both actions together.
- Show “Nothing selected” in the open panel when a successful refresh removes the selected issue. Preserve selection during filtering or failed refreshes.
- Refresh public screenshots and add a visual tour covering filters, board management and empty selection.

REST API, Teamwork Graph CLI OAuth and Atlassian MCP OAuth remain included. Paseo requirements remain `>=0.14.0 <0.16.0`; host coverage and mock-only write verification are unchanged.

## 1.2.1

- Consolidate dashboard, details and settings corners into a smaller shared radius system, with inset-aware nesting for columns, cards and controls.
- Match the card's Start work/Open workspace button corners to the details action. Preserve priority pills, circular avatars and mobile touch targets.
- Tighten compact card spacing and reduce title size. Select cards by clicking their background while keeping nested actions independent.
- Replace blue selection outlines and title underlines with theme-aware surfaces; show the focus ring only during keyboard navigation, without a mouse-down flash.
- Refresh the five public screenshots. Simplify CI job names and retain the lightweight Paseo 0.15.0 typecheck alongside full baseline/0.15.2 coverage.

REST API, Teamwork Graph CLI OAuth and Atlassian MCP OAuth remain included. Paseo requirements remain `>=0.14.0 <0.16.0`; host coverage and mock-only MCP upload limitations are unchanged.

## 1.2.0

- Show read-only linked workspace and agent activity on cards and in issue details, with attention filters for work needing input, running, finished or failed. Save these filters in board views.
- Add card actions for copying issue keys and Jira links, opening Jira, and navigating to linked workspaces.
- Browse previous/next issues in filtered board order, retaining issue-specific drafts and restoring focus. Mobile navigation uses a column picker with counts and previous/next controls.
- Combine display controls in Settings → Dashboard appearance: card spacing, desktop column width, parent/tag visibility and a live preview. Device-local preferences apply immediately, with an explicit session-only fallback when durable storage is unavailable.
- Simplify the toolbar with tooltip-labeled Filters and Views beside search, right-aligned filter options, and immediate checkbox selection.
- Add priority-colored pills, matching icons and slim card borders. Use lighter dashboard typography, compact action buttons, labeled Start work in details and reduced-motion-aware feedback.
- Refresh dashboard, detail, mobile and connection screenshots and add an appearance settings preview.

REST API, Teamwork Graph CLI OAuth and Atlassian MCP OAuth remain included. Paseo requirements remain `>=0.14.0 <0.16.0`. Host support and MCP upload limitations are unchanged; no live Jira write testing was performed.

## 1.1.0

- Filter sprint issues by label, priority, issue type, parent and fix version with searchable multi-select menus. Save named filter/search views per board.
- Save and switch between boards on the same Jira site while retaining connection settings, project mappings and per-board sprint/search state.
- Show related issues and subtasks with relationship labels, statuses and compact Jira links.
- Navigate the desktop board with J/K, focus search with /, and open the focused issue with Enter. Shortcuts do not intercept editors or dialogs.
- Retain private comment and linked-reply drafts on this device, scoped to the host, Jira site, verified account and issue. Desktop/browser storage survives reloads; native mobile clients retain drafts only for the session. Uncertain delivery stays protected against accidental reposting.
- Refresh plugin and board-header icons; add section icons and accessible action tooltips. Compact controls and removable filter chips reduce header height, with responsive toolbar wrapping on smaller screens.

REST API, Teamwork Graph CLI OAuth and Atlassian MCP OAuth remain supported. Host coverage and MCP upload limitations are unchanged: macOS Apple silicon is verified, Ubuntu has automated coverage, other hosts remain unverified, and MCP uploads have mock-only verification.

## 1.0.0

First release under the display name **Jira Sprint Workspace**. The Paseo installation ID and npm package name are both `paseo-jira-sprint-workspace`. Existing development installations used `jira-dashboard`. See the [upgrade instructions](docs/GETTING_STARTED.md#updating-from-the-development-id).

- Connect to Jira Cloud through REST, Teamwork Graph CLI OAuth, or Atlassian MCP OAuth. Test board access before saving, and opt in to Jira changes when using either OAuth connection.
- Browse assigned issues by sprint, search by key or title, and return to the same search and mobile column after visiting a workspace.
- Create or reuse issue workspaces and agents with project-specific settings and an optional entry skill. Open matching manually created workspaces from the board.
- Read rich issue details in a modal, side panel or workspace tab. Post Markdown comments and linked replies, preview or download attachments, and upload files on supported clients. If comment delivery is uncertain, refresh the comments beside the retained draft before deciding whether to retry.
- Drag cards to request Jira workflow transitions. Review required fields and optionally start work after a successful move.

The verified Paseo host is macOS on Apple silicon. Linux has automated test coverage on Ubuntu. Windows and Intel Mac hosts are unverified. MCP attachment preview and download were verified on the Mac host. MCP uploads have been tested only with simulated responses. See [known limitations](docs/KNOWN_LIMITATIONS.md) for upload recovery and host credential storage.

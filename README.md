# Jira Sprint Workspace

Plan your backlog and work through your Jira sprint in Paseo. Start an agent from a ticket, review its work, update issues and log time from the board.

![Jira Sprint Workspace showing assigned issues in Open, In Progress and Done columns, with Start work and Open workspace actions](https://raw.githubusercontent.com/mbranicky/jira-dashboard/v2.2.0/assets/dashboard.png)

_Current dark-theme previews, captured from the plugin's real components with fictional issues. Paseo host controls may differ._

Run this command on your Paseo host to install 2.2.0.

```sh
paseo plugin install npm:paseo-jira-sprint-workspace@2.2.0
```

For an existing npm installation, run `paseo plugin update paseo-jira-sprint-workspace --version 2.2.0`. See the [release notes](https://github.com/mbranicky/jira-dashboard/releases) and [version tags](https://github.com/mbranicky/jira-dashboard/tags).

## New in 2.2.0

- **Plan from the [backlog](#backlog).** See everyone’s issues in Jira rank order, sort and search across pages, and move work into a sprint.
- **Update issues in [issue details](#issue-actions).** Create follow-ups and subtasks, link existing issues, move them between sprints, edit your comments, attach web links and manage Jira watches.
- **Reuse [workspace preferences](#workspace-preferences).** Duplicate a destination, preselect a repository, transfer saved settings between hosts and choose which agent events should notify you.

Upgrading from 2.1.0? Run **Test connection → Diagnostic report**. REST users can [compare the 11 additional scopes](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/docs/JIRA_SETUP.md#upgrading-from-210). Atlassian MCP and Teamwork Graph CLI use their existing sign-in methods.

## Backlog

Choose **Backlog** under **Follow active sprint** in the sprint picker. The list defaults to Jira rank and includes teammates’ and unassigned issues on this board. Use the arrows to page through results. Search by summary or issue key across the backlog, or choose **Filters → Assigned to me**. Your sprint filters stay separate.

![All assignees in the ranked backlog with priority, points and assignee columns](https://raw.githubusercontent.com/mbranicky/jira-dashboard/v2.2.0/assets/ranked-backlog.png)

Use **Sort backlog** to order all matching issues by priority (highest first), issue key, assignee or most recent Jira update. Changing the order returns to the first page and keeps your filters. The choice is saved on this device for the board, separately from your sprint layout. **Jira order** restores the original ranking. Sorting leaves Jira rank unchanged.

Select a row to inspect the issue. **Move to sprint** opens a review of the target sprint. Moving an issue leaves the assignee and status unchanged, so a teammate’s issue stays off your personal sprint board. Select a sprint or **Follow active sprint** to return.

## Issue actions

Choose **Create issue** in the Sprint or Backlog header (**+** on narrow screens). Search for a project or enter its key, choose an issue type and complete the required fields. **More fields** includes optional Jira fields such as Assignee, Parent and Sprint when available. Choose **Review** to check the values, then **Create issue** to submit.

Opening the form from a sprint does not automatically add the issue to that sprint. Open the returned key in Paseo even if the new issue falls outside your board filters. **Start work** is a separate choice for eligible issues assigned to you in the selected sprint.

Open an issue on the board and choose **Issue actions** (•••) beside the pin.

- **Create related issue** or **Create subtask** starts with the current project. Choose a Jira issue type, fill in the required fields and review the relationship or parent. Open the returned key in the plugin. If the link failed, use **Link issue** with that key to avoid creating a second issue.
- **Link issue** searches by key or summary. Check the direction in the preview. For example, “DEMO-123 blocks DEMO-141” means DEMO-141 depends on DEMO-123.
- **Move to sprint or backlog** changes sprint membership. The workflow status and workspace stay the same.
- **Watch status** manages notifications for the connected Jira account. Pinning remains a personal shortcut in Paseo.

![Review a new issue and check which issue blocks the other before creating it](https://raw.githubusercontent.com/mbranicky/jira-dashboard/v2.2.0/assets/review-related-issue.png)

[See the creation form, relationship preview and sprint move](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/docs/VISUAL_TOUR.md#issue-actions)

Use **Web links** in details to add a named HTTPS reference. In **Comments**, choose **Edit comment** on your own plain-text comments to preview and save a correction. For rich content or an audience that cannot be preserved, edit in Jira.

In **Jira connection**, select **Test connection → Diagnostic report** to check Jira permissions or tool support without writing to Jira. The [full alphabetical REST scope list](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/docs/JIRA_SETUP.md#all-44-scopes-in-alphabetical-order) includes worklogs and two optional reads for discovering the story points field. For MCP and TWG, enable Jira changes in Settings first. If **Jira operations** shows an unknown outcome, check Jira before allowing another attempt.

## Workspace preferences

Under **Project mappings**, expand a destination and choose **Duplicate** to reuse its agent settings. Give the copy a new name and project. For a Jira key with several destinations, turn on **Preferred destination** to preselect one. You can still change it before starting work.

Open **Workspace tools** in the plugin settings. Choose whether to receive notifications when a linked agent needs permission, fails or finishes a turn. Each option starts off. Select a notification to open the agent.

Use **Transfer settings** to move project mappings, saved boards or saved views between hosts connected to the same Jira site. Review the local projects and choose **Merge** or **Replace** before applying the import. Notification choices stay on the host. The exported JSON also excludes credentials, drafts, pins and device layouts.

![Opt-in agent notifications and a mapping import ready to merge](https://raw.githubusercontent.com/mbranicky/jira-dashboard/v2.2.0/assets/workspace-tools.png)

## Review work and log time

**Review work when an agent finishes.** Open the Attention inbox for approvals, failures and finished work. Enable completion review on a mapping to review the issue’s Jira status after the agent finishes. You choose whether to transition it.

![Attention inbox with issues waiting for input and inspection](https://raw.githubusercontent.com/mbranicky/jira-dashboard/v2.2.0/assets/attention-inbox.png)

**Change several issues together.** Select tickets, choose a field change or destination column, and preview the result for each issue. Resolve ambiguous transitions individually. Jira operations tracks each submission and flags uncertain deliveries for review.

![Bulk action review showing the proposed label on three selected issues](https://raw.githubusercontent.com/mbranicky/jira-dashboard/v2.2.0/assets/bulk-review.png)

**Log time from issue details.** Enter minutes manually or start a local timer. Pause and resume as needed, then review the intervals, comment and remaining estimate. Only **Log time in Jira** submits the entry.

![Worklogs with a stopped timer, reviewed duration and previous worklog](https://raw.githubusercontent.com/mbranicky/jira-dashboard/v2.2.0/assets/worklog-review.png)

## What you can do

- **Focus the board.** Filter by Jira fields and workspace activity, save views, and switch saved boards.
- **Follow agent activity.** See linked work that is running, needs input, finished or failed without opening each workspace.
- **Make the board comfortable.** Adjust card spacing, column width and visible metadata in Settings, with a live preview and device-local preferences. Browse issues with previous/next controls and mobile column navigation.
- **Follow your sprint.** See issues assigned to you in the columns configured on your Jira board. Follow the active sprint, select a future sprint, search issues, and refresh automatically.
- **Start work from an issue.** Play creates or reuses an issue-named workspace and agent in the mapped Paseo project. Existing branches and worktrees are reused; multiple matches open a choice dialog.
- **Choose the repository.** Map one Jira project to several Paseo destinations in a single settings card. Choose a destination before starting work or confirming a move that starts work; existing linked workspaces open directly. Refresh also discovers an existing active workspace with an exact, unique issue key in its name or title, even outside the configured creation destinations.
- **Choose how the agent starts.** Configure a provider, model, mode and workspace isolation per mapped destination. Optionally send an entry skill such as `/init-issue DEMO-123`, or leave it blank to open an agent without an initial prompt.
- **Keep Jira details close.** Open details in a modal or resizable dashboard side panel. Each workspace can also show its relevant issue in a dedicated **Jira** tab, detected from its workspace or agent name.
- **Discuss and share files.** Read comments, compose Markdown with preview, post linked replies, view attachments, preview images, and upload files on supported clients.
- **Move issues through their workflow.** Drag a card between columns. Jira determines allowed transitions; supported required fields appear in a dialog. A successful move into a configured column can also start work.

**Play does not change Jira status.** Dragging between columns requests a Jira transition. Changes made directly in Jira never launch an agent.

## A closer look

[See Jira search and recent issues](https://raw.githubusercontent.com/mbranicky/jira-dashboard/v2.2.0/assets/personal.png) · [See field history](https://raw.githubusercontent.com/mbranicky/jira-dashboard/v2.2.0/assets/history.png) · [See the command palette](https://raw.githubusercontent.com/mbranicky/jira-dashboard/v2.2.0/assets/commands.png)

The details panel sits beside the columns, below the full-width search and dashboard controls. It remembers its width and collapsed state during the client session. If a refresh removes the selected issue, it shows “Nothing selected” until you choose another card.

Use **Filter board** to narrow the issues already on your board. **Search Jira** beside it (next to the sprint picker on compact screens) also finds backlog, unassigned and other issues you can access on this Jira site. Enter a key, paste an issue URL or search for words in the summary. Add a project key to narrow the search. Open a result to inspect its fields and description, then choose **Back to results** to return to the same page. This view is read-only and leaves your sprint and filters unchanged.

In **Related issues and subtasks**, select a card to inspect the linked issue inside Paseo, even outside the sprint. **Back** retraces your steps. Close the inspector to return directly to the original issue with your draft and scroll position intact. The external-link icon still opens Jira.

Pin an issue from its details. Open **Search Jira** with an empty query to see pinned issues and the last 20 issues you opened. The trash icon beside **Recently opened** clears the list and keeps your pins. Only keys are saved on this device, separately for each Paseo host, Jira site and account.

Expand **Jira history** in issue details to compare old and new field values in chronological order. Choose **Load more changes** to continue. History depends on the connection and your access to that issue.

Use `J` and `K` to move between visible issues. An expanded details panel follows the focused card. With details closed or collapsed, press Enter to open the focused issue.

Choose **Commands** or press `.` on the board. Press `/` to focus the board filter. Escape leaves the filter and keeps your search. Shortcuts pause while you type. Type to find an issue, saved view, saved board or action. Enter runs the first available match and Escape closes the menu. Choose **Keyboard shortcuts** for the full list.

Click a column heading to collapse or expand it. **Board layout** sits beside Filters on desktop and Refresh on compact screens. Use it to collapse empty columns, collapse columns where all assigned issues are Done, or expand everything. Both shortcuts check the full sprint results before search and filters.

Sort cards within each column by priority, issue key or most recent workspace activity. Choose **Jira order** to restore the original order. The layout is saved per board on this device when local storage is available. Sorting never changes Jira rank. Dragging a card between columns still requests a Jira transition.

Choose **Filters → Save as view** to share a search and filters with everyone using this board on the host. **Include layout on this device** also remembers sorting, collapsed columns, card spacing and desktop column width locally. Turn it off to keep your current layout when opening the view. Older views and views opened on a different device apply search and filters only.

Open **Views** and use the pencil to update a view from the current board. **Restore board defaults** clears search and filters, expands all columns, returns to Jira order and uses your usual card sizing. It leaves saved views, tag and parent visibility, sprint selection and the details panel preference intact.

Automatic refresh pauses while the app is hidden. If a refresh fails, the board keeps your last results and shows when it will retry. The wait doubles after each failure up to 15 minutes, or your configured interval if longer. You can refresh manually at any time. A successful refresh restores your usual schedule.

![Jira issue description in the resizable dashboard side panel](https://raw.githubusercontent.com/mbranicky/jira-dashboard/v2.2.0/assets/details.png)

Choose the right repository when a Jira project has multiple destinations. Each destination keeps its own agent, entry skill and workspace settings.

![Choose between application and quality-assurance repositories before starting work](https://raw.githubusercontent.com/mbranicky/jira-dashboard/v2.2.0/assets/project-chooser.png)

Workspace buttons reflect approval, running, review and done states, so you can see which agent needs attention directly on the board.

[See agent activity on the board](https://raw.githubusercontent.com/mbranicky/jira-dashboard/v2.2.0/assets/agent-states.png) · [See grouped project mappings](https://raw.githubusercontent.com/mbranicky/jira-dashboard/v2.2.0/assets/mappings.png)

On narrow screens, details fill the screen with a fixed header and scrollable content. Description, attachments and comments collapse independently.

[Explore the visual tour](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/docs/VISUAL_TOUR.md) for multi-project mappings, destination selection, filters, saved boards, the empty-selection state and appearance controls.

[View the mobile preview](https://raw.githubusercontent.com/mbranicky/jira-dashboard/v2.2.0/assets/mobile.png) · [View settings](https://raw.githubusercontent.com/mbranicky/jira-dashboard/v2.2.0/assets/settings.png) · [View appearance controls](https://raw.githubusercontent.com/mbranicky/jira-dashboard/v2.2.0/assets/appearance.png)

## Get started

Requires **Paseo 0.21.x or 0.22.x**, Jira Cloud, and a scoped Jira API token, Teamwork Graph CLI OAuth, or Atlassian MCP OAuth. The verified Paseo host is macOS on Apple silicon. Linux has automated test coverage on Ubuntu. Windows and Intel Mac hosts are unverified. Support follows the latest two stable Paseo release lines (currently `>=0.21.0 <0.23.0`). For pre-1.0 Paseo, each `0.minor` line counts as a release line; from 1.0 onward, this means major-version lines. Older lines are no longer supported; the window advances with verified compatibility updates. Use Node 24 and npm on the daemon host; Git is required for worktree isolation.

To install this release from the public repository, use the matching Git tag.

```sh
git clone --branch v2.2.0 https://github.com/mbranicky/jira-dashboard.git
cd jira-dashboard
npm ci
npm run typecheck
paseo plugin install "$PWD"
```

Existing `jira-dashboard` installations should follow the [ID change instructions](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/docs/GETTING_STARTED.md#updating-from-the-development-id).

1. Open **Jira Sprint Workspace → Settings**.
2. Enter your Jira board URL and choose a connection.
   - **Teamwork Graph CLI:** sign in with OAuth on the Paseo host using a named profile. Follow the [Teamwork Graph setup guide](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/docs/TWG_SETUP.md); no API token file is needed. Enable **Allow Jira changes** for moves, comments and uploads.
   - **Atlassian MCP:** complete host-browser sign-in in Settings. For writes, enable **Allow Jira changes through MCP**, reconnect for additional consent, and save. See the [MCP setup guide](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/docs/MCP_SETUP.md) and its current workflow/upload limitations.
   - **REST API:** provide the absolute path to a private `jira.env` file. Follow the [token and scope guide](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/docs/JIRA_SETUP.md).
3. Select **Test connection** to check authentication, board, sprints and issue access, then **Save connection**. Settings stay open; use **Back to board** when ready.
4. Map each Jira project key to an existing Paseo project, choose the agent settings, and optionally name an entry skill.
5. Open an issue to inspect its details, or use Play to start work.

See the [complete first-time walkthrough](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/docs/GETTING_STARTED.md) for setup screenshots, branch reuse, labels and updates.

## Credentials and limits

Your API token stays in a private file on the daemon host and is sent to Atlassian for authentication. The plugin does not send the token to agents or require a hosted authentication service. Clients connected to that Paseo host share the token owner's Jira access. An entry skill runs through your selected agent provider and may access additional data according to your configuration.

TWG owns its OAuth credentials; the plugin does not read its credential files or extract tokens. TWG supports dashboard/details reads and local Start work. Jira changes are off by default. Enable them explicitly and check the diagnostic report for the actions your CLI supports. See the TWG setup guide for CLI-specific limitations.

MCP stores its OAuth grant in the host OS credential store; consent and write upgrades are explicit. MCP resolves name-only transition destinations through exact status lookup; ambiguous matches require Jira. MCP attachment preview and download were verified on macOS on Apple silicon. Uploads are available with Jira changes enabled and have been tested only with simulated responses. If the plugin cannot confirm an upload, refresh the issue’s attachments and check Jira before trying again. If the file is missing, you can upload it directly in Jira.

One Jira Cloud site is supported per host. Replies are new top-level Jira comments linked to the original; the dashboard renders recognized linked replies nested under their source comment. Attachment transfers are limited to 25 MiB and Jira's upload limit; native mobile clients have file-picker limitations. Comment drafts persist in device-local app/browser storage on desktop and web. Native clients or unavailable storage use an explicitly labelled session-only fallback. Drafts are scoped to the host, Jira site, verified account and issue.

See [known limitations](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/docs/KNOWN_LIMITATIONS.md) and [connection troubleshooting](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/docs/JIRA_SETUP.md#troubleshooting-and-verification). The [authentication policy review](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/docs/ATLASSIAN_AUTH_POLICY.md) records why public-distribution clearance for the local-token approach is not yet established and what clarification is needed.

See the [credential security audit](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/docs/CREDENTIAL_SECURITY.md) for host-side handling and its limits.

## Documentation

| Guide                                                                                                                                                                                                                   | What it covers                                                                          |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| [Getting started](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/docs/GETTING_STARTED.md)                                                                                                                      | Installation, Jira connection, project mappings and first workspace                     |
| [Atlassian MCP OAuth](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/docs/MCP_SETUP.md)                                                                                                                        | Host sign-in, write consent, connection checks and compatibility limits                 |
| [Teamwork Graph OAuth](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/docs/TWG_SETUP.md)                                                                                                                       | CLI installation, OAuth profiles, read diagnostics, opt-in writes and limitations       |
| [Jira setup and scopes](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/docs/JIRA_SETUP.md)                                                                                                                     | Complete token scopes, permissions, credentials and troubleshooting                     |
| [Connectivity options](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/docs/JIRA_CONNECTIVITY_OPTIONS.md)                                                                                                       | REST, MCP and CLI authentication alternatives and evaluation plan                       |
| [Known limitations](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/docs/KNOWN_LIMITATIONS.md)                                                                                                                  | Supported clients and current boundaries                                                |
| [Jira operation feedback](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/docs/DEV-35_OPERATIONS.md)                                                                                                            | Check progress, cancel unsent changes and recover when Jira returns an uncertain result |
| [Testing](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/docs/TESTING.md)                                                                                                                                      | Unit, integration and browser workflow tests using synthetic data                       |
| [Specification](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/SPECIFICATION.md) · [Design](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/DESIGN.md)                                                 | Behavior and interface decisions                                                        |
| [Changelog](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/CHANGELOG.md)                                                                                                                                       | Release history                                                                         |
| [Release checklist](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/.claude/plans/first-version-checklist.md) · [Security review](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/docs/SECRET_AUDIT.md) | Release readiness and audit evidence                                                    |

## Development

```sh
npm ci
npm run check
npm run test:ui
```

Browser tests require Google Chrome. Automated workflow tests use mocked Jira/Paseo services, require no credentials, and never connect to Jira Cloud or launch real agents. CI checks the minimum and latest supported Paseo SDKs and scans Git history for secrets. See the testing guide for details.

Licensed under [MIT](https://github.com/mbranicky/jira-dashboard/blob/v2.2.0/LICENSE). This is an independent plugin, not an Atlassian product.

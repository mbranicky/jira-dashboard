# A visual tour

All previews use the current charcoal dark theme with blue accents and fictional issues and accounts. They are captured from the plugin's components in a browser; Paseo's surrounding controls can differ. The December 2026 refresh uses the same compact selectors, aligned fields and regular-weight headings across the board, details and settings.

## Your sprint at a glance

Read priorities, parent issues, release tags and workspace activity without leaving the board. Start work from an issue or return to its existing workspace.

![A complete sprint board with seven fictional issues in the current dark theme](../assets/dashboard.png)

## Explore the backlog

Open the sprint picker and choose **Backlog** to see all issues you can access on this board, including unassigned work.

![Backlog in the sprint picker](../assets/backlog-picker.png)

The initial order follows Jira rank. Search and sort across pages without changing the rank or your sprint layout.

![Ranked issues with status, priority, story points and assignee](../assets/ranked-backlog.png)

Select a row to read its details or review a move into a sprint.

![Backlog and issue details side by side](../assets/backlog-details.png)

On a phone use **Sort backlog** beside Filters. **Jira order** restores the original ranking.

![Mobile sorting with Recently updated selected](../assets/backlog-sort-mobile.png)

## Issue actions

Choose **Create issue** in the Sprint or Backlog header, or **+** on a phone. Choose the project and issue type to see Jira’s required fields. Expand **More fields** to set optional values such as the assignee or sprint, then select **Review** before creating the issue.

| Desktop                                                                              | Phone                                                                      |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| ![Bug form with Teams and Issue Scope side by side](../assets/new-issue-desktop.png) | ![Bug form with fields stacked on a phone](../assets/new-issue-mobile.png) |

Open **Issue actions** beside the pin in issue details. The available choices depend on your connection and Jira permissions.

![Issue actions menu](../assets/issue-actions.png)

**Create related issue** asks for the fields required by the target issue type. Review the direction of the link before creating the issue.

![Create a test issue linked to the current issue](../assets/create-related-issue.png)

![Review the new issue and blocking relationship](../assets/review-related-issue.png)

For a subtask, check the parent. For two existing issues, choose **Link issue** and verify which issue blocks the other.

![Review the parent of a new subtask](../assets/create-subtask.png)

![Confirm that DEMO-123 blocks DEMO-141](../assets/link-issue.png)

**Move to sprint or backlog** changes sprint membership. It keeps the issue’s status and workspace.

![Moving work from the active sprint to a future sprint](../assets/move-sprint.png)

In **Comments**, edit your own supported comments while keeping the original audience. In **Web links**, save a named HTTPS link to a build or document.

![Editing your comment with its original audience](../assets/edit-comment.png)

![Issue references with a new link ready to save](../assets/web-links.png)

**Watch status** manages Jira updates for the connected account. Pins and Paseo agent notifications have separate controls.

![Jira confirms a watch subscription](../assets/watch-issue.png)

## Organize your board

Select **Board layout** to sort cards within each column. Here Done is collapsed and Priority puts urgent work first. Choose **Jira order** to restore the original order.

![Board sorted by priority with Done collapsed](../assets/layout.png)

In **Filters → Save as view**, select **Include layout on this device**. The host shares search and filters. The saved view lists any layout settings available locally.

![Two saved views, one with a local layout](../assets/views.png)

## Find an issue beyond your sprint

**Search Jira** accepts issue keys, Jira URLs and words from a summary. Narrow the results with a project key. **Back to results** restores the same page.

![Search results for project across Jira](../assets/search.png)

Select a related issue or subtask to inspect it read-only. Follow **Back** one step at a time or close the inspector to return to the original details.

![Read-only linked issue with a return button for DEMO-123](../assets/related.png)

Pin an issue from its details. Open **Search Jira** with an empty query to revisit pins and the last 20 issues you opened. The trash icon clears only recent history. Pins stay on this device for the current host, site and account.

![Pinned and recently opened issues](../assets/personal.png)

## Understand what changed

Expand **Jira history** to compare earlier and later values. Select **Load more changes** to continue through the timeline. History availability depends on the issue and your connection.

![Four changes to a sprint issue with authors and times](../assets/history.png)

## Navigate with Commands

Press `.` or select **Commands** to find actions, saved boards, views and issues. Press `/` to filter the board and Escape to leave the field. With details expanded, `J` and `K` update the panel immediately. Otherwise press Enter to open the focused card.

![Commands with actions, saved views and issue shortcuts](../assets/commands.png)

## Recover from a failed refresh

If Jira rate-limits a request, the last successful results stay visible. Check **Last synced** and the next retry time. You can refresh manually. Automatic polling pauses while hidden and resumes its normal interval after a successful read.

![Refresh warning with the last sync time and scheduled retry](../assets/refresh.png)

## Review and record work

The Attention inbox groups issues waiting for input or inspection. Open the linked workspace from an inbox entry.

![Attention inbox](../assets/attention-inbox.png)

Bulk actions show the current and proposed values for each selected issue before you apply a change.

![Review a bulk label edit](../assets/bulk-review.png)

Worklogs keeps the timer draft beside the issue’s time history. Review each interval and the remaining estimate before submitting.

![Review elapsed time before logging it](../assets/worklog-review.png)

## Details below the toolbar

The resizable details panel sits beside the columns. Search, sprint and board selection, filters, refresh and settings remain above both areas. The panel and columns scroll independently.

![Docked issue details beneath the full-width toolbar](../assets/details.png)

The Jira fields panel shows story points, version information and time estimates. Select the parent key to open that issue in Jira.

![Jira fields with a story point estimate and inline parent link](../assets/issue-fields.png)

When a successful refresh removes the selected issue from the board, the expanded panel shows **Nothing selected**. Selecting another card fills it again. Search filters and failed refreshes do not clear the selection.

![Empty expanded details panel after the selected issue leaves the board](../assets/empty-selection.png)

## Agent state on workspace buttons

The blue workspace button keeps its navigation action while its icon changes with Paseo activity: shield for approval, activity pulse for running, eye for review, checkmark for done, alert for errors and pause for idle. Hover or focus it for a descriptive tooltip. Activity refreshes every 15 seconds while visible and stays separate from Jira status. Cards and details use the same activity snapshot. Missing activity retains the open-workspace arrow; an idle agent is only labeled done when Paseo explicitly reports no pending attention.

![Approval, running, review and done workspace actions on fictional issues](../assets/agent-states.png)

## One Jira project, several repositories

Expand a destination and select **Duplicate** to copy the provider, model, mode, entry skill, isolation and labeling preference. Choose another project and name before saving. For a key with several projects, enable **Preferred destination** on one to preselect it whenever it is available. You can still pick another project.

Keep destinations together in one mapping card. Each destination has its own Paseo project, agent preferences, entry skill and workspace isolation. Save becomes available only when settings change.

![Two destinations grouped under one fictional Jira project](../assets/mappings.png)

When starting work on an issue with several destinations, choose a project before branch selection and creation. Start work on move also asks for the eligible destination before confirmation. Existing linked workspaces open directly.

![Project chooser before starting work](../assets/project-chooser.png)

## Workspace tools

Open **Settings → Plugins → Jira Sprint Workspace → Workspace tools** or scroll below Project mappings in dashboard Settings.

**Agent notifications** start off. Turn on **Needs input**, **Failed** or **Awaiting inspection** for linked agents on this host. Open the board after a plugin reload so Paseo can identify linked agents. Selecting a notification opens the agent. If notifications are unavailable, check the Attention inbox.

![Host notification switches and import preview for a preferred QA project](../assets/workspace-tools.png)

**Transfer settings** moves one section at a time. Export project mappings, saved boards or saved views as JSON. Treat the file as private because it can contain project names, skill names, searches and filters. It excludes connection credentials, notification preferences, drafts, pins and device layouts.

Import on a host connected to the same Jira site. Select the local project if the original ID is unavailable. Check the provider, skill and start column before applying. **Merge** skips existing entries. **Replace** removes existing entries in the selected section for this site and applies the import. Save a backup first if you need to restore them.

![Reviewing a project remapping on a phone](../assets/workspace-tools-mobile.png)

## Filters without moving the board

Open Filters next to search. Dropdowns stay on one row, with Clear filters and Save as view below. On narrow screens the dropdown row scrolls horizontally. Selections apply immediately; saved views let you return to a useful combination.

![Priority filtering and the Save as view form in an anchored popover](../assets/filters.png)

## Mobile details

On narrow screens, details use a full-screen view with a fixed header. Description, attachments and comments can be collapsed independently.

![Mobile issue details with comments](../assets/mobile.png)

## Appearance on your device

Choose card spacing and desktop column width, and whether to show parent issues and tags. The preview updates immediately. These preferences apply to this device for the current host.

![Appearance controls and a live example card](../assets/appearance.png)

## Workspace labels per destination

Enable **Label workspaces by issue type** to add Story, Bug or Test labels when starting work. The default is on. Each destination can opt out independently without removing existing labels.

![Mapping settings with the workspace labeling toggle](../assets/mapping-labels.png)

## Manage boards in place

The board-management button opens a compact form beside the board selector. Save a name and Jira board URL without moving the columns. Saved boards are shared on the host; changing boards retains the connection and project mappings.

![Manage boards popover with a fictional board name and URL](../assets/boards.png)

## Choose a Jira transition

When several Jira transitions lead to the target column, a full-width panel offers clear buttons. On a wide display, context and choices share one compact row. On mobile they stack with 44-pixel touch targets. Choosing a transition opens its review and confirmation step before any Jira write.

![Full-width Jira transition choices above the board](../assets/transitions.png)

## Move existing work immediately

Drag an issue with an existing workspace into its next column without choosing a project or restarting work. The card moves immediately while Jira processes it. A rejected move restores its previous position; required Jira fields or multiple transitions still prompt.

![A fictional issue already in its new column while Jira processes the move](../assets/move-pending.png)

## Connection diagnostics

REST API, Teamwork Graph CLI and Atlassian MCP are supported. Both examples use read-only connection tests. See [Getting started](GETTING_STARTED.md) for setup and [Jira setup](JIRA_SETUP.md) for authentication details.

The REST diagnostic report separates read checks from Jira grants. A grant alone cannot confirm the token’s write scopes. Use [the complete token checklist](JIRA_SETUP.md#all-44-scopes-in-alphabetical-order) if an action is missing.

![REST checks with sample scope and permission results](../assets/issue-diagnostics.png)

![MCP connection settings with successful read-only diagnostics](../assets/settings.png)

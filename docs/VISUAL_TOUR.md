# A visual tour

All previews use the current charcoal dark theme with blue accents and fictional issues and accounts. They are captured from the plugin's components in a browser; Paseo's surrounding controls can differ. The December 2026 refresh uses the same compact selectors, aligned fields and regular-weight headings across the board, details and settings.

## Your sprint at a glance

Read priorities, parent issues, release tags and workspace activity without leaving the board. Start work from an issue or return to its existing workspace.

![A complete sprint board with seven fictional issues in the current dark theme](../assets/dashboard.png)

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

Keep destinations together in one mapping card. Each destination has its own Paseo project, agent preferences, entry skill and workspace isolation. Save becomes available only when settings change.

![Two destinations grouped under one fictional Jira project](../assets/mappings.png)

When starting work on an issue with several destinations, choose a project before branch selection and creation. Start work on move also asks for the eligible destination before confirmation. Existing linked workspaces open directly.

![Project chooser before starting work](../assets/project-chooser.png)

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

REST API, Teamwork Graph CLI and Atlassian MCP are supported. The example below shows MCP's read-only connection test. See [Getting started](GETTING_STARTED.md) for setup and [Jira setup](JIRA_SETUP.md) for authentication details.

![MCP connection settings with successful read-only diagnostics](../assets/settings.png)

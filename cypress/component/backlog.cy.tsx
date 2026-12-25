import { mount } from 'cypress/react';
import { Harness, site, issue } from '../support/harness';
import { registryRpc, registryDetails } from '../support/registry-data';
const action = (name: string) => cy.get('[aria-label="' + name + '"]');
const list = () => cy.get('[data-testid="backlog-list"]');
const picker = () => action('Select sprint').click();
const rows = [
  'Keep search filters when sharing a board',
  'Show who owns a pending invitation',
  'Restore keyboard focus after closing the project picker',
  'Keep unsaved work when switching projects',
  'Preview changes to team permissions',
  'Allow project owners to archive inactive views',
  'Preserve the scroll position after a refresh',
  'Explain why an invitation expired',
  'Support multiple email addresses when inviting a team',
  'Update onboarding for new administrators',
  'Make disabled actions accessible to screen readers',
  'Identify duplicate workspaces before saving',
].map((s, n) => ({
  ...issue('DEMO-' + [187, 152, 146, 209, 204, 182, 193, 213, 167, 174, 157, 166][n], s),
  type: ['Story', 'Task', 'Bug'][n % 3],
  priority: ['High', 'Medium', 'High', 'Low', 'Medium'][n % 5],
  status: n % 3 ? 'Open' : 'Ready for development',
  assignee: ['Alex Morgan', 'Sam Taylor', null, 'Kai Novak', 'Sam Taylor', null][n % 6],
  points: [3, 2, 0, 5, null, 8][n % 6],
}));
function start(transport: 'rest' | 'twg' | 'mcp', width = 1220) {
  cy.viewport(width, 820);
  registryRpc();
  cy.intercept('POST', '/__rpc/board.backlog', (req) => {
    const { query, cursor } = req.body;
    const matches = [
      ...rows,
      {
        ...rows[1],
        key: 'DEMO-2048',
        priority: 'Highest',
        summary: 'Restore access to archived projects',
      },
    ].filter(
      (r) =>
        (!query.mine || r.assignee === 'Alex Morgan') &&
        r.summary.toLowerCase().includes(query.search.toLowerCase()),
    );
    const priorities = ['Highest', 'High', 'Medium', 'Low'];
    const byKey = (a: (typeof rows)[number], b: (typeof rows)[number]) =>
      a.key.localeCompare(b.key, 'en', { numeric: true });
    if (query.sort === 'priority')
      matches.sort(
        (a, b) => priorities.indexOf(a.priority) - priorities.indexOf(b.priority) || byKey(a, b),
      );
    if (query.sort === 'key') matches.sort(byKey);
    if (query.sort === 'updated') matches.reverse();
    if (cursor) expect(cursor).to.eq('next-' + query.sort);
    const start = cursor ? 12 : 0;
    req.reply({
      body: {
        issues: matches.slice(start, start + 12).map((r, n) => ({
          ...r,
          updated: new Date(Date.UTC(2026, 11, 15 - start - n, 10, 20)).toISOString(),
        })),
        total: matches.length,
        next: start + 12 < matches.length ? 'next-' + query.sort : null,
        checkedAt: '2026-12-01T10:00:00Z',
      },
    });
  }).as('readBacklog');
  cy.intercept('POST', '/__rpc/workspace.issue-read', (req) => {
    const issue = rows.find((r) => r.key === req.body.key)!;
    const details = {
      ...registryDetails,
      storyPoints: issue.points,
      assignee: issue.assignee,
      components: ['Boards'],
      richDescription: [
        {
          kind: 'paragraph',
          runs: [
            {
              text: 'When a teammate opens a shared board link, show the same search results and filters the sender was looking at.',
            },
          ],
        },
      ],
    };
    req.reply({ body: { site, issue, details } });
  });
  cy.intercept('POST', '/__rpc/issue.actions.inspect', (req) => {
    expect(req.body.request).to.deep.equal({ kind: 'planning', current: null });
    req.reply({
      body: {
        scope: { site, accountId: 'user', revision: '1' },
        meta: {
          sprints: [
            { id: '1', name: 'Sprint 24', state: 'active' },
            { id: '2', name: 'Sprint 25', state: 'future' },
          ],
        },
      },
    });
  });
  mount(<Harness transport={transport} mode="panel" preview twgWrites mcpWrites />);
}
function open() {
  picker();
  cy.contains('[role="button"]', 'Backlog').click();
  cy.wait('@readBacklog');
  list().should('be.visible');
}
for (const t of ['rest', 'mcp', 'twg'] as const)
  it(t + ' opens all assignees in Jira rank order and restores sprint filters', () => {
    start(t);
    action('Search issues').type('DEMO-124');
    cy.get('[data-testid="dashboard-header"]').invoke('height').as('height');
    open();
    cy.get('@height').then((h) =>
      cy.get('[data-testid="dashboard-header"]').invoke('height').should('equal', h),
    );
    action('Search issues').should('have.value', '');
    list().contains('Sam Taylor').should('be.visible');
    list().contains('Unassigned').should('be.visible');
    list().find('[data-testid=keyboard-issue-title]').first().should('contain', 'DEMO-187');
    if (t === 'rest')
      cy.get('[data-testid=board-content]')
        .parent()
        .screenshot('ranked-backlog', { overwrite: true });
    action('Next backlog page').click();
    list().contains('DEMO-2048').should('be.visible');
    action('Previous backlog page').click();
    list().contains('DEMO-187').should('be.visible');
    action('Filters').click();
    action('Assigned to me').click();
    cy.wait('@readBacklog');
    list().should('not.contain', 'Sam Taylor').and('not.contain', 'Unassigned');
    action('Close Filters').click();
    picker();
    cy.contains('Follow active sprint').click();
    list().should('not.exist');
    action('Search issues').should('have.value', 'DEMO-124');
    cy.contains('DEMO-124').should('be.visible');
  });
function chooseOrder(name: string) {
  action('Sort backlog').click();
  action(name).click();
}
const firstIssue = () => list().find('[data-testid=keyboard-issue-title]').first();
for (const transport of ['rest', 'mcp', 'twg'] as const) {
  it(
    transport + ' changes the full backlog order from a later page independently of sprint layout',
    () => {
      start(transport);
      action('Board layout').click();
      action('Issue key').click();
      open();
      action('Next backlog page').click();
      cy.wait('@readBacklog');
      firstIssue().should('contain', 'DEMO-2048');
      chooseOrder('Priority');
      cy.wait('@readBacklog').then(({ request }) => {
        expect(request.body.query.sort).to.eq('priority');
        expect(request.body.cursor).to.be.undefined;
      });
      firstIssue().should('contain', 'DEMO-2048');
      action('Previous backlog page').should('be.disabled');
      action('Sort backlog').click();
      action('Priority').should('have.attr', 'aria-pressed', 'true');
      action('Recent workspace activity').should('not.exist');
      action('Collapse empty columns').should('not.exist');
      if (transport === 'rest')
        cy.screenshot('sort-backlog', { capture: 'viewport', overwrite: true });
      action('Priority').click();
      action('Next backlog page').click();
      cy.wait('@readBacklog').its('request.body.cursor').should('equal', 'next-priority');
      firstIssue().should('contain', 'DEMO-209');
      picker();
      cy.contains('Follow active sprint').click();
      action('Board layout').click();
      action('Issue key').should('have.attr', 'aria-pressed', 'true').click();
      picker();
      cy.contains('[role="button"]', 'Backlog').click();
      action('Sort backlog').click();
      action('Priority').should('have.attr', 'aria-pressed', 'true');
      action('Jira order').click();
      firstIssue().should('contain', 'DEMO-187');
    },
  );
}
it('keeps the active search when changing order and follows that order with J', () => {
  start('rest', 1580);
  open();
  action('Search issues').type('project');
  cy.wait('@readBacklog');
  chooseOrder('Issue key');
  cy.wait('@readBacklog')
    .its('request.body.query')
    .should('include', { search: 'project', sort: 'key' });
  firstIssue().should('contain', 'DEMO-146').click();
  cy.realPress('j');
  cy.get('[data-testid=keyboard-issue-title][aria-expanded=true]').should('contain', 'DEMO-182');
  chooseOrder('Assignee');
  cy.wait('@readBacklog')
    .its('request.body.query')
    .should('include', { search: 'project', sort: 'assignee' });
  chooseOrder('Jira order');
});
for (const [width, height] of [
  [320, 568],
  [390, 820],
]) {
  it(`places backlog sorting between Filters and Jira operations at ${width}px`, () => {
    start('rest', width);
    cy.viewport(width, height);
    open();
    cy.get('[data-testid="board-toolbar"]').should((toolbar) => {
      const board = toolbar.find('[aria-label^="Board: "]')[0].getBoundingClientRect();
      expect(board.right).to.be.closeTo(toolbar[0].getBoundingClientRect().right, 1);
    });
    cy.get('[data-testid="dashboard-header"]').should((header) => {
      const bounds = (name: string) =>
        header.find(`[aria-label="${name}"]`)[0].getBoundingClientRect();
      const search = bounds('Search issues');
      const filters = bounds('Filters');
      const sort = bounds('Sort backlog');
      const operations = bounds('Jira operations');
      expect(search.width).to.be.at.least(100);
      expect(search.right).to.be.at.most(filters.left);
      expect(filters.right).to.be.at.most(sort.left);
      expect(sort.right).to.be.at.most(operations.left);
      expect(operations.right).to.be.at.most(width);
      for (const control of [search, filters, operations]) {
        expect(control.top + control.height / 2).to.be.closeTo(sort.top + sort.height / 2, 1);
      }
    });
    action('Sort backlog')
      .click()
      .then(([button]) => {
        const anchor = button.getBoundingClientRect();
        cy.get('[data-testid="popover-Sort backlog"]').should(([popover]) => {
          const menu = popover.getBoundingClientRect();
          expect(menu.right).to.be.closeTo(anchor.right, 1);
          expect(menu.top).to.be.at.least(0);
          expect(menu.bottom).to.be.at.most(height);
          expect(
            Math.min(Math.abs(menu.top - anchor.bottom), Math.abs(anchor.top - menu.bottom)),
          ).to.be.closeTo(4, 1);
        });
      });
  });
}
it('shows the latest Jira changes on a compact screen without adding a toolbar row', () => {
  start('rest', 390);
  open();
  cy.get('[data-testid="dashboard-header"]').invoke('height').as('height');
  chooseOrder('Recently updated');
  cy.wait('@readBacklog').its('request.body.query.sort').should('equal', 'updated');
  list().contains('Newest first').should('be.visible');
  firstIssue().should('contain', 'DEMO-2048');
  cy.get('@height').then((h) =>
    cy.get('[data-testid="dashboard-header"]').invoke('height').should('equal', h),
  );
  action('Sort backlog').click();
  cy.get('[data-testid="popover-Sort backlog"]').should((el) =>
    expect(el[0].getBoundingClientRect().right).at.most(390),
  );
  cy.screenshot('sort-backlog-mobile', { capture: 'viewport', overwrite: true });
  action('Jira order').click();
});
it('opens details, follows keyboard selection and reviews a backlog move without submission', () => {
  start('rest', 1580);
  picker();
  cy.contains('[role="button"]', 'Backlog').should('be.visible');
  cy.screenshot('backlog-picker', { overwrite: true });
  cy.contains('[role="button"]', 'Backlog').click();
  cy.wait('@readBacklog');
  list().contains('DEMO-187').click();
  cy.contains('Move to sprint').should('be.visible');
  cy.contains('When a teammate opens', { matchCase: false }).should('be.visible');
  cy.get('[data-testid=board-content]').parent().screenshot('backlog-details', { overwrite: true });
  cy.realPress('j');
  cy.get('[data-testid=keyboard-issue-title][aria-expanded=true]').should('contain', 'DEMO-152');
  cy.contains('Move to sprint').click();
  cy.get('[data-testid="issue-action-dialog"]')
    .should('contain', 'DEMO-152')
    .and('contain', 'Choose a sprint');
  cy.contains('Cancel').click();
});
it('searches the full backlog from a later page and resets pagination', () => {
  start('rest');
  open();
  action('Next backlog page').click();
  cy.wait('@readBacklog');
  list().contains('DEMO-2048').should('be.visible');
  action('Search issues').type('permissions');
  cy.wait('@readBacklog').its('request.body').should('not.have.property', 'cursor');
  list().contains('DEMO-204').should('be.visible');
  list().should('not.contain', 'DEMO-2048');
  action('Previous backlog page').should('not.exist');
});
it('keeps the compact list within a phone screen', () => {
  start('rest', 390);
  open();
  list().contains('Unassigned').should('be.visible');
  cy.document().then((doc) => expect(doc.documentElement.scrollWidth).to.be.at.most(390));
  cy.get('[data-testid=board-content]')
    .parent()
    .screenshot('ranked-backlog-mobile', { overwrite: true });
});
it('keeps the sprint picker usable when backlog access fails', () => {
  start('rest');
  cy.intercept('POST', '/__rpc/board.backlog', {
    statusCode: 500,
    body: { error: 'No backlog access' },
  }).as('readBacklog');
  open();
  list().contains('Retry').should('be.visible');
  picker();
  cy.contains('Follow active sprint').click();
  list().should('not.exist');
});

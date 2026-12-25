import { mount } from 'cypress/react';
import { ConnectionCheckResult } from '../../client/connection-check';
import type { SettingsTheme } from '../../client/settings-ui';

const theme = {
  colors: {
    accent: '#8ab4ff',
    foreground: '#f4f4f6',
    foregroundMuted: '#bfc3ce',
    surface2: '#383d49',
    border: '#484f5e',
    statusSuccess: '#83c69b',
    statusDanger: '#ef877b',
    statusWarning: '#e5b667',
  },
} as SettingsTheme;
for (const width of [390, 850, 1000]) {
  it('groups connection checks and unknown permissions at ' + width + 'px', () => {
    cy.viewport(width, 800);
    mount(
      <ConnectionCheckResult
        theme={theme}
        result={{
          ok: true,
          steps: [
            'Board URL',
            'Secret file',
            'Jira site',
            'Authentication',
            'Board access',
            'Sprint access',
            'Sprint issues',
            'Workspace issue search',
          ].map((label) => ({ label, state: 'passed', message: 'Verified' })),
        }}
      />,
    );
    cy.contains('Read connection verified').should('be.visible');
    cy.contains('Verified').should('exist');
    cy.screenshot('dev36-results-tabs-' + width, { overwrite: true });
    cy.contains('[role=tab]', 'Diagnostic report')
      .click()
      .should('have.attr', 'aria-selected', 'true');
    cy.contains('Read connection verified').should('not.exist');
    cy.contains('8 of 8 passed').should('be.visible');
    cy.contains('Jira actions').should('be.visible');
    cy.contains('Upload attachment').should('be.visible');
    cy.contains('Issue permission not checked').should('be.visible');
    cy.get('[data-testid="diagnostic-check"]').should((cells) => {
      const boxes = Array.from(cells, (cell) => cell.getBoundingClientRect());
      const columns = width === 390 ? 1 : width === 850 ? 3 : 4;
      boxes.forEach((box, index) => {
        expect(box.left).to.be.closeTo(boxes[index % columns].left, 1);
        expect(box.width).to.be.closeTo(boxes[0].width, 1);
      });
      expect(boxes[columns].top).to.be.greaterThan(boxes[0].top);
      expect(boxes[columns - 1].top).to.equal(boxes[0].top);
    });
    cy.document().then((doc) => expect(doc.documentElement.scrollWidth).to.be.at.most(width));
    cy.screenshot('dev36-report-' + width, { overwrite: true });
    cy.contains('[role=tab]', 'Connection results').click();
    cy.contains('Jira actions').should('not.exist');
  });
}

const sample = {
  backlog: 'missing-scope' as const,
  ok: true,
  steps: [
    'Board URL',
    'Secret file',
    'Jira site',
    'Authentication',
    'Board access',
    'Sprint access',
    'Sprint issues',
    'Workspace issue search',
  ].map((label) => ({ label, state: 'passed' as const, message: 'Verified' })),
  issuePermissions: {
    issueKey: 'EXAMPLE-432',
    move: true,
    comment: true,
    upload: true,
    create: true,
    subtask: true,
    link: true,
    editComment: true,
    planning: false,
    reference: true,
    watch: true,
  },
  reads: {
    issueTypes: 'passed',
    subtaskTypes: 'empty',
    linkTypes: 'passed',
    comments: 'passed',
    webLinks: 'missing-scope',
    watching: 'unavailable',
  } as const,
};
for (const width of [320, 390, 850]) {
  it('separates Jira permissions, read checks and required scopes at ' + width + 'px', () => {
    cy.viewport(width, 1050);
    mount(<ConnectionCheckResult theme={theme} result={sample} />);
    cy.contains('EXAMPLE-432').should('exist');
    cy.contains('[role=tab]', 'Diagnostic report').click();
    cy.contains('EXAMPLE-432').should('not.exist');
    cy.get('[data-testid=diagnostic-action]').should('have.length', 10);
    for (const [label, evidence] of [
      ['Create related issue', 'Issue and link types available'],
      ['Create subtask', 'No subtask type'],
      ['Link issues', 'Link types available'],
      ['Edit own comment', 'Comments readable'],
      ['Move to sprint or backlog', 'Permission denied'],
      ['Add web link', 'Scope mismatch'],
      ['Watch or unwatch', 'Read failed'],
    ]) {
      cy.contains('[data-testid=diagnostic-action]', label).should('contain.text', evidence);
    }
    cy.contains('read:issue.remote-link:jira').should('be.visible');
    cy.contains('Update JIRA_API_TOKEN').should('be.visible');
    cy.contains('write:sprint:jira-software').should('not.exist');
    cy.get('[aria-live="polite"]')
      .first()
      .screenshot('issue-diagnostics-' + width, { overwrite: true });
    cy.contains('Show token scopes').click();
    cy.contains('write:sprint:jira-software').should('exist');
    cy.contains('Board backlog').should('exist');
    cy.contains('read:board-scope:jira-software').should('be.visible');
    cy.contains('write:board-scope:jira-software').should('exist');
    cy.document().then((doc) => expect(doc.documentElement.scrollWidth).to.be.at.most(width));
    cy.contains('read:project-category:jira').should('exist');
    cy.contains('write:issue-worklog.property:jira').should('exist');
    cy.contains('Hide token scopes').click();
    cy.contains('write:sprint:jira-software').should('not.exist');
  });
}
for (const transport of ['twg', 'mcp'] as const) {
  it(transport + ' shows feature availability independently of write consent', () => {
    cy.viewport(850, 850);
    mount(
      <ConnectionCheckResult
        theme={theme}
        transport={transport}
        consent={false}
        result={{
          ok: true,
          steps: sample.steps,
          contracts: { ...sample.issuePermissions, reference: false, watch: null },
        }}
      />,
    );
    cy.contains('[role=tab]', 'Diagnostic report').click();
    cy.contains('[data-testid=diagnostic-action]', 'Add web link').should(
      'contain.text',
      'Tool unavailable',
    );
    cy.contains('[data-testid=diagnostic-action]', 'Watch or unwatch').should(
      'contain.text',
      'Contract unverified',
    );
    cy.contains('[data-testid=diagnostic-action]', 'Link issues')
      .should('contain.text', 'Contract verified')
      .and('contain.text', 'Write consent disabled');
    cy.contains('Show token scopes').should('not.exist');
  });
}

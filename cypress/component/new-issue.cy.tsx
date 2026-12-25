import { mount } from 'cypress/react';
import { Harness, site, issue } from '../support/harness';
import { registryRpc, registryDetails, registryMappings } from '../support/registry-data';

const button = (name: string) => cy.get('[role="button"][aria-label="' + name + '"]');
const dialog = () => cy.get('[data-testid=issue-action-dialog]');
const summary = 'Keep the sprint filter when returning from issue details';
const types = [
  { id: '4', name: 'Bug', subtask: false },
  { id: '3', name: 'Story', subtask: false },
  { id: '5', name: 'Epic', subtask: false },
  { id: '6', name: 'Test', subtask: false },
  { id: '8', name: 'Subtask', subtask: true },
];
const fields = [
  {
    id: 'customfield_10',
    name: 'Teams',
    kind: 'multi',
    required: true,
    options: [
      { id: '1', name: 'Product experience' },
      { id: '2', name: 'Platform' },
    ],
  },
  {
    id: 'customfield_11',
    name: 'Issue Scope',
    kind: 'multi',
    required: true,
    options: [
      { id: '3', name: 'Software' },
      { id: '4', name: 'Test' },
    ],
  },
  { id: 'assignee', name: 'Assignee', kind: 'assignee', required: false, options: [] },
  { id: 'customfield_12', name: 'Sprint', kind: 'sprint', required: false, options: [] },
  { id: 'parent', name: 'Parent', kind: 'parent', required: false, options: [] },
  { id: 'labels', name: 'Labels', kind: 'labels', required: false, options: [] },
];
const fieldsByType: Record<string, typeof fields> = {
  '4': fields,
  '3': [fields[0]],
  '5': [
    {
      id: 'customfield_20',
      name: 'Feature description',
      kind: 'textarea',
      required: true,
      options: [],
    },
    { id: 'customfield_21', name: 'Estimate', kind: 'number', required: false, options: [] },
    fields[2],
  ],
  '6': [{ ...fields[4], required: true }],
};
function setup(transport: 'rest' | 'mcp' | 'twg', writable = true) {
  registryRpc();
  cy.intercept('POST', '/__rpc/board.backlog', {
    body: { issues: [], total: 0, next: null, checkedAt: '2026-12-01T10:00:00Z' },
  }).as('backlog');
  cy.intercept('POST', '/__rpc/issue.create.projects', {
    body: [
      { key: 'DEMO', name: 'Product experience' },
      { key: 'PRO', name: 'Professional services' },
    ],
  }).as('projects');
  cy.intercept('POST', '/__rpc/issue.actions.inspect', (req) => {
    const { request, key } = req.body;
    expect(request.kind).to.equal('create');
    expect(key).to.equal(request.project);
    const meta =
      key === 'PRO'
        ? { unavailable: 'You need Browse projects and Create issues in PRO.' }
        : {
            types,
            ...(request.typeId
              ? {
                  fields: fieldsByType[request.typeId],
                  descriptionAllowed: true,
                  searchAssignees: transport !== 'twg',
                }
              : {}),
          };
    req.reply({ body: { scope: { site, accountId: 'user', revision: '1' }, meta } });
  }).as('readCreateFields');
  cy.intercept('POST', '/__rpc/issue.actions.submit', (req) => {
    req.reply({
      body: {
        receipt: {
          id: req.body.id,
          issueKey: 'DEMO',
          kind: 'create',
          resultId: 'DEMO-142',
          state: 'confirmed',
          createdAt: 1,
          updatedAt: 2,
        },
      },
    });
  }).as('submit');
  cy.intercept('POST', '/__rpc/workspace.issue-read', {
    body: { site, issue: issue('DEMO-142', summary), details: registryDetails },
  });
  mount(
    <Harness
      transport={transport}
      mode="panel"
      preview
      twgWrites={writable}
      mcpWrites={writable}
      mappingItems={registryMappings}
    />,
  );
}
function choose() {
  button('Create issue').click();
  cy.wait('@projects');
  button('Project: Choose project').click();
  button('DEMO · Product experience').click();
  button('Issue type: Choose a type').should('not.have.attr', 'aria-disabled', 'true').click();
  button('Subtask').should('not.exist');
  button('Bug').click();
  dialog().find('[aria-label="Summary"]').type(summary);
}
for (const transport of ['rest', 'mcp', 'twg'] as const)
  for (const backlog of [false, true]) {
    it(
      transport + ' creates from ' + (backlog ? 'empty backlog' : 'sprint') + ' only after review',
      () => {
        cy.viewport(backlog ? 390 : 1300, backlog ? 844 : 900);
        setup(transport);
        if (backlog) {
          button('Select sprint').click();
          cy.contains('[role="button"]', 'Backlog').click();
          cy.wait('@backlog');
        }
        choose();
        button('Review').should('have.attr', 'aria-disabled', 'true');
        button('Teams: Choose one or more').click();
        button('Product experience').click();
        button('Platform').click();
        button('Close dropdown').click({ force: true });
        button('Issue Scope: Choose one or more').click();
        button('Software').click();
        button('Close dropdown').click({ force: true });
        dialog()
          .find('[aria-label="Description (optional)"]')
          .type('Opening an issue and going back clears the selected sprint.');
        if (transport === 'rest')
          dialog().screenshot(backlog ? 'new-issue-mobile' : 'new-issue-desktop', {
            overwrite: true,
          });
        button('More fields').click();
        button('Assignee: Jira default').click();
        button('Assign to me').click();
        button('Sprint: No sprint').click();
        button('Sprint 24 · Winter').click();
        button('Review').click();
        dialog()
          .should('contain', 'Product experience, Platform')
          .and('contain', 'Software')
          .and('contain', 'Assign to me')
          .and('contain', 'Sprint 24 · Winter');
        cy.get('@submit.all').should('have.length', 0);
        dialog().find('[aria-label="Create issue"]').click();
        cy.wait('@submit').then(({ request }) => {
          expect(request.body.key).to.equal('DEMO');
          expect(request.body.change).to.deep.include({
            kind: 'create',
            standalone: true,
            project: 'DEMO',
            typeId: '4',
            summary,
            values: {
              customfield_10: ['1', '2'],
              customfield_11: ['3'],
              assignee: 'user',
              customfield_12: '1',
            },
          });
          expect(request.body.change).not.to.have.property('relation');
        });
        button('Open DEMO-142').click();
        cy.get('[data-testid=related-page-DEMO-142]').should('contain', summary);
        cy.get('@submit.all').should('have.length', 1);
      },
    );
  }
it('resets project-specific fields on type changes and blocks denied projects', () => {
  setup('rest');
  choose();
  button('Teams: Choose one or more').click();
  button('Platform').click();
  button('Close dropdown').click({ force: true });
  button('Issue type: Bug').click();
  button('Story').click();
  button('Teams: Choose one or more').should('be.visible');
  button('Project: DEMO · Product experience').click();
  button('PRO · Professional services').click();
  dialog()
    .should('contain', 'You need Browse projects')
    .find('[aria-label=Summary]')
    .should('have.value', summary);
  button('Review').should('have.attr', 'aria-disabled', 'true');
  cy.get('@submit.all').should('have.length', 0);
});
it('keeps the form and header inside a narrow phone and requires a valid Test parent', () => {
  cy.viewport(320, 640);
  setup('rest');
  for (const name of ['Create issue', 'Refresh', 'Settings'])
    button(name).should(($b) => {
      const { left, right } = $b[0].getBoundingClientRect();
      expect(left).to.be.at.least(12);
      expect(right).to.be.at.most(308);
    });
  choose();
  button('Issue type: Bug').click();
  button('Test').click();
  dialog().find('[aria-label="Parent"]').type('demo');
  button('Review').should('have.attr', 'aria-disabled', 'true');
  dialog().find('[aria-label="Parent"]').type('-27');
  button('Review').click();
  dialog().should('contain', 'DEMO-27');
  button('Back').click();
  dialog().find('[aria-label="Parent"]').should('have.value', 'DEMO-27');
  button('Cancel').click();
  cy.get('@submit.all').should('have.length', 0);
});
it('reviews a required rich-text custom field, optional number and searched assignee by name', () => {
  setup('rest');
  cy.intercept('POST', '/__rpc/issue.create.assignees', (req) => {
    expect(req.body).to.include({ project: 'DEMO', query: 'Taylor' });
    req.reply({ body: [{ label: 'Sam Taylor', value: 'sam' }] });
  }).as('users');
  choose();
  button('Issue type: Bug').click();
  button('Epic').click();
  dialog().find('[aria-label="Feature description"]').type('**Keep filters** across sessions');
  button('More fields').click();
  button('Assignee: Jira default').click();
  cy.get('[aria-label="Find assignable users"]').type('Taylor');
  cy.wait('@users');
  button('Sam Taylor').click();
  button('Custom fields: Add a field').click();
  button('Estimate').click();
  dialog().find('[aria-label="Estimate"]').type('bad');
  button('Review').should('have.attr', 'aria-disabled', 'true');
  dialog().find('[aria-label="Estimate"]').clear().type('3.5');
  button('Review').click();
  dialog().should('contain', 'Sam Taylor').and('contain', '3.5').and('contain', 'Keep filters');
  cy.get('@submit.all').should('have.length', 0);
});
for (const t of ['mcp', 'twg'] as const)
  it(t + ' respects read-only settings', () => {
    setup(t, false);
    button('Select sprint').should('be.visible');
    button('Create issue').should('not.exist');
  });

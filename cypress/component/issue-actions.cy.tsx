import { mount } from 'cypress/react';
import { Harness, site, issue } from '../support/harness';
import { registryMappings, registryRpc, registryDetails } from '../support/registry-data';

const button = (name: string) => cy.get('[role="button"][aria-label="' + name + '"]');
const dialog = () => cy.get('[data-testid="issue-action-dialog"]');
function open(name: string) {
  button('Issue actions').click();
  button(name).click();
  dialog().should('be.visible');
}
const scope = { site, accountId: 'demo-account-01', revision: '1' };
const types = [
  { id: '4', name: 'Test', subtask: false },
  { id: '3', name: 'Subtask', subtask: true },
];
const relations = [
  { id: '8', direction: 'outward', label: 'blocks' },
  { id: '8', direction: 'inward', label: 'is blocked by' },
];
const summary = 'Verify keyboard navigation in project setup';
const comment = 'The setup flow is ready for review.';
describe('Jira issue actions', () => {
  beforeEach(() => {
    registryRpc();
    cy.intercept('POST', '/__rpc/issue.actions.inspect', (req) => {
      const meta = {
        create: {
          types,
          fields: [
            {
              id: 'customfield_10',
              name: 'Team',
              kind: 'option',
              options: [{ id: '10', name: 'Product experience' }],
            },
          ],
        },
        link: { relations },
        planning: {
          sprints: [
            { id: '1', name: 'Sprint 24 · Winter', state: 'active' },
            { id: '2', name: 'Sprint 25 · Onboarding', state: 'future' },
          ],
        },
        watch: { watching: false },
        reference: {
          links: [
            {
              title: 'Project setup · Keyboard navigation',
              url: 'https://github.com/example/onboarding/pull/42',
            },
            {
              title: 'Design review and acceptance criteria',
              url: 'https://example.atlassian.net/wiki/spaces/UX/pages/88',
            },
          ],
        },
      };
      req.reply({ body: { scope, meta: meta[req.body.request.kind as keyof typeof meta] } });
    });
    cy.intercept('POST', '/__rpc/issue.actions.submit', (req) => {
      const { id, key, change } = req.body;
      req.reply({
        body: {
          receipt: {
            id,
            issueKey: key,
            kind: change.kind,
            state: 'confirmed',
            resultId: change.kind === 'create' ? 'DEMO-142' : undefined,
            createdAt: 1,
            updatedAt: 2,
          },
        },
      });
    }).as('saveAction');
    cy.intercept('POST', '/__rpc/issue.search', {
      issues: [{ key: 'DEMO-141', summary: 'Release the new setup flow', status: 'Ready' }],
    });
    cy.intercept('POST', '/__rpc/workspace.issue-read', {
      site,
      issue: issue('DEMO-142', summary),
      details: registryDetails,
    });
    cy.intercept('POST', '/__rpc/comments.list', {
      site,
      comments: [
        {
          id: '23',
          author: 'Alex Morgan',
          created: '2026-12-01T10:00:00Z',
          updated: null,
          parentId: null,
          restricted: false,
          blocks: [{ kind: 'paragraph', runs: [{ text: comment }] }],
          edit: { accountId: scope.accountId, version: 'a'.repeat(64), text: comment },
        },
      ],
      total: 1,
      nextStart: null,
    });
    cy.viewport(1440, 950);
    mount(<Harness preview mode="panel" mappingItems={registryMappings} />);
    cy.get('[aria-label^="Open details for DEMO-123:"]').realClick();
    button('Issue actions').should('be.visible');
  });
  it('reviews a configured issue type and opens the returned key', () => {
    button('Issue actions').click();
    button('Create related issue')
      .parent()
      .should('contain.text', 'Watch status')
      .screenshot('00-actions');
    button('Create related issue').click();
    dialog().should('be.visible');
    dialog().find('[aria-label="Summary"]').type(summary);
    dialog()
      .find('[aria-label="Description (optional)"]')
      .type('Check Tab order and focus after returning from the project picker.');
    button('Team: Choose a value').click();
    button('Product experience').click();
    button('DEMO-123 relationship: Choose a relationship').click();
    cy.contains(/^is blocked by$/).click();
    dialog().screenshot('01-create');
    button('Review').click();
    dialog().should('contain.text', 'DEMO-123 is blocked by the new issue').screenshot('02-review');
    cy.get('@saveAction.all').should('have.length', 0);
    button('Create related issue').click();
    cy.wait('@saveAction').its('request.body.change.typeId').should('eq', '4');
    button('Open DEMO-142').click();
    cy.get('[data-testid=related-page-DEMO-142]').should('contain.text', summary);
  });
  it('prefills the parent for a subtask on narrow screens', () => {
    cy.viewport(420, 820);
    open('Create subtask');
    dialog().find('[aria-label="Parent issue key"]').should('have.value', 'DEMO-123');
    dialog().find('[aria-label="Summary"]').type('Audit focus order');
    button('Team: Choose a value').click();
    button('Product experience').click();
    button('Review').click();
    dialog().should('contain.text', 'Parent').screenshot('03-subtask');
    button('Create subtask').click();
    cy.wait('@saveAction').its('request.body.change.parent').should('eq', 'DEMO-123');
  });
  it('shows link direction with the actual target before writing', () => {
    open('Link issue');
    button('DEMO-123 relationship: Choose a relationship').click();
    cy.contains(/^blocks$/).click();
    dialog().find('[aria-label="Find issue"]').type('release');
    button('DEMO-141 · Release the new setup flow').click();
    button('Review').click();
    dialog().should('contain.text', 'DEMO-123 blocks DEMO-141').screenshot('04-link');
    dialog().should('contain.text', 'Release the new setup flow');
    button('Back').click();
    dialog().should('contain.text', 'Release the new setup flow');
    button('Review').click();
    button('Link issue').click();
    cy.wait('@saveAction').its('request.body.change.target').should('eq', 'DEMO-141');
  });
  it('keeps the edit draft on rejection', () => {
    cy.intercept('POST', '/__rpc/issue.actions.submit', (req) =>
      req.reply({
        body: {
          receipt: {
            id: req.body.id,
            issueKey: 'DEMO-123',
            kind: 'editComment',
            state: 'failed',
            createdAt: 1,
            updatedAt: 2,
          },
          error: 'Comment changed',
        },
      }),
    );
    button('Edit comment').scrollIntoView().click();
    cy.get('textarea[aria-label="Edit comment"]')
      .should('have.value', comment)
      .type(' Mobile checks passed.');
    cy.get('[data-testid=edit-comment]').scrollIntoView().screenshot('05-comment');
    button('Preview').click();
    button('Save comment').click();
    cy.contains('Comment changed').should('exist');
    button('Back').click();
    cy.get('textarea[aria-label="Edit comment"]').should(
      'have.value',
      comment + ' Mobile checks passed.',
    );
  });
  it('requires an explicit planning destination', () => {
    open('Move to sprint or backlog');
    button('Destination: Choose a sprint or backlog').click();
    cy.contains('Sprint 25 · Onboarding · future').click();
    dialog().screenshot('06-sprint');
    button('Move to sprint').click();
    cy.wait('@saveAction')
      .its('request.body.change')
      .should('deep.include', { kind: 'planning', target: 2, current: 1 });
  });
  it('shows references and refuses unsafe or duplicate links', () => {
    button('Web links').scrollIntoView().click();
    button('Add web link').click();
    cy.get('[aria-label="Link title"]').type('Onboarding · Build 318');
    const url = () => cy.get('[aria-label="HTTPS URL"]');
    url().type('http://example.org');
    cy.contains('Enter an HTTPS URL without credentials').should('exist');
    url().clear().type('https://github.com/example/onboarding/pull/42');
    cy.contains('This URL is already linked').should('exist');
    url().clear().type('https://ci.example.org/onboarding/318');
    cy.get('[data-testid=issue-web-links]').scrollIntoView().screenshot('07-references');
    button('Save link').click();
    cy.wait('@saveAction').its('request.body.change.kind').should('eq', 'reference');
  });
  it('confirms watch state for the current user', () => {
    open('Watch status');
    button('Watch').click();
    cy.wait('@saveAction')
      .its('request.body.change')
      .should('deep.equal', { kind: 'watch', watching: true });
    dialog().should('contain.text', 'Watching DEMO-123').screenshot('08-watch');
  });
});

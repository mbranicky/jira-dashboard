# Registry icon

The plugin uses the supplied [ticket-and-play PNG](icon.png). Edit the [SVG source](icon.svg) when updating the artwork.

The secret audit exempts only this reviewed file's exact SHA-256 from its binary-review rule. Replacements must be reviewed before updating that digest.

## Listing screenshots

The [visual tour](../docs/VISUAL_TOUR.md) shows all 42 dark-theme screenshots. Chrome renders real plugin components with fictional DEMO issues, names and sites. The settings harness substitutes a native HTML select for the host connection dropdown. Paseo host controls can differ.

Regenerate the captures from the repository root with this command.

```sh
npm run test:ui -- --spec cypress/registry/listing.cy.tsx,cypress/component/productivity.cy.tsx,cypress/component/issue-actions.cy.tsx,cypress/component/new-issue.cy.tsx,cypress/component/backlog.cy.tsx,cypress/component/diagnostic-report.cy.tsx,cypress/component/workspace-tools.cy.tsx
```

Strip the `registry-` and `testing-` filename prefixes for listing and productivity captures. The numbered issue action images correspond to the menu, creation form, creation review, subtask, link, comment, sprint, web links and watch status in the tour. Use the 850px diagnostic report and both workspace tools widths.

Review every new capture visually for clipping and private data before copying it into assets. Only then update its SHA-256 digest in `scripts/secret-audit.mjs`. Include each new screenshot in `package.json` and the tour. Run `npm run check:package` to check the documentation, listing and packed files together.

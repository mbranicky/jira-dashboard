# Registry icon

The plugin uses the supplied [ticket-and-play PNG](icon.png). Edit the [SVG source](icon.svg) when updating the artwork.

The secret audit exempts only this reviewed file's exact SHA-256 from its binary-review rule. Replacements must be reviewed before updating that digest.

## Listing screenshots

Dashboard, details, settings and mobile PNGs show real plugin components with fictional DEMO issues, names and example.atlassian.net. Captured in Chrome by the registry and productivity specs using npm run test:ui. These are browser previews: Paseo host controls may differ.

Review new captures visually for clipping and private data before copying them from ignored test-results/ui into assets. Update the exact reviewed SHA-256 digests in scripts/secret-audit.mjs only after that review. Manifest media paths are verified in the distributable package.

The [2.1.0 visual tour](../docs/VISUAL_TOUR.md) includes all 26 screenshots. Regenerate them with `npm run test:ui -- --spec cypress/registry/listing.cy.tsx,cypress/component/productivity.cy.tsx`. Strip the `registry-` and `testing-` filename prefixes when copying reviewed PNGs. The settings harness substitutes a native HTML select for the host connection dropdown.

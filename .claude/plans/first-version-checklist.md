<!-- CHECKLIST INSTRUCTIONS
IMPORTANT: When working on items in this checklist, you MUST check off each item
(change `- [ ]` to `- [x]`) AS SOON AS it is implemented/completed.
Do not wait until the end — check off each item immediately after finishing it.
This file is the source of truth for tracking progress.
-->

# Jira Sprint Workspace first-release checklist

## 2.2.0 backlog, issue actions and workspace preferences (2026-12-25)

- [x] Confirm GitHub and npm both report 2.1.0. Compare `v2.1.0` with `1654800` on main. Include [#93](https://github.com/mbranicky/jira-dashboard/pull/93) and [#94](https://github.com/mbranicky/jira-dashboard/pull/94), covering DEV-21, DEV-24, DEV-23, DEV-26, DEV-27, DEV-28, DEV-37, DEV-38, DEV-41 and the sortable backlog.
- [x] Set package, both shrinkwrap versions and the MCP client handshake to 2.2.0. Retain the Paseo `>=0.21.0 <0.23.0` range and REST, Atlassian MCP and Teamwork Graph CLI connections.
- [x] Update the README, installation guide, release notes, overview and limitations. Check 126 local and versioned documentation targets against the release source, all 42 dark-theme screenshots and the 44-scope REST checklist.
- [x] Pass formatting, both typechecks on the minimum SDK, 497 backend tests with three Windows-only skips, the secret audit, 15 release verifier tests and the 252-file package check.
- [x] Run both typechecks and backend tests with the exact Paseo 0.22.1 SDKs in a separate checkout. All 497 applicable tests passed with the same three Windows-only skips.
- [x] Pass all 434 Chrome tests on each SDK, 0.21.0 and 0.22.1, with synthetic Jira data. Compare all 42 packaged images with the fresh captures. The package check also rejects stale screenshot tags.
- [x] Verify all 252 files against the candidate source with the release verifier and compare a byte-identical clean repack. The 4,200,767-byte tarball has SHA-256 `56157ff5500531b944f80a464c27ed6e3a7ae8e255b4fc2342eddf0dad4848e2`. Both the clean manifest build and the extracted archive passed the production audit with zero findings.
- [x] Install the extracted archive on an isolated Paseo 0.22.4 host. Verify default-off notifications, two-client settings, duplicate rejection, local project remapping, persistence after reload and the first-run board prompt. Use synthetic data with no live Jira writes.
- [ ] Revisit seven development-only npm audit findings in the Cypress and Paseo SDK dependency trees when compatible fixes are available. No production dependency is affected.
- [ ] Merge the release PR after green checks. Verify the same tarball against the merged main commit and its CI results.
- [ ] Tag `v2.2.0` and attach the verified tarball and `SHA256SUMS` to the GitHub release.
- [ ] Publish through npm trusted publishing. Verify the public download, checksum and installation.

## 2.1.0 dashboard release (2026-12-20)

- [x] Review changes since 2.0.3 through PR #89. Include DEV-39, DEV-30, DEV-31, DEV-25, DEV-40, DEV-32, DEV-22, DEV-34 and the settings alignment fix.
- [x] Synchronize package, shrinkwrap, MCP handshake, installation commands and versioned links. Update the README, overview, changelog and visual tour.
- [x] Advance Paseo support to `>=0.21.0 <0.23.0` and retain all three connection methods.
- [x] Review all 26 dark-theme captures, including eight new feature previews. Verify the packaged gallery and 39 README targets.
- [x] Pass formatting, both typechecks, 433 backend tests (three Windows-only skips), 396 Chrome tests, the secret audit and 15 release verifier tests.
- [x] Patch the locked production dependency `semver` to 7.8.6. Repeat typechecks and backend tests from a clean install. Production audit found zero vulnerabilities.
- [x] Include Zachery Hostens’s [PR #91](https://github.com/mbranicky/jira-dashboard/pull/91) from `a29131b` and document the unmapped status fix for Teamwork Graph and Atlassian MCP in the 2.1.0 changelog.
- [x] Verify the 0.22.1 manifest rejection, add owner socket support and test the 0.21 fallback.
- [x] Both 0.21.0 and 0.22.1 SDKs pass both typechecks and 437 backend tests with three Windows skips. Both Chrome suites passed 396 tests. All 15 release verifier tests passed.
- [x] Verify the 215-file package on an isolated 0.22.1 daemon, including reload, workspace label reads and the unconfigured board response. The production audit reports no vulnerabilities. The 2,931,909-byte tarball has SHA-256 `d65a2c874944103864fddf8ad5c05a985e8cb2b441ff29fe9412a68b3300ef2a`.
- [ ] Merge after green PR checks and verify the same artifact against green main.
- [ ] Tag v2.1.0 and publish the GitHub release with the tarball and SHA256SUMS.
- [ ] Publish through npm trusted publishing and verify the public download and isolated installation.

## 2.0.3 Paseo 0.21 compatibility release (2026-12-13)

- [x] Confirm published baseline 2.0.2, installed CLI 0.21.2 and latest stable Paseo 0.21.2; select the next patch, 2.0.3.
- [x] Verify exact 0.21.2 plugin/client SDKs: both typechecks, 409 backend tests (three Windows-only skips), secret scan, 191-file package check and 352 Chrome tests. Locked 0.20.0 minimum passes the same checks and 352 Chrome tests.
- [x] Advance the supported window to `>=0.20.0 <0.22.0`, lock minimum SDK at 0.20.0, move latest CI SDK to 0.21.2 and update current docs.
- [x] Confirm installed Paseo app/CLI 0.21.2 and isolated daemon installation, activation and reload. Daily daemon remains stopped.
- [ ] Run release-verifier checks and verify the exact final package against candidate source.
- [ ] Merge green PR; verify main artifact, tag, publish GitHub and npm releases, then verify public download and Paseo catalog.

Baseline reviewed 2026-11-03: 83 Node tests, 33 Chrome component/capture tests, and both type checks passed; 118 Git candidate files audited; 68 package files checked. Checked means the stated task is complete; partial coverage stays unchecked. Initial Git commit and public release are separate milestones. Do not publish, select a license, or bump the version without the user's direction.

## 2.0.2 Paseo 0.20 compatibility release (2026-12-08)

- [x] Confirm published baseline 2.0.1, installed app/daemon 0.19.2 and latest stable Paseo 0.20.2; increment exactly one patch to 2.0.2.
- [x] Verify unchanged source against exact 0.20.2 SDKs, demonstrate old-range rejection, then isolated activation/reload and desktop checks. Preserve the daily installation and all three transports.
- [x] Advance the window to `>=0.19.0 <0.21.0`, lock the minimum SDK at 0.19.0, move the latest-SDK CI job to 0.20.2 and synchronize versions and documentation.
- [x] Locked 0.19.0 and exact 0.20.2 SDKs each pass both typechecks, 409 backend tests (three Windows-only skips) and all 352 Chrome tests; release verifier 15 passed. The 191-file tarball (2,374,211 bytes) repacks byte for byte, builds with zero production vulnerabilities, and installs and reloads in an isolated 0.20.2 daemon. SHA-256: `ab6f48203ecc65908c711fbcd489a47655f7aaf89f96d379daac68fb7fb1c21f`.
- [ ] Merge after green checks and verify the artifact against the merged commit.
- [ ] Tag and publish, then verify the public download, installation and directory listing.

## 2.0.1 patch release (2026-12-07)

- [x] Verify the 2.0.0 baseline, include PRs #77–79, and synchronize package, shrinkwrap, MCP handshake, README and changelog.
- [x] Visually inspected the new dark-theme issue-fields capture. Formatting, both typechecks, secret scan and package checks passed. Node: 409 passed, three Windows-only skips on macOS. Chrome: 352 passed across 36 specs. Release verifier: 15 passed.
- [x] Reproduced the 191-file tarball byte for byte, verified its contents against the candidate source and built the extracted package with zero reported production vulnerabilities. The plugin installed and reloaded in an isolated Paseo 0.19.2 daemon. SHA-256: `4be0d3693ef062ca11e03498af0820da6981a8f3b7804b30ddf56bd639958c8f`.
- [ ] Merge after green checks and verify the artifact against the merged commit.
- [ ] Tag and publish after approval, then verify the public download and installation.

## 2.0.0 workbench release (2026-12-06)

- [x] Synchronize package, shrinkwrap, MCP handshake, README and changelog for 2.0.0.
- [x] Refresh and visually inspect the dark-theme gallery, including bulk edits, Attention inbox and timer worklog review.
- [x] Both TypeScript checks and formatting passed. Node tests: 405 passed, two Windows-only skips on macOS. Chrome: 349 passed across 36 specs. Release verifier: 15 passed. Source secret audit and package checks passed.
- [x] Independently reproduced the 189-file tarball, compared its contents with candidate source and built the extracted package. Installed and reloaded that package in an isolated Paseo 0.19.2 daemon; it reported running. SHA-256: `1134b299c3f14179c5d7333128fadef8ecb50a5c175d642d1f2962bd9c18db76`.
- [x] PR #76 merged after green checks; the release artifact matched main at `e621ec1`.
- [x] Published v2.0.0 and verified the byte-identical public npm download and fresh install.

## 1.4.5 gallery and support-window release (2026-12-04)

- [x] Verify GitHub and npm baseline 1.4.4; prepare exactly one patch increment to 1.4.5.
- [x] Refresh and visually review all 14 public dark-theme captures; curate the README, visual tour and seven-image listing.
- [x] Include the merged 0.18.x/0.19.x support window and preserve REST, TWG and Atlassian MCP.
- [x] Synchronize package, shrinkwrap, MCP client handshake and README version references.
- [x] Both typechecks, 328 backend tests, 279 browser tests and 15 release-verifier tests pass. Production audit is clean. The 155-file tarball matches source and builds, activates and reloads in an isolated Paseo 0.19.0 daemon. Final identity is recorded outside package contents at `/tmp/jira-1.4.5-candidate/identity.json`.
- [ ] Merge after green PR checks and verify the exact main revision before tagging.
- [ ] Publish GitHub release and exact npm artifact through OIDC; verify downloaded bytes and a fresh isolated installation. Record publication outcomes externally; do not wait for directory review.

## 1.4.4 compatibility release (2026-12-03)

- [x] Confirm published baseline 1.4.3 and stable installed app/daemon 0.19.0; increment exactly one patch to 1.4.4.
- [x] Verify unchanged source against exact 0.19.0 SDKs and demonstrate old-range rejection followed by isolated activation/reload and desktop checks. Preserve the running daily installation and all three transports.
- [x] Synchronize versions, supported range and documentation; retain older CI checks and add exact 0.19.0 coverage. Refresh compatible transitive security dependencies; full audit reports zero vulnerabilities.
- [x] Verify both typechecks, 328 backend tests and 279 browser tests on minimum and exact target SDKs; 15 release-verifier tests pass. Production-only tarball builds, activates and reloads; settings persistence passes. Final artifact: 155 files, 2024855 bytes; SHA-256 `ae80ef0dae233d792d6531bed79cfeb9d69467bf4d6b66ef5c900efdb9daf69b`. Evidence: `/tmp/jira-1.4.4-candidate`.
- [ ] Merge green PR and verify exact main before tagging.
- [ ] Publish stable GitHub release and exact npm artifact through OIDC; verify downloaded bytes and fresh isolated installation. Record outcomes externally; directory waiting is excluded by the maintainer.

## 1.4.3 compatibility release (2026-11-27)

- [x] Confirm published baseline 1.4.2, installed/stable Paseo 0.18.1 and full skill authorization; increment only the patch to 1.4.3.
- [x] Verify unchanged source with exact 0.18.1 SDKs: both typechecks, 328 backend tests and 279 browser tests. Preserve locked 0.14.0 baseline and all three transports.
- [x] Demonstrate old-range rejection, then activate/reload with the wider range on an isolated 0.18.1 daemon; verify installed-app dashboard, mapping settings and safe credential failure. Daily daemon remains stopped.
- [x] Synchronize version, changelog, README, overview and supported range; add exact 0.18.1 CI checks without removing earlier-version coverage. Existing screenshots remain representative.
- [x] Verify final tarball after the Cypress 16.3.0 fix for Chrome 158: 155 files, 2,024,302 bytes, SHA-256 `67825644e08e426cdf5ec976def31f27caa0acd8d90c45c066413545eda5ef6e`. Packed bytes match source; clean production build and isolated reload passed. Both typechecks, 328 backend tests and 15 release-verifier tests passed; production and full audits report zero vulnerabilities.
- [ ] Merge after green required checks and verify exact main before tagging.
- [ ] Publish tag, stable GitHub release and exact tarball through OIDC; verify npm bytes and fresh installation.
- [ ] Verify reviewed catalog update and live assets, then finalize mutable release notes. Record publication outcomes outside immutable package contents.

## 1.4.2 mapping fix release (2026-11-26)

- [x] Confirm published baseline 1.4.1 and explicit authorization for patch 1.4.2, tagging and publication.
- [x] Include merged mapping fix PR #53; verify plugin-list settings with Chat Polish on Paseo 0.17.4. Both typechecks and all 15 mapping component tests passed, including desktop/mobile regression tests that failed before the fix.
- [x] Synchronize package, shrinkwrap, MCP handshake, README and changelog. Preserve all three connection methods, supported range and existing screenshots of the intended layout.
- [x] Verify final tarball: 155 files, 2,023,712 bytes, SHA-256 `d067494d551beee8d1a37ae6be4a6aeab0e13e86477055a22e108bfb3672b492`. All packed bytes match source; clean production build passed. Both typechecks, 328 backend tests and 15 release-verifier tests passed; both audits report zero vulnerabilities. Artifact evidence retained under `/tmp/jira-1.4.2-candidate`.
- [ ] Merge release PR after green checks and verify the exact main revision before tagging.
- [ ] Publish tag, GitHub release and exact npm tarball through OIDC; verify downloaded bytes and fresh isolated installation.
- [ ] Verify reviewed catalog update and live media, then finalize mutable release notes. Publication outcomes are recorded outside immutable package contents.

## 1.4.1 compatibility patch (2026-11-22)

- [x] Verify published baseline 1.4.0 and exact patch candidate 1.4.1; the explicit update skill requests the full release workflow.
- [x] Verify unchanged source against exact 0.17.1 SDKs, original manifest rejection, widened-range activation/reload and installed desktop UI with persisted preferences and safe failure diagnostics.
- [x] Preserve all three connection methods, minimum SDK and previous CI checks; add full 0.17.1 coverage under unchanged required job names.
- [x] Synchronize version, supported range, changelog, README, setup guide and handoff; isolate browser tooltip code in the web adapter without changing visual styling.
- [x] Both typechecks, 328 backend tests, 277 browser tests and 15 release-verifier tests passed. Clean production build and isolated app activation/reload passed; zero production/development audit findings. Exact candidate: 155 files, 2,023,183 bytes, SHA-256 `6abdebec1583898c24d97ab5ee595cc00c3fc6bf20c8bf3fc969e4c1cfc631f5`; retained under `/tmp/jira-1.4.1-candidate`.
- [ ] Commit/push and merge the PR after green checks; verify exact main and package identity before tagging.
- [ ] Publish tag, GitHub release and exact npm artifact using OIDC; verify fresh isolated installation.
- [ ] Verify the reviewed registry update, live catalog/media and final mutable release notes. Record publication outcomes outside immutable package contents.

## 1.4.0 minor release preparation (2026-11-20)

- [x] Include the responsive transition chooser, shared agent-state buttons and top-layer tooltips; retain REST, TWG and MCP.
- [x] Synchronize package, shrinkwrap, MCP handshake, README and changelog at 1.4.0; preserve the Paseo compatibility range.
- [x] Refresh and review 14 synthetic screenshots; add agent-state and transition images to the seven-image gallery and visual tour.
- [x] Both typechecks, 328 backend tests, 277 browser tests, 15 release-verifier tests and package/source checks passed; production audit has zero vulnerabilities.
- [x] Verify the final tarball against working-file bytes and a clean production install/manifest build. Candidate: 155 files, 2,022,443 bytes; zero production vulnerabilities. SHA-256 `d92116e8a90413e998ea8b90a7de7afa139bd3b8405365b9e49731454a07cee6`; retained under `/tmp/jira-1.4.0-candidate`.
- [x] Obtain explicit authorization for the full publishing process (2026-11-20).
- [ ] Commit/push, create and merge the preparation PR after green checks, and verify exact main.
- [ ] Tag and publish only after authorization and final artifact verification. Full publication was explicitly authorized on 2026-11-20.

## 1.3.2 compatibility patch (2026-11-16)

- [x] Confirm 1.3.1 as the published baseline and authorization for 1.3.2; retain REST, TWG CLI and MCP.
- [x] Include both move fixes from merged PR #49.
- [x] Verify unchanged source against exact 0.16.0 SDKs: both typechecks, 327 backend and 256 browser tests passed.
- [x] Demonstrate old range rejection, then activate/reload a temporary widened-range copy on an isolated 0.16.0 host and render settings in its bundled client.
- [x] Preserve live app/daemon 0.15.4; widen only through 0.16.x (`>=0.14.0 <0.17.0`).
- [x] Add exact 0.16.0 full CI verification without removing minimum/previous SDK coverage or renaming required checks.
- [x] Synchronize version, changelog, README, compatibility docs and handoff.
- [x] Add reviewed pending-move media; final tarball has 153 files and 1,703,740 bytes, SHA-256 `7c5a58d76f204b101f5f6a35ed1c7408af765370865085b6e89211bacdf88eb1`. Clean extracted manifest build and production audit passed (zero vulnerabilities); isolated 0.16.0 candidate reload/render and preference persistence passed.
- [x] Final candidate checks passed: both typechecks, 327 backend tests, 257 browser tests, 15 release-verifier tests and source/package audits.
- [ ] Merge preparation PR after green checks; require exact-main success and identical package before tag.
- [ ] Publish tag/release and exact npm tarball through OIDC, then verify registry bytes and a fresh isolated npm install. Record completion outside immutable package contents.

## 1.3.1 patch release (2026-11-13)

- [x] User authorized preparation, tag and publication; keep all three transports and existing Paseo requirements.
- [x] PR #47 merged the labeling toggle and alignment fix after green checks; local main reload confirmed running.
- [x] Synchronize 1.3.1 metadata, README, changelog and handoff.
- [x] Regenerate eleven synthetic screenshots; visually review changed images and add a labeling-toggle close-up.
- [x] Both typechecks, 324 Node tests, 15 verifier tests, source audit and package validation passed.
- [x] Final tarball: 152 files, 1,545,984 bytes; clean extracted manifest build and production audit passed (zero vulnerabilities). SHA-256 `aa240fc5253b999e6ce5a4d646c190c4f181fe47718320ef89d46a1c041caf59`; retained under `/tmp/jira-1.3.1-candidate`.
- [x] Isolated macOS arm64 Paseo 0.15.4 candidate installation/reload passed; settings rendered with all three methods and a working default-on labeling toggle.
- [x] Full candidate browser suite: 244 tests passed with mocks only.
- [ ] Merge preparation PR after green checks; verify exact-main CI and identical package.
- [ ] Tag, create release notes and publish through OIDC; verify npm bytes and fresh installation. Registry deployment is separate.

## 1.3.0 minor release preparation (2026-11-13)

- [x] User authorized minor-release preparation; keep all three transports and existing Paseo requirements.
- [x] Set package, shrinkwrap and MCP metadata to 1.3.0; update README, changelog and handoff for multiple destinations and change-aware Save buttons.
- [x] User confirmed multi-mapping works in their workflow; retain mock-only Jira write verification.
- [x] Refresh and visually review public media for grouped mappings, project selection and the connection Save state.
- [x] Both typechecks, 317 Node tests, 15 release-verifier tests and 241 browser tests passed across the full run and focused rerun of the corrected sprint test/new preview; see docs/TESTING.md.
- [x] Final tarball: 151 files, 1,530,405 bytes; clean extracted manifest build and production audit passed with zero vulnerabilities after compatible Hono patch updates. Retained at `/tmp/jira-1.3.0-candidate/paseo-jira-sprint-workspace-1.3.0.tgz`; SHA-256 `79be75f8c6ba934a4e32472f54dae374674d4d315666da9b8dfd9c0dbee75689`. Any packaged edit requires rebuilding.
- [x] Obtain commit/PR, merge, tag and publication authorization on 2026-11-13.
- [ ] Require green preparation PR and exact-main checks.
- [ ] Publish exact verified bytes, then verify npm and the separate registry update.

## 1.2.2 patch release (2026-11-12)

- [x] User authorized version 1.2.2, release preparation, tag and publication; retain all three connection methods.
- [x] Merge UI fixes and eight refreshed synthetic screenshots in PR #44; add the linked visual tour.
- [x] Synchronize package, shrinkwrap, MCP metadata, README, changelog and handoff at 1.2.2; retain `>=0.14.0 <0.16.0`.
- [x] Candidate checks: both baseline and isolated 0.15.4 typechecks, 305 Node tests, 15 release-verifier tests, 148 packaged files and clean extracted manifest build passed; production audit found zero vulnerabilities. Isolated macOS arm64 Paseo 0.15.4 activation/reload and first-run UI passed with all three choices. PR #44/main passed 226 mocked Chrome tests. Final artifact identity is retained under `/tmp/jira-1.2.2-candidate` and in release assets.
- [ ] Require green preparation PR and exact-main checks, compare merged package, then tag and publish through OIDC. Record completion in GitHub release notes and workflow evidence; do not modify published bytes.

## 1.2.1 patch release (2026-11-09)

- [x] Authorization: commit/push, PR, green checks, merge, tag, release notes and npm publish.
- [x] Keep all three transports and `>=0.14.0 <0.16.0`; synchronize package, shrinkwrap, MCP metadata and README at 1.2.1.
- [x] Document consolidated corners, compact cards and keyboard-only focus; preserve primary button rounding and touch targets.
- [x] Refresh and review all five synthetic public screenshots.
- [x] Both baseline and isolated 0.15.3 typechecks passed; 304 Node, 201 browser and 15 publishing-verifier tests passed. Production dependency audit: zero vulnerabilities.
- [x] Extracted manifest build passed; isolated macOS arm64 Paseo 0.15.3 activation/reload and first-run UI passed with all three connection choices. Final artifact: `paseo-jira-sprint-workspace-1.2.1.tgz`, 1049305 bytes, 143 files; SHA-256 `9ea6b4ba293ae80261004e55bf0e89b1825237faee6e741ece600a5de5ccf680`. Retained under `/tmp/jira-1.2.1-candidate`.
- [x] PR #43 and exact-main CI passed; v1.2.1 and npm publication completed. [Publishing verification](https://github.com/mbranicky/jira-dashboard/actions/runs/42609393160) checked the exact artifact.

## 1.2.0 completed release (2026-11-08)

- [x] Merge UI/media PR #39 only after all four checks pass; reload from updated main.
- [x] Keep REST, Teamwork Graph CLI and Atlassian MCP, the plugin ID, and existing Paseo requirements.
- [x] Set package, shrinkwrap root/package and MCP handshake metadata to 1.2.0.
- [x] Prepare changelog and handoff; include five reviewed synthetic screenshots.
- [x] Verify both typechecks, 302 Node tests, 189 Chrome tests, source audit and package contents. Clean extracted manifest build passed on macOS arm64. Candidate: `/tmp/jira-1.2.0-candidate/paseo-jira-sprint-workspace-1.2.0.tgz`, 142 files, 1064790 bytes; SHA-256 `dbe0d107eacc3492d17387522e138b70325318525269b8f088b975a960cc79f6`. Rebuild after any packaged changes.
- [x] PR #40 merged; exact-main checks passed at `7e39a4178ada9ffaf5a8431eef9511a224cf4209`.
- [x] Explicit authorization received on 2026-11-08 to merge after green checks, tag, create release notes and publish 1.2.0.
- [x] Published immutable npm 1.2.0 and GitHub release v1.2.0 through OIDC; downloaded bytes verified. Registry approval/deployment is a separate channel.

Policy ticket ECOHELP-182681 remains unresolved. Existing host coverage and mock-only MCP upload verification remain unchanged. No live Jira writes are authorized.

## 1.1.0 release completed (2026-11-07)

Version 1.1.0 is published to npm and deployed in the Paseo registry. Older sections below are historical records; unchecked first-release items do not describe the current delivery status. Atlassian policy questions remain unresolved independently of registry acceptance.

- [x] Merge PRs #23–#27 after green checks; reload main (`3956ad8`) and verify the board loads.
- [x] Set package, shrinkwrap root/package entry and MCP handshake metadata to 1.1.0. Preserve plugin ID and Paseo requirement `>=0.14.0 <0.16.0`.
- [x] Keep REST API, Teamwork Graph CLI OAuth and Atlassian MCP OAuth.
- [x] Add 1.1.0 changelog and update the handoff. Document native mobile draft fallback and unchanged host/upload limitations.
- [x] Refresh and visually review all four public screenshots using synthetic data; update approved media hashes.
- [x] Run full Node/browser tests, both typechecks, package validation and source scan on the release candidate. Passed 296 Node tests, 143 Chrome tests and 14 release-script tests; see `docs/TESTING.md`.
- [x] Pack the final candidate, record SHA-256 outside packaged contents, inspect version/contents and run the manifest build from a clean extraction. Final artifact: `paseo-jira-sprint-workspace-1.1.0.tgz`, 130 files, 1,001,488 bytes; SHA-256 `90b40f0e97dfff51a0238a96aa18975899868457a0b092612a55aa9831f143f5`. Both manifest commands passed on macOS arm64; zero reported production dependency vulnerabilities. This checklist is excluded from the tarball.
- [x] Merge preparation [PR #28](https://github.com/mbranicky/jira-dashboard/pull/28) and verify all four [main checks](https://github.com/mbranicky/jira-dashboard/actions/runs/42390391099) for release commit `5c738db438238222198927ff7fec6659efa7dd1b`.
- [x] Configure the explicitly authorized npm trusted publisher: `mbranicky/jira-dashboard`, workflow `publish.yml`, environment `npm`, direct publication allowed, separate dist-tag management disabled. Successful OIDC publication validated the connection.
- [x] Record the maintainer's explicit instruction to release 1.1.0 with all three connection methods while ECOHELP-182681 remains unresolved. This is release authorization, not new Atlassian policy clearance.
- [x] Publish the authorized [v1.1.0 tag and GitHub release](https://github.com/mbranicky/jira-dashboard/releases/tag/v1.1.0), including release notes, the exact tarball and checksum. The tag remains pinned to `5c738db`.
- [x] Publish [npm 1.1.0](https://www.npmjs.com/package/paseo-jira-sprint-workspace/v/1.1.0) as `latest`; [publishing run](https://github.com/mbranicky/jira-dashboard/actions/runs/42391878271) verified registry integrity and byte-identical download against the tested tarball.
- [x] Install npm 1.1.0 by name on an isolated macOS arm64 Paseo 0.15.3 host. Startup and reload passed; Jira Workspace opened first-run settings with all three connection methods. No Jira credentials or live writes were used. Stop the temporary host and preserve the active installation.
- [x] Submit the separately authorized registry migration in [#2089](https://github.com/getpaseo/plugins/issues/2089); [PR #2090](https://github.com/getpaseo/plugins/pull/2090) was approved and merged. Verify the [live index](https://plugins.paseo.sh/index.json) now uses npm `paseo-jira-sprint-workspace@1.1.0`, preserving listing ID `mbranicky/jira-dashboard`. [Registry deployment](https://github.com/getpaseo/plugins/actions/runs/42409290244) passed. Future npm releases can receive automatic update PRs; each still needs registry approval and deployment.

Screenshot-only [PR #29](https://github.com/mbranicky/jira-dashboard/pull/29) subsequently merged as `58d404d`. Its refreshed assets are on main, not in the immutable npm 1.1.0 package or tag. The registry uses the media shipped with the reviewed npm package. No new version or publication accompanies this record update.

## 1.0.0 release preparation (2026-11-06)

- [x] Choose the public display name **Jira Sprint Workspace**, default plugin ID and package name `paseo-jira-sprint-workspace`, and package version `1.0.0`. Document the ID change for development installations.
- [x] Prepare the 1.0.0 changelog and update installation and setup text for the public repository.
- [x] Review runtime and development dependencies, scripts and packaged files. Keep publication disabled during preparation.
- [x] Confirm the 1.0.0 connection methods: ship all three — REST API with a scoped token, Teamwork Graph CLI OAuth, and Atlassian MCP OAuth.
- [x] Verify that Atlassian documents tools invoking the separately installed Teamwork Graph CLI. The plugin calls a user-selected CLI profile and ships no CLI binary.
- [x] Submit both distribution questions to Atlassian Developer Support. Filed on 6 November 2026 as [ECOHELP-182681](https://ecosystem.atlassian.net/servicedesk/customer/portal/34/ECOHELP-182681).
- [ ] **Local REST tokens — awaiting Atlassian’s response.** Confirm whether a distributed plugin may read a scoped token from the user’s private file, and which supported authentication flow to use if a change is required.
- [ ] **Shared host access — awaiting Atlassian’s response.** Confirm the identity requirements for REST and TWG when the account owner uses several devices or a different person connects to the same host. Record the answer and satisfy any conditions before registry submission. See the [authentication policy review](../../docs/ATLASSIAN_AUTH_POLICY.md#submitted-support-request).
- [x] Record 1.0.0 host coverage: macOS on Apple silicon verified, Ubuntu CI coverage only, Windows and Intel Macs unverified.
- [x] Document verified MCP attachment reads, mock-only upload coverage and how to check an unconfirmed upload in Jira. See [known limitations](../../docs/KNOWN_LIMITATIONS.md#atlassian-mcp).
- [x] Build the 1.0.0 candidate tarball from `8ae5eb1` on Apple silicon and open **Jira Workspace** on an isolated Paseo 0.15.2 host. All mock connection steps passed for REST (8/8), Teamwork Graph CLI (7/7) and Atlassian MCP (7/7). See the [tarball test record](../../docs/TESTING.md#apple-silicon-npm-tarball-test).
- [x] Record the maintainer’s 6 November decision to release all three methods to npm with the local-token and shared-host questions unresolved. Continue tracking Atlassian’s answer before a separate Paseo directory submission.
- [x] Prepare npm installation instructions, the 1.0.0 changelog and public package metadata. The maintainer selected browser-authenticated CLI publication for the first version and GitHub Actions trusted publishing for subsequent releases. On 6 November 2026 the public npm registry returned 404 for `paseo-jira-sprint-workspace`. Recheck the name before publishing.
- [ ] Verify the exact final tarball after release edits. Run CI, review packaged contents and record the final digest before requesting authorization to tag and publish.
- [ ] After authorized npm publication, install version 1.0.0 by name on a clean host. Submit a Paseo directory listing only with separate authorization.

## Before first version

- [x] **Setup guide** — Token creation, complete scopes, `jira.env`, board configuration, project mappings, and entry-skill examples.

  Already covered: `docs/JIRA_SETUP.md` contains the 27-scope checklist, secret-file permissions, token replacement, endpoint references, troubleshooting, attachment limits, and caching. `OVERVIEW.md` describes mappings and skills. Added `docs/GETTING_STARTED.md` with the complete walkthrough and provider/model/mode/isolation setup; corrected outdated attachment wording. Overview rewritten to match Play, workflow drag-and-drop, attachments and provider data flow. Reviewed synthetic setup and interface screenshots are included in the guide and registry media. Reverified all 17 endpoint rows against current public Platform/Software OpenAPI specifications on 2026-11-03: exact 27-scope union. Corrected stale automatic-status checkbox and unsupported-field wording; no tenant requests performed.

- [x] **Connection check** — A “Test connection” action that identifies authentication, permissions, and board-access problems clearly.

  Completed: Test connection checks unsaved URL/file values with fresh read-only authentication, board, sprint and search requests; identifies the failing step, and explicitly reports skipped sprint reads. Four backend tests and two browser tests cover success, failure, freshness and unsaved values. It does not validate write/comment/attachment privileges.

- [x] **Automated UI tests** — Cover settings, modal/panel selection, resize/collapse, navigation persistence, and mobile layouts. Unit tests alone won’t catch the visual regressions we’ve encountered.

  Completed 2026-11-03: 33 Chrome browser tests pass. Cypress component tests mount the real React Native Web dashboard/settings with isolated, schema-validated fixture boundaries. See `docs/TESTING.md`.

  - [x] Add isolated browser harness, scripts, test type checking, and fail-closed RPC fixtures.
  - [x] Verify settings validation, save failures, single success message, provider/model dependencies, and appearance selection.
  - [x] Verify loading/error states, search, sprint overlay, tag expansion, column scrolling, and modal Escape dismissal.
  - [x] Verify real panel dragging, resize cursor, collapse/expand, width/selection retention after navigation, and draft/scroll preservation.
  - [x] Verify 390 px full-screen details, fixed close control, field access, stacked settings, and overlay presets.
  - [x] Finish the complete suite run including 320 px light-theme and cross-ticket draft retention; capture review screenshots.

  Separate remaining gates: approved pixel-diff baselines and actual Paseo host widget/navigation smoke tests. Physical-phone review was completed by the user with no issues reported. Screenshot capture alone is not visual regression comparison.

- [x] **Workflow regression tests** — Verify branch/worktree reuse, archived workspaces, duplicate-click protection, failed transitions, required fields, comments, and attachments.

  Already covered: Node test runner with mocked Jira/Paseo operations and real temporary Git repositories. Tests cover branch reuse and ambiguity, checked-out source branch, archived links, repeated starts, uncertain prompt delivery, transition failures and sequencing, field encoding, linked replies and restrictions, duplicate comment/upload submission, attachment validation, and loopback image previews. Concurrent starts are already covered; a new agent-creation failure/retry test confirms workspace reuse and a single successful skill prompt. Rendered mocked workflows now cover same-column drops, unavailable transitions, required-field rejection/correction, comment posting and linked replies, uncertain delivery, attachment uploads and failed-transfer cleanup, image previews, branch choices and start recovery. All Jira/Paseo service boundaries are mocked; real temporary Git repositories test branch behavior. Live Jira write tests are not a release requirement.

- [x] **Public-repository audit** — Ensure tokens, `.local`, logs, screenshots containing private information, and company-specific defaults cannot enter Git.

  Completed point-in-time pre-Git audit: see `docs/SECRET_AUDIT.md`. Added defensive ignore rules and repeatable `npm run audit:secrets`; removed company-specific default and sanitized public examples. This does not make future secret commits impossible: repeat the audit and inspect the actual staged files before committing.

- [x] **CI checks** — Run type checking and tests on every push and pull request; validate the plugin’s distributable contents.

  Already covered: local `typecheck`, `test`, `audit:secrets` commands and npm package allowlist. Added GitHub Actions for both type checks, Node tests, Chrome component tests, secret scan and package-content checks. Local checks and GitHub Actions run `41613924655` on initial commit `8bd3820` pass, including a clean npm install and all 16 browser tests.

- [x] **Release documentation** — README, license, changelog, supported Paseo version, known limitations, and a short troubleshooting guide.

  Already covered: README documentation index, overview, specification, design guide, troubleshooting, and manifest requirement `paseo >=0.14.0`. Added installation/development instructions, Unreleased changelog, consolidated limitations and user-selected MIT license. Clean production-only copy loaded successfully on Paseo 0.14.0 with an isolated runtime ID; no Jira credentials or mappings copied. Managed Git installation and rendered first-run settings verified on Paseo 0.15.0 at merged main `f67eea528327773ece1da72d8c5d6ededcfe7634`; see `docs/TESTING.md`. That checkpoint used version 0.1.0 and disabled npm publication.

## Worthwhile product improvements

- [x] **Remember dashboard filters:** restore the selected sprint, search, and mobile column when returning from a workspace.

  Sprint selection is saved per board. PR #10 added per-host, per-board session retention for search and the mobile column; it also added a read-only refresh beside uncertain comment drafts.

- [x] **Protect unfinished comments:** retain drafts across ticket changes and closing details, with explicit storage limitations.

  Superseded by PR #27: verified-account-scoped device-local drafts survive reloads on desktop/browser clients. Native mobile clients explicitly report session-only retention. Uncertain delivery remains protected, and a missing durable delivery marker blocks web submission. Regression tests cover identity, restoration and failure paths.

- [x] **Clear partial-failure recovery:** if a workspace is created but agent startup fails, offer a retry that reuses the workspace.

  Existing state recovery and partial-label failure tests provide a base. The explicit failed agent-start test passes. Completed: a Retry start action in the existing modal rechecks resource choices. Browser tests cover retry, branch selection and uncertain delivery with no retry; backend tests verify resource reuse and single prompt delivery.

- [x] **Manual setup checklist:** `docs/GETTING_STARTED.md` guides first-time users through connection → board → mapping → first workspace.

## Initial Git checkpoint

- [x] Audit current Git candidates and package contents without initializing the project repository.
- [x] Choose repository name, hosting, public/private visibility, and license with the user: private `mbranicky/jira-dashboard`, MIT.
- [x] Initialize Git, review the actual staged file list and diff, repeat secret audit, and make the initial commit: `8bd3820`.
- [x] Add remote and push: private `https://github.com/mbranicky/jira-dashboard`, branch `main`. No tag, release or npm publication.
- [ ] Complete the release gates above before tagging or publishing a first public release.

## Dependency audit

2026-11-03: npm audit reports 12 moderate findings through the React Native development-tool dependency tree, no high/critical findings. Suggested automatic remediation replaces the host-aligned React Native version; review compatibility before changing it. Not a clean security audit or public-release approval.

## Git installation readiness (2026-11-03)

- [x] Correct outdated overview and disclose agent-provider data flow.
- [x] Historical baseline (2026-11-03): moved the prototype MCP SDK out of production dependencies. The current MCP implementation requires the SDK and keyring as production dependencies; repeat clean-install verification for that dependency set.
- [x] Declare locked preparation: `npm ci --omit=dev --ignore-scripts`.
- [x] Execute that preparation in an isolated source copy with no existing node_modules or private settings. Installed 11 packages; production dependency audit reported no vulnerabilities. MCP SDK and Cypress absent; production Paseo client import succeeds.
- [x] Install the isolated prepared directory as `jira-dashboard-install-smoke` on Paseo 0.14.0; verify running, then remove it. Existing live plugin remains registered to the real checkout.
- [x] Verify managed Git acquisition/preparation at merged main `f67eea528327773ece1da72d8c5d6ededcfe7634` on Paseo 0.15.0. Actual first-run settings have empty connection fields, disabled connection actions and no mappings. Test registration and checkout removed; existing plugin unchanged. No Jira connection configured or requested. This revision is not tagged or published.

## Paseo 0.15.0 compatibility (2026-11-03)

- [x] Confirm app, daemon and CLI version 0.15.0.
- [x] Check unchanged runtime code against exact 0.15.0 SDK/client in an isolated copy: both type checks, 83 Node tests and 16 browser tests pass.
- [x] Confirm live dashboard, settings and dashboard issue panel render on the 0.15.0 app with read-only Jira data.
- [x] Add separate 0.15.0 CI job, preserving the locked 0.14.0 baseline. Both configurations passed on merged main: 83 Node tests and 33 browser tests, with type checks and package validation (Actions run `41654410542`).
- [x] Verify write-workflow and workspace-start behavior with mocked Jira/Paseo boundaries, without Cloud access or real agents.
- [x] Physical-mobile review by the user: no suspicious behavior or layout issues reported (2026-11-03). Plugin version remains 0.1.0; no release or publication authorized by this compatibility check.

## Listing media and browser coverage

- [x] Capture and visually inspect fictional dashboard, details, settings and mobile screenshots; include manifest media and package checks.
- [x] Replace test icon placeholders with Lucide icons, and verify all 22 browser tests.
- [x] Document preview provenance and exact-digest secret-audit review.

## Live workflow and mobile verification (2026-11-03)

- [x] On the live Paseo 0.15.0 app, open an existing workspace from the dashboard and confirm its Jira tab resolves the issue, with no Start/Open workspace controls inside that workspace tab.
- [x] Scroll a long live description to Jira fields, attachments and comments; confirm the panel header stays available.
- [x] Open the live comment composer, preview a Markdown draft, then discard it without posting.
- [x] Read existing comments with author/creation time and load an authenticated PNG attachment in the in-app preview.
- [x] Collapse dashboard details, navigate to a workspace and back, then expand: selection and collapsed state are retained.
- [x] Re-run the nine settings/mobile browser tests; inspect 390 px dark-theme fields/settings and 320 px light-theme description captures. No horizontal clipping observed in these captures.
- [x] Replace live write/startup testing with synthetic mocked workflow tests, per user direction. Do not request a real test issue or connect to Jira Cloud for automated verification.
- [x] User mobile review: on 2026-11-03, the user reported checking the mobile Jira Dashboard and finding nothing suspicious. Device, OS, orientation and individual checklist steps were not recorded; this is user-reported acceptance, not a claim that every device or keyboard interaction was independently verified.

The live observations used existing private issues but no private screenshots were added to the repository. These checks do not establish native threading, edited-comment ordering, external browser image previews, all workflow validators, or upload success.

## Verification policy

All further automated workflow verification uses synthetic data and mocked Jira/Paseo services. No real Jira data, Cloud connection, posted comments, uploads, status changes or agent runs. Historical read-only observations above remain historical evidence only. The user completed the mobile review with no issues reported.

## Final public-release preparation

- [x] Reverify all documented endpoint scopes against official public OpenAPI documents.
- [x] Register all four reviewed screenshots in manifest media; package validation now rejects missing/empty media.
- [x] Scan all reachable Git history and current Git candidates with checksum-verified Gitleaks 8.30.1: no findings.
- [x] Add the pinned scanner and full-history checkout to CI; merged-main Actions run `41654410542` passed.
- [x] Reassess dependency audit: no production findings; 12 moderate development-only findings documented without an incompatible forced React Native upgrade.
- [x] Research Atlassian's API-token policy using official sources; document findings and local-host distinctions in `docs/ATLASSIAN_AUTH_POLICY.md` (2026-11-03). No explicit local-plugin exemption found.
- [ ] Close the authentication distribution gate: obtain written Atlassian confirmation for this architecture, or adopt a supported authentication design before public distribution/registry submission. Research alone does not establish approval; local-token code remains unchanged.
- [x] Review changes, repeat audits and merge release-readiness PR #2 after its checks passed. Merged-main checks also passed in Actions run `41654410542`.
- [x] Verify clean managed Git installation from merged main `f67eea5` without real Jira credentials; first-run UI verified and temporary installation removed (2026-11-03).
- [x] Make the source repository public and prepare the first release notes. Submission remains a separate decision.

- [x] Refresh README for discovery: dashboard screenshot near the top, main capabilities, setup path, details preview and absolute documentation links for registry/npm readers. Remote assets become anonymously accessible after these changes reach main and the repository is public.

## Credential-handling audit (2026-11-03)

- [x] Audit runtime credential flow without reading actual credentials or contacting Jira Cloud; document findings in `docs/CREDENTIAL_SECURITY.md`.
- [x] Harden descriptor-based file reads, shorten session credential lifetime, remove unused credential-keyed state, normalize cache isolation and sanitize workflow errors.
- [x] Verify with synthetic credential regression tests: all 89 Node tests and both type checks pass. Actual-token secret scan intentionally not run under the no-secret-read constraint.
- [ ] Obtain the separate Atlassian distribution clarification; security hardening does not establish policy approval.

## Alternative Jira connectivity research — 2026-11-03

- [x] Compare public documentation for REST, official MCP v2, TWG CLI, ACLI, third-party wrappers and Forge in `docs/JIRA_CONNECTIVITY_OPTIONS.md`. No credentials read or Jira tenant calls made.
- [ ] Evaluate MCP v2 and TWG OAuth against the complete dashboard contract using synthetic fixtures; verify supported schemas, credential storage and distribution terms for the OAuth methods. The 1.0.0 scope decision retains REST alongside both OAuth options.

## TWG CLI alternative — read-only preview (2026-11-04)

- [x] Verify TWG 1.4.2 command contracts and authorized read-only desktop OAuth/board observations; see `docs/TWG_IMPLEMENTATION.md`.
- [x] Keep OAuth in the CLI; guide terminal login on the host, explicitly bind site/profile, reject background login, and never fall back to REST credentials.
- [x] Read board columns, active/future sprints and assigned issues with bounded pagination and success-only metadata caching.
- [x] Persist sprint selection by board. Multiple active sprints require an explicit or saved selection.
- [x] Show descriptions, fields, comments and attachments in dashboard details and workspace panels; safely preview/download attachments.
- [x] Show sanitized recovery errors and quiet missing-ticket state only for explicit issue-lookup 404 responses.
- [x] Restore local Start work and optional `/skill ISSUE-KEY` dispatch without Jira transitions; preserve branch/worktree reuse and separate dialogs.
- [x] Verify REST and TWG with mocks; standard and Paseo 0.15 CI plus source/history secret scans passed at `f2fd2fc`.
- [x] Consolidate setup/current-scope documentation and correct outdated unsupported-operation wording.
- [x] Review branch against main for REST compatibility, connection isolation and Jira write guards; extend guard coverage to workflow sessions and status discovery.
- [x] Merge read-only PR #4 after checks passed.

Deferred beyond this PR:

- [x] Implement opt-in TWG transitions, screen fields and drag-and-drop using the shared workflow UI; ambiguous destination names fail closed.
- [x] Implement opt-in TWG Markdown comments and linked replies with visibility preservation and duplicate-submission protection.
- [x] Implement opt-in TWG uploads with private temporary files, cleanup, connection identity checks and explicit plugin-only limit guidance.
- [x] Confirm documented CLI invocation by external tools. The shared-host identity question remains open in the 1.0.0 checklist above.

Further automated verification uses mocks, without real Jira writes or agent/skill execution. Any entry skill selected by a user controls its own subsequent actions.

### TWG write-mode verification (feature-parity branch)

- [x] Verify installed 1.4.2 help and bundled output contracts offline.
- [x] Existing configurations remain read-only until explicitly enabled.
- [x] Mocked verification: 135 backend tests and 52 browser tests (complete suites), both typechecks, secret audit and package validation pass.
- [ ] Resolve CLI limitations for duplicate destination names and identifier-only comment restrictions before claiming unrestricted REST parity.
- [x] Read actual attachment settings through a bounded anonymous HTTP supplement for MCP/TWG, with explicit plugin-only fallback; no native metadata capability is claimed.
- [x] Review write integration, including blank visibility restrictions and malformed upload receipts.
- [x] Merge write integration in PR #5 after GitHub checks passed; no live Jira writes are required for automated verification.

### Desktop follow-up (2026-11-04)

- [x] User verified Teamwork Graph attachment upload and linked comment replies in Jira UI.
- [x] User verified workflow moves after the stale-board-status lookup fix, including required story points and the In Development prerequisite before In Progress.
- [x] PR #6 merged with expanded read diagnostics and Settings UI alignment.
- [x] Remove experimental UI headings; preserve documented CLI and public-distribution limitations.
- [x] Refresh user documentation and fictional listing screenshots for both connection options.

These are user-performed live observations. Automated tests continue to use mocks; no live write tests are required or run by the agent.

## Atlassian MCP v2 continuation

- [x] Bring the OAuth branch up to date with merged REST/Teamwork Graph support.
- [x] Exercise the real SDK handshake and tool-catalogue pagination with mocked HTTP; reject closed-session reuse and sanitize transport failures.
- [x] Complete mocked OAuth exchange/refresh, OS-store persistence and account/site verification in the MCP connection flow. User sign-in now works on the current macOS host; other native-store/platform packaging remains unverified.
- [x] Inspect current advertised read/write input schemas and preserve existing connection options; output-contract limitations remain tracked below.

- [x] Mock SDK OAuth discovery, registration, PKCE exchange, refresh and revoked-refresh recovery.
- [x] Add account/site binding validation with mismatch and ambiguity tests; wire identity tools into the MCP connection flow.
- [x] Replace session-only storage with an OS credential-store adapter, restore/rotation/disconnect tests and no plaintext fallback. No real Keychain or Jira access used.

- [x] Verify the combined SDK OAuth/MCP persistence/restart/refresh flow using mocks.
- [x] Integrate the MCP Settings connection and serialize active flows, cancellation, reconnect and disconnect; verify with lifecycle and desktop/mobile RPC mocks.
- [x] Implement the guarded read-only MCP board adapter and opt-in Settings selection using synthetic contracts; cover pagination, caching, permissions, expired sessions and desktop/mobile restrictions with mocks.
- [x] User verified MCP OAuth, board/details/comments and attachment reads on the current host.
- [ ] Before expanding host claims, verify installation and native credential storage on Linux, Windows and Intel Macs.

- [x] Enable MCP local Start work using the shared mapping, branch/worktree and agent workflow, without Jira writes or REST credentials.
- [x] Confirm live MCP attachment preview, download and Open in browser with the user.
- [x] Implement authorized MCP status/comment/reply/upload adapters and UI using advertised input schemas and mocked tests; no live test writes.
- [x] Handle observed MCP comment receipts through exact-ID paginated readback, with mocked regression tests and no automatic write retries.
- [x] Resolve observed MCP name-only transition destinations through exact status lookup, reject ambiguity/incomplete data, recheck before submission and replace raw validation JSON with readable errors. Regression tests use mocks; live successful moves remain unverified.
- [ ] Establish upload preparation/media output contracts through authoritative schemas or safe evidence from ordinary user usage; no live test writes.
- [x] Preserve omitted scope on same-grant OAuth refresh, with explicit reductions and grant separation tested.
- [x] Keep board reads usable when optional workspace discovery fails; test saved-link retention and desktop/mobile warning recovery.
- [x] Add MCP connection reports, themed search highlights, shared linked-reply nesting and manual-workspace navigation.
- [x] Remove temporary OAuth progress, response-shape and catalogue diagnostics; retain only fixed failure codes with no payloads. Privacy/no-log success regressions and all 278 backend tests passed.
- [x] Run full current automated/local verification (2026-11-05): both 0.14/0.15 SDKs, 277 backend and 109 browser tests each, typechecks, source/history scans, package validation, zero-vulnerability npm audit, and clean local production installation/loading. Other OS credential stores and unresolved MCP upload contracts remain separate gates.

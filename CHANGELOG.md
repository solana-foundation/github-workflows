# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

- `audit-fix.yml` fixes advisories against the pnpm pinned in `packageManager`
  by bumping `packageManager`; it used to add an override that had no effect
  and open a pull request that left the advisory in place

## [0.8.0] - 2026-12-22

- Add `dependabot-dedupe.yml` reusable workflow: runs `pnpm dedupe` on
  Dependabot pull requests that change `pnpm-lock.yaml` and commits the result
  to the Dependabot branch with `GITHUB_TOKEN`; needs no GitHub App or secrets
- `pr-hygiene.yml` adds an account age check: pull requests from authors
  without write access whose GitHub account is younger than
  `minimum-account-age-days` are closed; on by default at 30 days, `0` turns
  it off
- `pr-hygiene.yml` adds a pull request size check: pull requests from authors
  without write access that add more than `max-added-lines` lines are closed;
  files that match `max-added-lines-exclude` (lock files by default) do not
  count; on by default at 1000 lines, `0` turns it off
- `pr-hygiene.yml` adds a restricted files check: pull requests from authors
  without write access that change files matching `restricted-files` are
  closed; on by default for `.github/*`, `""` turns it off
- `tidy-audit-fix.mjs` writes advisory overrides as `^X` instead of `>=X`, so a
  later lockfile refresh can never force a new major version into dependents;
  pnpm 10.15.1 writes `>=X`

## [0.7.1] - 2026-12-10

- Update all github-actions to v0.2.18, pinned to its commit SHA;
  `verify-build` now also submits the remote verification job on devnet, and
  `run-tests` installs Surfpool when `anchor_version` is 1.x
- Update squads action to v0.5.2, pinned to its commit SHA

## [0.7.0] - 2026-12-04

- Add `pr-hygiene.yml` reusable workflow: requires an accepted linked issue,
  signed commits and no unreviewed AI attribution on pull requests, each check
  can be turned off with an input; callers need two Actions event policies,
  see the README
- Add `cu-benchmark.yml` reusable workflow: runs the compute-unit benchmark in
  a read-only job and posts the per-instruction deltas against `main` from a
  separate job that never runs pull request code

## [0.6.0] - 2026-12-01

- Add `audit-fix.yml` reusable workflow: fixes pnpm, npm and cargo audit
  advisories in every tracked lockfile and opens a signed pull request
- Add `scripts/tidy-audit-fix.mjs` to merge overlapping overrides written by
  `pnpm audit --fix=override`, which otherwise leave packages with several
  advisories vulnerable
- Add `scripts/tidy-audit-fix.test.mjs`, run with `node --test scripts/tidy-audit-fix.test.mjs`

## [0.5.2] - 2026-08-04

- Update all github-actions to v0.2.15 to fix a bug in v0.2.14

## [0.5.1] - 2026-08-04

- Update all github-actions to v0.2.14 to support prefunding of PMP accounts
- Update squads action to v0.5.1
- Wire `program-id`, `seed`, and `prefund-account` into the `write-metadata-buffer`
  step to pre-fund the canonical metadata PDA (avoids vault
  `SystemProgram.transfer` in Squads proposals)
- Add `prefund-metadata-account` workflow input (default: `true`) to toggle
  metadata PDA pre-funding

## [0.5.0] - 2026-08-04

- Add `squads-export` input: export the combined Squads transaction (program
  upgrade + IDL + verify PDA) for import into the Squads transaction builder
  instead of creating it on-chain, so the deployer keypair needs no proposer
  permission in Squads. Exported transaction is available in the job summary
  and the `squads_tx` output.
- Update squads action to v0.5.0 (export mode support)

## [0.4.3] - 2026-07-21

- Update squads action to v0.4.4

## [0.4.2] - 2026-07-20

- Update all github-actions to v0.2.13

## [0.4.1] - 2026-06-08

- Update all github-actions to v0.2.11

## [0.4.0] - 2026-06-08

- Move repository from `solana-developers` to `solana-foundation`
- Update all action references to `solana-foundation/github-actions` and `solana-foundation/squads-program-action`

## [0.3.6] - 2026-06-08

- Update solana-verify to v0.5.0

## [0.3.5] - 2026-05-15

- Update all github-actions to v0.2.10

## [0.3.1] - 2026-04-29

- Update all github-actions to v0.2.9
- Update squads-program-action to v0.4.0
- Add program-metadata IDL upload support via `use-program-metadata-idl` input (default: true)
- Integrate `metadata-upload` and `write-metadata-buffer` actions
- Support both direct metadata upload and Squads multisig buffer workflow
- Expose `metadata_buffer` output from reusable workflow

## [0.2.11] - 2024-07-26

- Update github actions to use v0.2.7

## [0.2.10] - 2024-07-26

- Pass library-name to export-pda-tx

## [0.2.7] - 2025-05-02

- Make program-id input mandatory and add a check that program keypair secret and program-id input match

## [0.2.6] - 2025-04-25

- Updated Node.js requirement to >=20.11.1 for compatibility with @solana/codecs-numbers

### Changed

## [0.2.4] - 2024-03-21

### Changed

- Added delay before verify build step to ensure program upgrade is finalized before verify

## [0.2.2] - 2024-03-21

### Changed

- Fix issue in extend program action

## [0.2.1] - 2024-03-21

### Changed

- Fix issue in extend program action

## [0.2.0] - 2025-02-05

### Changed

- Updated CI/CD pipeline with reusable workflow configurations
- Enhanced build and test automation
- Now using solana actions version 0.2.0
- Updated readme

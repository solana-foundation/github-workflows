## Reusable Github workflow to build, deploy and verify solana programs and IDLs

This repository provides GitHub workflows that automatically build, verify, and deploy solana programs including their IDL uploads.
These workflows use the [Solana Foundation GitHub Actions](https://github.com/solana-foundation/github-actions) and combine them into an easy to use workflow. 
There is also squads multisig support which is highly recommended to be used.
For the workflow you just need to set `use-squads` to true and add the needed secrets to use the [squads program action](https://github.com/solana-foundation/squads-program-action) automatically.

### Migrating from solana-developers

This repository moved from `solana-developers` to `solana-foundation`. Update your workflow references:

```yaml
# Before
uses: solana-developers/github-workflows/.github/workflows/reusable-build.yaml@v0.3.6

# After
uses: solana-foundation/github-workflows/.github/workflows/reusable-build.yaml@v0.5.0
```

If you call `solana-developers/github-actions` or `solana-developers/squads-program-action` directly in your own workflows, update those references to `solana-foundation` as well.

### Features

- ✅ Automated program builds
- ✅ Program verification against source code
- ✅ IDL buffer creation and uploads
- ✅ Squads multisig integration
- ✅ Program deploys for both devnet and mainnet
- ✅ Compute budget optimization
- ✅ Retry mechanisms for RPC failures
- ✅ Running anchor tests
- ✅ Caching for faster reruns for all installs
- ✅ Extend program automatically
  
### How to use

Easiest is to follow this [Video Guide](https://youtu.be/h-ngRgWW_IM). 

Create a Solana Program. Either a [native program](https://solana.com/de/developers/guides/getstarted/local-rust-hello-world) and an [anchor program](https://www.anchor-lang.com/docs/quickstart/local). The program with the `anchor.toml` and/or `cargo.toml` need to be in the root of your repository for these workflows to work out of the box.

```yaml
name: Devnet Build and Deploy

on:
  workflow_dispatch:
    inputs:
      priority_fee:
        description: "Priority fee for transactions"
        required: true
        default: "300000"
        type: string

jobs:
  build:
    uses: solana-foundation/github-workflows/.github/workflows/reusable-build.yaml@v0.5.0
    with:
      program: "hello_world"
      program-id: "YOUR_PROGRAM_ID"
      network: "devnet"
      deploy: true
      upload_idl: true
      verify: false
      use-squads: false
      priority-fee: ${{ github.event.inputs.priority_fee }}
    secrets:
      DEVNET_SOLANA_DEPLOY_URL: ${{ secrets.DEVNET_SOLANA_DEPLOY_URL }}
      DEVNET_DEPLOYER_KEYPAIR: ${{ secrets.DEVNET_DEPLOYER_KEYPAIR }}
      PROGRAM_ADDRESS_KEYPAIR: ${{ secrets.PROGRAM_ADDRESS_KEYPAIR }}
```

Or for mainnet with source code verification and squads integration:

```yaml
name: Release to mainnet with IDL and verify

on:
  workflow_dispatch:
    inputs:
      priority_fee:
        description: "Priority fee for transactions"
        required: true
        default: "300000"
        type: string

jobs:
  build:
    uses: solana-foundation/github-workflows/.github/workflows/reusable-build.yaml@v0.5.0
    with:
      program: "transaction_example"
      program-id: "YOUR_PROGRAM_ID"
      network: "mainnet"
      deploy: true
      upload_idl: true
      verify: true
      use-squads: true
      priority-fee: ${{ github.event.inputs.priority_fee }}

    secrets:
      MAINNET_SOLANA_DEPLOY_URL: ${{ secrets.MAINNET_SOLANA_DEPLOY_URL }}
      MAINNET_DEPLOYER_KEYPAIR: ${{ secrets.MAINNET_DEPLOYER_KEYPAIR }}
      PROGRAM_ADDRESS_KEYPAIR: ${{ secrets.PROGRAM_ADDRESS_KEYPAIR }}
      MAINNET_MULTISIG: ${{ secrets.MAINNET_MULTISIG }}
      MAINNET_MULTISIG_VAULT: ${{ secrets.MAINNET_MULTISIG_VAULT }}
```

There are three examples:

- [Anchor Program](https://github.com/Woody4618/anchor-github-action-example)
- [Native Program](https://github.com/Woody4618/native-solana-github-action-example)
- [Anchor Program using Squads](https://github.com/Woody4618/workflow-tutorial) 

### Required Secrets for specific actions

Some of the options of the build workflow require you to add secrets to your repository:

```bash
# Network RPC URLs
DEVNET_SOLANA_DEPLOY_URL=   # Your devnet RPC URL - Recommended to use a payed RPC url
MAINNET_SOLANA_DEPLOY_URL=  # Your mainnet RPC URL - Recommended to use a payed RPC url

# Deployment Keys
DEVNET_DEPLOYER_KEYPAIR=    # Keypaig in the format of byte array [3, 45, 23, ...]
MAINNET_DEPLOYER_KEYPAIR=   # Keypaig in the format of byte array [3, 45, 23, ...]

PROGRAM_ADDRESS_KEYPAIR=    # Keypair of the program address - Needed for initial deploy and for native programs to find the program address. Can also be overwritten in the workflow if you dont have the keypair.

# For Squads integration (There is sadly no devnet squads ui)
MAINNET_MULTISIG=          # Mainnet Squads multisig address
MAINNET_MULTISIG_VAULT=    # Mainnet Squads vault address
```

This is how you can run anchor tests everytime tests or the program changed on push: 

```yaml
name: Anchor Tests

on:
  push:
    branches: [main]
    paths:
      - "programs/**"
      - "tests/**"
      - "Anchor.toml"
      - "Cargo.toml"
      - "Cargo.lock"
  workflow_dispatch:
    inputs:
      program:
        description: "Program to test"
        required: true
        default: "transaction_example"

jobs:
  test:
    uses: solana-foundation/github-workflows/.github/workflows/test.yaml@v0.5.0
    with:
      program: ${{ 'transaction_example' }}
```

### Extend and automate

You can easily extend or change your workflow. For example run the build workflow automatically on every push to a development branch.

```bash
  push:
    branches:
      - develop
      - dev
      - development
    paths:
      - 'programs/**'
      - 'Anchor.toml'
      - 'Cargo.toml'
      - 'Cargo.lock'
```

Or run a new release to mainnet on every tag push for example.

```bash
  push:
    tags:
      - 'v*'
```

Or you can setup a matrix build for multiple programs and networks.
Customize the workflow to your needs!

### Audit fix

`audit-fix.yml` opens a signed pull request on branch `fix/audit-advisories` that fixes known vulnerabilities in every lockfile tracked by git:

- `pnpm-lock.yaml`: `pnpm audit --fix=override`, then `scripts/tidy-audit-fix.mjs` merges overlapping overrides pnpm writes for packages with several advisories and caps every override at the fix's major (`^X`, not the `>=X` pnpm 10.15.1 writes), then `pnpm install --lockfile-only`. When the vulnerable package is the pnpm pinned in `packageManager`, which overrides do not affect, the script bumps `packageManager` to the fixed version instead of keeping the override
- `package-lock.json`: `npm audit fix --package-lock-only --ignore-scripts` (all severities)
- `Cargo.lock`: `cargo update --recursive` for every crate `cargo audit` flags

Every `Cargo.lock` is audited from the repo root, so the root `.cargo/audit.toml` applies to all of them. Only `package.json`, `pnpm-workspace.yaml` and lockfiles are committed.

Each directory runs the pnpm version from its `packageManager` field and the Rust toolchain from its `rust-toolchain.toml`. The audits then re-run in a non-blocking `Verify audits pass` step that lists anything without a compatible fix.

To ignore an advisory, add it to `auditConfig.ignoreGhsas` in `pnpm-workspace.yaml` or to `.cargo/audit.toml`. Do not pass `--ignore` or `--ignore-unfixable` to `pnpm audit`: in pnpm 11 they only write config and exit without auditing.

Callers must enable "Allow GitHub Actions to create and approve pull requests" in the repository's Actions settings.

```yaml
name: Audit Fix

on:
  schedule:
    - cron: "30 9 * * *"
  workflow_dispatch:

permissions:
  contents: write
  pull-requests: write

concurrency:
  group: audit-fix
  cancel-in-progress: false

jobs:
  audit-fix:
    uses: solana-foundation/github-workflows/.github/workflows/audit-fix.yml@v0.6.0
```

Optional inputs:

- `audit-level` (default `low`): minimum severity pnpm fixes and pnpm and npm verify

### CU benchmark

`cu-benchmark.yml` runs a program's compute-unit benchmark on every pull request and posts the per-instruction deltas against `main` as a comment, using [`cu-benchmark`](https://github.com/solana-foundation/github-actions/tree/main/cu-benchmark).

It runs in two jobs, so the code under test never holds a token that can write to the pull request:

1. **Run benchmark** (`contents: read`): checks out the pull request without persisting credentials, runs the repository's `./.github/actions/setup` with `rust-cache-key`, runs `command`, and uploads the report.
2. **Comment compute units** (`pull-requests: write`): checks out the base commit, copies the one report file into place and posts the comment. It never runs pull request code, and it is skipped for pull requests from forks.

A job that holds `pull-requests: write` while running pull request code could approve its own pull request when "Allow GitHub Actions to create and approve pull requests" is on.

```yaml
name: Benchmark

on:
  pull_request:

permissions:
  contents: read

concurrency:
  group: ${{ github.workflow }}-${{ github.head_ref || github.run_id }}
  cancel-in-progress: true

jobs:
  benchmark:
    permissions:
      contents: read
      pull-requests: write
    uses: solana-foundation/github-workflows/.github/workflows/cu-benchmark.yml@<release commit SHA> # v0.7.0
    with:
      report-path: tests/integration-tests/cu_report.md
```

Inputs:

- `report-path` (required): repo-relative path of the `cu_report.md` the command writes; `cu_baseline.md` next to it on `main` is the baseline
- `command` (default `just test-and-benchmark`): runs the benchmark; put any extra build steps in it or in the recipe
- `rust-cache-key` (default `benchmark`): passed to `./.github/actions/setup`, the only setup input the workflow sets, so any other setup a benchmark needs goes in the setup action's defaults or in `command`

Grant `pull-requests: write` on the calling job only, pin the workflow to a release commit rather than a tag, and never pass `secrets` (or `secrets: inherit`): the benchmark job runs pull request code.

The report is posted as `github-actions[bot]` as written, so code the benchmark runs (a dependency or build script) can still put any markdown in that one comment. It cannot approve, push or touch other pull requests.

### PR hygiene

`pr-hygiene.yml` runs six checks on pull requests from people who are not bots:

- **Account age**: authors without write access must have a GitHub account at least `minimum-account-age-days` old (30 by default). Otherwise the pull request gets a comment saying when the account qualifies and is closed. This happens once per pull request, so a maintainer can reopen it to accept it anyway; the check stays failed.
- **Pull request size**: authors without write access may add at most `max-added-lines` lines (1000 by default). Deleted lines and files matching `max-added-lines-exclude` (lock files by default) do not count. Otherwise the pull request gets a comment listing its largest files and asking for smaller pull requests, and is closed. This happens once per pull request, so a maintainer can reopen it to accept it anyway; the check stays failed. GitHub lists at most 3,000 files per pull request, so files past that are not counted.
- **Restricted files unchanged**: authors without write access may not add, edit, delete or rename files matching `restricted-files` (everything under `.github` by default). Otherwise the pull request gets a comment listing the files and is closed. This happens once per pull request, so a maintainer can reopen it to accept it anyway; the check stays failed while those files are changed. Pull requests with more than 3,000 changed files fail the check without being closed, because GitHub does not list the rest.
- **Accepted issue linked**: authors without write access must link an open issue labelled `accepted` with a closing keyword (`Fixes #12`, `closes: #12`, an issue URL; the first 10 are checked), or write `Linked issue: trivial`. Otherwise the pull request is labelled `needs-issue`, gets a comment and is closed. When the check later passes, it clears the label and reopens the pull request, but only if this check closed it: someone else closing it, a `stale` label, or the size or restricted files check having closed it keeps it closed.
- **Commits signed**: requests changes while any commit is unverified, and dismisses that review once every commit verifies. GitHub lists at most 250 commits per pull request, so enforce signing with the branch ruleset's "Require signed commits" too; this check is the explanation contributors see.
- **No unreviewed AI attribution**: authors without write access must not leave AI tool attribution in the title, description, commits or branch name.

The caller must use `pull_request_target`, so the checks can label, comment on and close pull requests from forks. The workflow never checks out or runs pull request code, and `pull_request_target` always runs the caller file from the default branch, so a pull request cannot change the checks it is judged by.

Since December 2, 2026 GitHub blocks `pull_request_target` in public repositories unless an Actions event policy allows it; blocked runs end in `startup_failure` with no jobs. Once a repository has any event policy, that default block no longer applies to any of its workflows, so a policy scoped to `pr-hygiene.yml` alone would let every other workflow run on `pull_request_target` too. Add two policies in the repository's Settings > Actions > Policies:

1. **Allow pr-hygiene**: target the workflow path `.github/workflows/pr-hygiene.yml` and allow the `pull_request_target` event.
2. **Block it everywhere else**: target all workflows except `.github/workflows/pr-hygiene.yml` and allow every event except `pull_request_target`. This is an allowlist, so an event left off it is blocked for those workflows and their runs end in `startup_failure`.

```yaml
name: PR hygiene

on:
  pull_request_target:
    branches: [main]
    types: [opened, edited, synchronize, reopened]

permissions:
  contents: read
  issues: write
  pull-requests: write

concurrency:
  group: pr-hygiene-${{ github.event.pull_request.number }}
  cancel-in-progress: true

jobs:
  pr-hygiene:
    uses: solana-foundation/github-workflows/.github/workflows/pr-hygiene.yml@v0.7.0
```

Every check runs by default. Turn one off with its input:

```yaml
jobs:
  pr-hygiene:
    uses: solana-foundation/github-workflows/.github/workflows/pr-hygiene.yml@v0.7.0
    with:
      attribution: false
```

Optional inputs, all `true` by default:

- `linked-issue`: accepted issue linked
- `signed-commits`: commits signed
- `attribution`: no unreviewed AI attribution

Set `minimum-account-age-days` to change the account age the account age check requires, or to `0` or less to turn it off:

```yaml
jobs:
  pr-hygiene:
    uses: solana-foundation/github-workflows/.github/workflows/pr-hygiene.yml@<release commit SHA> # v0.8.0
    with:
      minimum-account-age-days: 180
```

Set `max-added-lines` to change the size limit, or to `0` or less to turn the check off. `max-added-lines-exclude` lists the files not to count, one glob per line; the default is `*.lock`, `*.lockb`, `*pnpm-lock.yaml`, `*package-lock.json`, `*npm-shrinkwrap.json` and `*go.sum`. Setting it replaces the default, so repeat the lock files you use. Globs match the full path and `*` also matches `/`:

```yaml
jobs:
  pr-hygiene:
    uses: solana-foundation/github-workflows/.github/workflows/pr-hygiene.yml@<release commit SHA> # v0.8.0
    with:
      max-added-lines: 500
      max-added-lines-exclude: |
        *.lock
        *pnpm-lock.yaml
        */generated/*
        idl/*.json
```

Set `restricted-files` to change which files authors without write access may not change, one glob per line, or to `""` to turn the check off. Setting it replaces the default `.github/*`, so repeat that if you still want it. Globs match the full path and `*` also matches `/`, so use `.github/*` for a whole folder; `.github` or `.github/` alone does not match the files in it:

```yaml
jobs:
  pr-hygiene:
    uses: solana-foundation/github-workflows/.github/workflows/pr-hygiene.yml@<release commit SHA> # v0.8.0
    with:
      restricted-files: |
        .github/*
        SECURITY.md
        scripts/ci/*
```

A turned-off check reports as skipped. Checks report as `pr-hygiene / <check name>`; update any ruleset that requires them by their old names.

### Dependabot dedupe

`dependabot-dedupe.yml` runs `pnpm dedupe` on Dependabot pull requests that change `pnpm-lock.yaml` and commits the result to the Dependabot branch with the workflow's `GITHUB_TOKEN`, so a `pnpm dedupe --check` step in CI passes without a manual fix. It needs no GitHub App and no secrets.

It runs in two jobs, so the job that reads pull request files never holds a write token:

1. **Dedupe lockfile** (`contents: read`): checks out the pull request head without persisting credentials, installs the pnpm version from the `packageManager` field in `working-directory`'s `package.json`, runs `pnpm dedupe --lockfile-only --ignore-scripts --ignore-pnpmfile`, which installs nothing and runs no package or pnpmfile code, and uploads the lockfile if it changed.
2. **Commit deduped lockfile** (`contents: write`): commits the lockfile with the GraphQL `createCommitOnBranch` mutation. It never checks out pull request code.

The commit:

- is signed by GitHub, so it passes "Require signed commits"
- fails instead of overwriting if Dependabot pushed again after the run started
- carries `[dependabot skip]`, so Dependabot can still rebase the pull request and overwrite the commit; the workflow then dedupes again

The workflow only runs on pull requests Dependabot opened from a branch in the same repository.

GitHub holds the workflow runs that a `GITHUB_TOKEN` commit triggers until a maintainer approves them, so approve the pending runs on the pull request to start CI on the deduped commit. Those runs are started by `github-actions[bot]`, not Dependabot, so GitHub does not apply its [Dependabot restrictions](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-on-actions) to them: they get the repository's Actions secrets and default `GITHUB_TOKEN` permissions while running the updated dependencies. Review the update before approving. The approved run of this workflow finds nothing to dedupe and commits nothing.

The caller uses `pull_request` and grants `contents: write`; Dependabot-triggered runs get a read-only `GITHUB_TOKEN` unless the workflow's `permissions` raise it.

```yaml
name: Dependabot dedupe

on:
  pull_request:
    types: [opened, synchronize, reopened]
    paths: [pnpm-lock.yaml]

permissions:
  contents: write

concurrency:
  group: dependabot-dedupe-${{ github.event.pull_request.number }}-${{ github.actor }}
  cancel-in-progress: true

jobs:
  dedupe:
    uses: solana-foundation/github-workflows/.github/workflows/dependabot-dedupe.yml@<release commit SHA> # v0.8.0
```

Optional inputs:

- `working-directory` (default `.`): repo-relative directory that holds `package.json` and `pnpm-lock.yaml`; match it in the caller's `paths` filter

## How to setup Squads integration:

In general its recommended to use the [Squads Multisig](https://docs.squads.so/main/getting-started/create-a-squad) or any other multisig plattform to manage your programs.
It makes your program deployments more secure and is considered good practice.

1. Setup a new squad in [Squads](https://v4.squads.so/squads/) then transfer your program authority to the squad.

<img width="1345" alt="image" src="https://github.com/user-attachments/assets/c1b9d003-806f-4389-bf4c-3275f180f479" />


2. Add your local keypair to the squad as a member (At least needs to have voter permissions) so that it can propose transactions. And also add that keypair as a github secret.
   To run it locally add the following to your .secrets file:

```bash
DEVNET_DEPLOYER_KEYPAIR=
MAINNET_DEPLOYER_KEYPAIR=
```

<img width="832" alt="image" src="https://github.com/user-attachments/assets/492eee0c-48d0-4748-838e-849d7b91f773" />


2. Add the multisig information to your `.secrets` file if you want to run it locally or add them to your github action secrets (Not workflow secrets) if you want to run it in github actions:

<img width="1384" alt="image" src="https://github.com/user-attachments/assets/8bb62dab-d17b-4163-be0f-52ce51affc32" />


```bash
DEVNET_MULTISIG=        # Sadly at the time of writing squads V4 does not support devnet
DEVNET_MULTISIG_VAULT=  # Sadly at the time of writing squads V4 does not support devnet
MAINNET_MULTISIG=
MAINNET_MULTISIG_VAULT=
```

Where Multisig vault is the address you can find on the top left corner in the [Squads Dachboard](https://v4.squads.so/squads/)
The MULTISIG is the address of the multisig you want to use this one you can find the the settings. Its a bit more hidden so that people dont accidentally use it as program upgrade authority.

<img width="1735" alt="image" src="https://github.com/user-attachments/assets/34584a9a-62b9-42c9-a6c4-4e4bf99e6631" />

What this workflow will do is write a program and an IDL buffer for your program and then propose a transaction that you can approve in the Squads UI.

Once the build was successful you can see the program upgrade transaction in your squads ui: 

<img width="1836" alt="image" src="https://github.com/user-attachments/assets/fde50e11-00b8-4c3b-923f-f18029edacdf" />

### Export mode (no proposer permission for the CI keypair)

Proposing the transaction from CI requires the deployer keypair to have proposer permission in Squads. If you cannot add a CI key to your multisig, set `squads-export: true` (together with `use-squads: true`). The workflow then exports the combined transaction (program upgrade + IDL + verify PDA) instead of creating it on-chain. A multisig member imports it once into the Squads transaction builder to create the proposal — still one transaction and one approval. The exported transaction is printed in the job summary and available as the `squads_tx` workflow output.


### Additional step for verification when using squads

The verification process with Osec API will start automatically as soon as you submitted the transaction in squads that wrote the Verify PDA. 

If it does not show as verified in the explorer after a while you can use this command to see the proggress of the verification or trigger a new run if it did not trigger automatcally: 

```bash
solana-verify remote submit-job --program-id <yourProgramId>  --uploader <yourSquadVaultAddress>
```


Close Buffer:

In case your workflow fails and the buffer was already created and transfered to your squads vault you can close that buffer using this [script](https://github.com/solana-foundation/github-actions?tab=readme-ov-file#close-buffer-in-case-of-failure). 


### Running the actions locally (optional)

If you for some reason want to run the actions locally you can do so with the following commands using the act command.

Follow the instructions [here](https://nektosact.com/installation/index.html) to install act.

1. Build

You need to copy the workflow file to your local `.github/workflows` directory because act does not support reusable workflows.
Just pick the parameters you want. This is using act to run the workflow locally. Good for testing or if you dont want to install anything because this is running in docker and outputs the build artifacts as well.

```bash
act -W .github/workflows/reusable-build.yaml \
 --container-architecture linux/amd64 \
 --secret-file .secrets \
 workflow_dispatch \
 --input program=transaction-example \
 --input network=devnet \
 --input deploy=true \
 --input upload_idl=true \
 --input verify=true \
 --input use-squads=false
```

2. Run anchor tests

Note: The anchor tests use solana-test-validator which does not work in act docker container on mac because of AVX dependency. Either run them in github, locally without docker or open PR to fix it. I couldnt find a nice way to make local-test-validator run in act.
You can adjust the workflow to run your specific tests as well.

```bash
act -W .github/workflows/test.yaml \
 --container-architecture linux/amd64 \
 --secret-file .secrets \
 workflow_dispatch \
 --input program=transaction-example
```


## 📝 Todo List

### Program Verification

- [x] Trigger verified build PDA upload
- [x] Verify build remote trigger
- [x] Support and test squads Verify
- [x] Support and test squads IDL
- [x] Support and test squads Program deploy

### Action Improvements

- [x] Separate IDL and Program buffer action
- [x] Remove deprecated cache functions
- [x] Remove node-version from anchor build
- [x] Skip anchor build when native program build
- [ ] Make verify build and anchor build in parallel
- [x] Trigger release build on tag push
- [x] Trigger devnet releases on develop branch?
- [x] Make solana verify also work locally using cat
- [x] Use keypairs to find deployer address to remove 2 secrets
- [x] Add priority fees
- [x] Add extend program if needed
- [x] Bundle the needed TS scripts with the .github actions for easier copy paste

### Testing & Integration

- [x] Add running tests
  - Research support for different test frameworks
- [ ] Add Codama support
- [ ] Add to solana helpers or mucho -> release


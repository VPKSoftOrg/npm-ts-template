# npm-ts-template

A [NPM](https://en.wikipedia.org/wiki/Npm) package [TypeScript](https://en.wikipedia.org/wiki/TypeScript) template.

The package is written in [TypeScript 7](https://www.typescriptlang.org), built with [tsdown](https://tsdown.dev) into both CommonJS and ES module output with type declarations, tested with [Jest](https://jestjs.io) (using [@swc/jest](https://swc.rs/docs/usage/jest) to run TypeScript) and linted and formatted with [Biome](https://biomejs.dev).

Development uses Node.js 26 (see `.nvmrc`; the CI workflows read the version from it). The development tools need at least Node.js 22.18, set by `devEngines` in `package.json`. The built package supports Node.js 22 or later, set by `engines.node` in `package.json`; the CI workflow runs the tests on every supported Node.js version (22, 24 and 26).

Jest does not type-check the tests, so run `npm run typecheck` to check types. The CI workflow runs it too.

# Getting started

- Change the `name` value from the `package.json` to match your package _name_. The template's own name, `npm-ts-template`, is already taken on npm, and the publish workflow refuses to publish under it
- Change the `version` value from the `package.json` to match your package _version_
- Change the `description` value from the `package.json` to match your package _description_
- Change the `keywords` value from the `package.json` to match your package _keywords_
- Change the `author` value from the `package.json` to match your package _author_
- Change the `repository.url` value from the `package.json` to match your package _repository_
- Change the `bugs.url` value from the `package.json` to match your package _bug reporting URL_
- Change the `homepage` value from the `package.json` to match your package _homepage_
- Change the `engines.node` value from the `package.json` if your package needs a newer Node.js version. Keep the Node.js versions in `.github/workflows/test_build.yml` and the major version of `@types/node` in step with it
- Change the year and the copyright holder in the `LICENSE` file
- List any third-party code you copy into your package, and your changes to it, in `src/README.md`. It is a place for credits in the repository; it is not published with the package

# Build, lint and publish

## Build

`npm run build`

## Type check

`npm run typecheck`

## Test

`npm run test`

## Lint

`npm run lint`

## Lint with fixing

`npm run lint-fix`

## Check the package exports

`npm run check-exports`

Checks with [Are the types wrong?](https://arethetypeswrong.github.io) and [publint](https://publint.dev) that the packed package resolves correctly for CommonJS, ES module and bundler users.

## Publish

The recommended way is to publish from GitHub Actions with the included `.github/workflows/npm-publish.yml` workflow, which runs when a GitHub release is published:

- Publish the first version manually (`npm publish`) so the package exists on [npmjs.com](https://www.npmjs.com).
- In your GitHub repository, create an environment named `npm` (_Settings_ > _Environments_) and add yourself as a required reviewer, so every publish waits for your approval. If you don't want that, remove the `environment: npm` line from the workflow.
- On npmjs.com, open the package's _Settings_ and add a [trusted publisher](https://docs.npmjs.com/trusted-publishers) for GitHub Actions with your repository, the `npm-publish.yml` workflow file name and the `npm` environment.
- Update the `version` in `package.json`, then publish a GitHub release tagged with the same version (`1.2.3` or `v1.2.3`). The workflow checks that the tag matches the version, then lints, type checks, builds, tests and publishes the package with [provenance](https://docs.npmjs.com/generating-provenance-statements). No npm token secret is needed.

To publish manually, log in with `npm login` and run `npm publish`.

# Maintenance notes

- npm runs the install scripts of dependencies only when `allowScripts` in `package.json` allows them. The scripts of `@swc/core` and `@parcel/watcher` are denied because nothing needs them: swc gets its binary from a platform package, and Jest works without the native file watcher. Review any new package that npm warns about with `npm install-scripts ls`.
- `overrides` in `package.json` force the newest `glob` and `minimatch` versions, because Jest's coverage tooling still depends on older, vulnerable ones. Remove the overrides once `npm ls glob minimatch` shows Jest using current versions without them.
- tsdown is still in its 0.x versions, where a minor version can contain breaking changes. Read its release notes before moving to a new minor version.
- If a ruleset or branch protection requires the CI checks, it names them by the job names in `.github/workflows/test_build.yml` (`Build, lint and type check` and `Test on Node.js <version>`). Update the required checks whenever you rename a job or change the tested Node.js versions, or pull requests can't be merged.

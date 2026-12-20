# npm-ts-template

A [NPM](https://en.wikipedia.org/wiki/Npm) package [TypeScript](https://en.wikipedia.org/wiki/TypeScript) template.

The package is written in [TypeScript 7](https://www.typescriptlang.org), built with [tsdown](https://tsdown.dev) into both CommonJS and ES module output with type declarations, tested with [Jest](https://jestjs.io) (using [@swc/jest](https://swc.rs/docs/usage/jest) to run TypeScript) and linted and formatted with [Biome](https://biomejs.dev).

Development uses Node.js 26 (see `.nvmrc`; the CI workflows read the version from it). The built package itself targets Node.js 20 or later, set by `engines.node` in `package.json`.

Jest does not type-check the tests, so run `npm run typecheck` to check types.

# Getting started

- Change the `name` value from the `package.json` to match your package _name_
- Change the `version` value from the `package.json` to match your package _version_
- Change the `description` value from the `package.json` to match your package _description_
- Change the `keywords` value from the `package.json` to match your package _keywords_
- Change the `author` value from the `package.json` to match your package _author_
- Change the `repository.url` value from the `package.json` to match your package _repository_
- Change the `bugs.url` value from the `package.json` to match your package _bug reporting URL_
- Change the `homepage` value from the `package.json` to match your package _homepage_
- Change the `engines.node` value from the `package.json` if your package needs a newer Node.js version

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

The recommended way is to publish from GitHub Actions with the included `.github/workflows/npm-publish.yml` workflow, which runs when a GitHub release is created:

- Publish the first version manually (`npm publish`) so the package exists on [npmjs.com](https://www.npmjs.com).
- On npmjs.com, open the package's _Settings_ and add a [trusted publisher](https://docs.npmjs.com/trusted-publishers) for GitHub Actions with your repository and the `npm-publish.yml` workflow file name.
- Create a GitHub release: the workflow lints, builds, tests and publishes the package with [provenance](https://docs.npmjs.com/generating-provenance-statements). No npm token secret is needed.

To publish manually, log in with `npm login` and run `npm publish`.

# npm-ts-template

An [npm](https://www.npmjs.com) package template for [TypeScript](https://www.typescriptlang.org).

The package is written in [TypeScript 7](https://www.typescriptlang.org), built with [tsdown](https://tsdown.dev) into both CommonJS and ES module output with type declarations, tested with [Jest](https://jestjs.io) (using [@swc/jest](https://swc.rs/docs/usage/jest) to run TypeScript) and linted and formatted with [Biome](https://biomejs.dev).

Development uses Node.js 26 (see `.nvmrc`; the CI workflows read the version from it). The development tools need at least Node.js 22.18, set by `devEngines` in `package.json`. The built package supports Node.js 22 or later, set by `engines.node` in `package.json`; the CI workflow runs the tests on every supported Node.js version (22, 24 and 26).

Jest does not type-check the tests, so run `npm run typecheck` to check types. The CI workflow runs it too.

# Getting started

After creating your repository from this template, run the setup script in the repository folder. It works before `npm install`, because it uses only Node.js itself:

```sh
npm run setup
```

It asks for each value and suggests a default where it can: the package name and the repository URL come from your git remote, and the author from your git user name. Press Enter to accept a default. Before changing anything, it shows a summary and asks for confirmation.

The script:

- sets `name`, `version`, `description`, `keywords`, `author`, `repository.url`, `bugs.url` and `homepage` in `package.json`. It refuses the template's own name, `npm-ts-template`, which is already taken on npm
- sets `engines.node` to the oldest Node.js version your package supports, tests that version and every even (LTS) version after it in `.github/workflows/test_build.yml`, and installs the matching `@types/node` major version. The version can be from 22, the oldest one the development tools run on, to the version in `.nvmrc`
- sets the year and the copyright holder in `LICENSE`
- updates `package-lock.json` for the new name and version
- optionally deletes itself and its tests (`tests/setup.test.ts`) when done

To run it without questions, pass the values as options together with `--yes`. Options you leave out use the defaults:

```sh
npm run setup -- --yes --name my-package --author "Your Name" --repository https://github.com/owner/my-package
```

| Option               | Value                                                                        |
| -------------------- | ---------------------------------------------------------------------------- |
| `--name`             | Package name, for example `my-package` or `@my-scope/my-package`             |
| `--version`          | Package version, for example `0.1.0`                                         |
| `--description`      | Package description                                                          |
| `--keywords`         | Comma-separated keywords                                                     |
| `--author`           | Package author                                                               |
| `--repository`       | GitHub repository URL, for example `https://github.com/owner/repo`           |
| `--node`             | Oldest supported Node.js major version, from `22` to the version in `.nvmrc` |
| `--copyright-holder` | Copyright holder in `LICENSE` (defaults to the author)                       |
| `--copyright-year`   | Copyright year in `LICENSE` (defaults to the current year)                   |
| `--remove-script`    | Delete the setup script and its tests when done                              |
| `--skip-install`     | Don't run npm to update `package-lock.json` and `@types/node`                |
| `--yes`, `-y`        | Don't ask: use the given options and the defaults                            |
| `--help`, `-h`       | List the options                                                             |

What's left to do by hand:

- Write your own `README.md`.
- Replace the example code in `src/` and `tests/`.
- List any third-party code you copy into your package, and your changes to it, in `src/README.md`. It is a place for credits in the repository; it is not published with the package.
- To publish from GitHub Actions, follow [Publish](#publish).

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

## Run every check

`npm run verify`

Lints, type checks, builds, tests and checks the package exports, like the CI workflow.

## Check the package exports

`npm run check-exports`

Checks with [Are the types wrong?](https://arethetypeswrong.github.io) and [publint](https://publint.dev) that the packed package resolves correctly for CommonJS, ES module and bundler users.

## Publish

The recommended way is to publish from GitHub Actions with the included `.github/workflows/npm-publish.yml` workflow, which runs when a GitHub release is published:

- Publish the first version manually (`npm publish`) so the package exists on [npmjs.com](https://www.npmjs.com).
- To approve every publish before it happens, add yourself as a required reviewer of the `npm` environment in your GitHub repository (_Settings_ > _Environments_). The publish job runs in that environment; GitHub creates it on the first run if it doesn't exist, without any protection.
- On npmjs.com, open the package's _Settings_ and add a [trusted publisher](https://docs.npmjs.com/trusted-publishers) for GitHub Actions with your repository, the `npm-publish.yml` workflow file name and the `npm` environment.
- Update the `version` in `package.json`, then publish a GitHub release tagged with the same version (`1.2.3` or `v1.2.3`). The workflow checks that the tag matches the version, then lints, type checks, builds, tests and publishes the package with [provenance](https://docs.npmjs.com/generating-provenance-statements). No npm token secret is needed.

To publish manually, log in with `npm login` and run `npm publish`. It lints, type checks, builds and tests the package first (the `prepublishOnly` script). Run `npm run check-exports` yourself too: it can't run inside `npm publish`, because a dry run (`npm publish --dry-run`) would stop it from packing the package.

# Maintenance notes

- npm runs the install scripts of dependencies only when `allowScripts` in `package.json` allows them. The scripts of `@swc/core` and `@parcel/watcher` are denied because nothing needs them: swc gets its binary from a platform package, and Jest works without the native file watcher. Review any new package that npm warns about with `npm install-scripts ls`.
- `overrides` in `package.json` force the newest `glob` and `minimatch` versions, because Jest's coverage tooling still depends on older, vulnerable ones. Remove the overrides once `npm ls glob minimatch` shows Jest using current versions without them.
- tsdown is still in its 0.x versions, where a minor version can contain breaking changes. Read its release notes before moving to a new minor version.
- If a ruleset or branch protection requires the CI checks, it names them by the job names in `.github/workflows/test_build.yml` (`Build, lint and type check` and `Test on Node.js <version>`). Update the required checks whenever you rename a job or change the tested Node.js versions, or pull requests can't be merged.

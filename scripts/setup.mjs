// Sets up a new package created from this template: replaces the template's placeholder values
// in package.json, LICENSE and the CI workflow with your own.
//
// Usage:
//   npm run setup                  Asks for each value, with suggested defaults.
//   npm run setup -- --yes [opts]  Uses the given options and the defaults, asks nothing.
//   npm run setup -- --help        Lists the options.
//
// Uses only Node.js built-in modules, so it runs before `npm install`.

import { execFileSync } from "node:child_process";
import {
    existsSync,
    readdirSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const TEMPLATE_NAME = "npm-ts-template";
const TEMPLATE_DESCRIPTION =
    "A package template for NPM packages written in TypeScript";
const TEMPLATE_KEYWORDS = ["npm", "package", "template"];
const TEMPLATE_REPOSITORY = "VPKSoftOrg/npm-ts-template";
const OLDEST_TOOLS_NODE = 22;
const OLDEST_TOOLS_NODE_VERSION = "22.18"; // The development tools need Node.js 22.18 or later

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const paths = {
    packageJson: join(root, "package.json"),
    license: join(root, "LICENSE"),
    nvmrc: join(root, ".nvmrc"),
    testWorkflow: join(root, ".github", "workflows", "test_build.yml"),
    script: fileURLToPath(import.meta.url),
    scriptTests: join(root, "tests", "setup.test.ts"),
};
// The Node.js version used for development and CI: the newest version a package can require
const recommendedNode = Number(readFileSync(paths.nvmrc, "utf8").trim());

const options = {
    name: {
        type: "string",
        help: "Package name, for example my-package or @my-scope/my-package",
    },
    version: { type: "string", help: "Package version, for example 0.1.0" },
    description: { type: "string", help: "Package description" },
    keywords: { type: "string", help: "Comma-separated keywords" },
    author: { type: "string", help: "Package author" },
    repository: {
        type: "string",
        help: "GitHub repository URL, for example https://github.com/owner/repo",
    },
    node: {
        type: "string",
        help: "Oldest supported Node.js major version, from 22 to the version in .nvmrc",
    },
    "copyright-holder": { type: "string", help: "Copyright holder in LICENSE" },
    "copyright-year": { type: "string", help: "Copyright year in LICENSE" },
    "remove-script": {
        type: "boolean",
        help: "Delete this setup script and its tests when done",
    },
    "skip-install": {
        type: "boolean",
        help: "Don't run npm to update package-lock.json and @types/node",
    },
    yes: {
        type: "boolean",
        short: "y",
        help: "Don't ask: use the given options and the defaults",
    },
    help: { type: "boolean", short: "h", help: "Show this help" },
};

let args;
try {
    ({ values: args } = parseArgs({ options, strict: true }));
} catch (error) {
    console.error(
        `Error: ${error.message}\nRun "npm run setup -- --help" to list the options.`,
    );
    process.exit(1);
}

if (args.help) {
    console.log("Usage: npm run setup [-- options]\n\nOptions:");
    for (const [key, option] of Object.entries(options)) {
        const flag = `--${key}${option.type === "string" ? " <value>" : ""}`;
        console.log(`  ${flag.padEnd(28)} ${option.help}`);
    }
    process.exit(0);
}

/** Runs a command and returns its trimmed output, or undefined when it fails. */
const tryRun = (command, commandArgs) => {
    try {
        return execFileSync(command, commandArgs, {
            cwd: root,
            encoding: "utf8",
            stdio: ["ignore", "pipe", "ignore"],
        }).trim();
    } catch {
        return undefined;
    }
};

/**
 * Returns the path of npm's own CLI script (npm-cli.js), or undefined. Running it with Node.js needs
 * no shell, which Windows would otherwise need to start npm.cmd. npm_execpath is only used when it
 * points to npm: yarn and pnpm set it to their own CLI, which doesn't take npm's arguments.
 */
const findNpmCli = () => {
    const nodeFolder = dirname(process.execPath);
    const candidates = [
        process.env.npm_execpath,
        join(nodeFolder, "node_modules", "npm", "bin", "npm-cli.js"), // Windows installs
        join(
            nodeFolder,
            "..",
            "lib",
            "node_modules",
            "npm",
            "bin",
            "npm-cli.js",
        ), // Linux and macOS installs
    ];
    return candidates.find(
        (candidate) =>
            candidate &&
            basename(candidate) === "npm-cli.js" &&
            existsSync(candidate),
    );
};

/** Returns "owner/repo" from a GitHub URL in any common form, or undefined. */
const parseGitHubRepository = (url) => {
    const match = /github\.com[/:]([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/.exec(
        url ?? "",
    );
    return match ? `${match[1]}/${match[2]}` : undefined;
};

const validators = {
    name: (value) => {
        if (value === TEMPLATE_NAME) {
            return `"${TEMPLATE_NAME}" is the template's own name and is already taken on npm.`;
        }
        const valid =
            value.length > 0 &&
            value.length <= 214 &&
            /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/.test(
                value,
            );
        return valid
            ? undefined
            : "Use lowercase letters, digits, '-', '.', '_' or '~', optionally with an @scope/.";
    },
    version: (value) =>
        /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(value)
            ? undefined
            : "Use a semantic version, for example 0.1.0.",
    repository: (value) =>
        parseGitHubRepository(value)
            ? undefined
            : "Use a GitHub URL, for example https://github.com/owner/repo.",
    node: (value) =>
        /^\d+$/.test(value) &&
        Number(value) >= OLDEST_TOOLS_NODE &&
        Number(value) <= recommendedNode
            ? undefined
            : `Use a Node.js major version from ${OLDEST_TOOLS_NODE} (the oldest one the development tools run on) to ${recommendedNode} (the version in .nvmrc).`,
    "copyright-year": (value) =>
        /^\d{4}(?:-\d{4})?$/.test(value)
            ? undefined
            : "Use a year, for example 2026.",
};

const packageJson = JSON.parse(readFileSync(paths.packageJson, "utf8"));

// Suggested defaults, from package.json and the local git repository
const originRepository = parseGitHubRepository(
    tryRun("git", ["remote", "get-url", "origin"]),
);
const userRepository =
    originRepository === TEMPLATE_REPOSITORY ? undefined : originRepository;
const gitUserName = tryRun("git", ["config", "user.name"]);
const currentAuthor =
    packageJson.author === "Your company or name here"
        ? undefined
        : packageJson.author;
const currentRepository = parseGitHubRepository(packageJson.repository?.url);

const defaults = {
    name:
        packageJson.name !== TEMPLATE_NAME
            ? packageJson.name
            : userRepository?.split("/")[1].toLowerCase(),
    version: packageJson.version,
    description:
        packageJson.description !== TEMPLATE_DESCRIPTION
            ? packageJson.description
            : undefined,
    keywords:
        JSON.stringify(packageJson.keywords) !==
        JSON.stringify(TEMPLATE_KEYWORDS)
            ? (packageJson.keywords ?? []).join(", ")
            : undefined,
    author: currentAuthor ?? gitUserName,
    repository: userRepository
        ? `https://github.com/${userRepository}`
        : currentRepository && currentRepository !== "user/repository"
          ? `https://github.com/${currentRepository}`
          : undefined,
    node:
        /(\d+)/.exec(packageJson.engines?.node ?? "")?.[1] ??
        String(OLDEST_TOOLS_NODE),
    "copyright-year": String(new Date().getFullYear()),
};

const prompts = [
    ["name", "Package name"],
    ["version", "Version"],
    ["description", "Description"],
    ["keywords", "Keywords (comma-separated)"],
    ["author", "Author"],
    ["repository", "GitHub repository URL"],
    ["node", "Oldest supported Node.js major version"],
    ["copyright-holder", "Copyright holder in LICENSE"],
    ["copyright-year", "Copyright year in LICENSE"],
];

const optionalKeys = new Set(["description", "keywords"]);
const interactive = !args.yes;
const answers = {};

// Reads the answers line by line. A terminal gets a normal prompt; piped input (for example
// answers from a file) is queued, because lines can arrive before their question is asked.
const readline = interactive
    ? createInterface({
          input: stdin,
          output: stdin.isTTY ? stdout : undefined,
          terminal: stdin.isTTY,
      })
    : undefined;
const queuedLines = [];
const waitingQuestions = [];
let inputEnded = false;
readline?.on("line", (line) => {
    const resolve = waitingQuestions.shift();
    if (resolve) {
        resolve(line);
    } else {
        queuedLines.push(line);
    }
});
readline?.on("close", () => {
    inputEnded = true;
    for (const resolve of waitingQuestions.splice(0)) {
        resolve(undefined);
    }
});

const fail = (message) => {
    console.error(`Error: ${message}`);
    readline?.close();
    process.exit(1);
};

/** Asks a question and returns the trimmed answer. */
const ask = async (question) => {
    stdout.write(question);
    const line =
        queuedLines.length > 0
            ? queuedLines.shift()
            : inputEnded
              ? undefined
              : await new Promise((resolve) => waitingQuestions.push(resolve));
    if (line === undefined) {
        stdout.write("\n");
        fail(
            "The input ended before every question was answered. Nothing was changed.",
        );
    }
    if (!stdin.isTTY) {
        stdout.write(`${line}\n`); // Echo piped answers so the output reads like a session
    }
    return line.trim();
};

for (const [key, label] of prompts) {
    // The copyright holder defaults to the author given above
    const fallback =
        key === "copyright-holder"
            ? (defaults[key] ?? answers.author)
            : defaults[key];
    let value = args[key]?.trim();

    while (value === undefined) {
        if (!interactive) {
            value = fallback ?? (optionalKeys.has(key) ? "" : undefined);
            break;
        }
        const answer = await ask(
            `${label}${fallback ? ` (${fallback})` : ""}: `,
        );
        value = answer || fallback || (optionalKeys.has(key) ? "" : undefined);
        const error =
            value === undefined
                ? "A value is required."
                : validators[key]?.(value);
        if (error) {
            console.log(`  ${error}`);
            value = undefined;
        }
    }

    if (value === undefined) {
        fail(`--${key} is required.`);
    }
    const error = validators[key]?.(value);
    if (error) {
        fail(`--${key}: ${error}`);
    }
    answers[key] = value;
}

const repository = parseGitHubRepository(answers.repository);
const minNode = Number(answers.node);
// Test on the oldest supported version and on every even (LTS) major version after it
const testedNodeVersions = [minNode];
for (let major = minNode + 1; major <= recommendedNode; major++) {
    if (major % 2 === 0) {
        testedNodeVersions.push(major);
    }
}
const keywords = answers.keywords
    .split(",")
    .map((keyword) => keyword.trim())
    .filter(Boolean);

console.log(`
Changes:
  package.json  name: ${answers.name}
                version: ${answers.version}
                description: ${answers.description}
                keywords: ${keywords.join(", ") || "(none)"}
                author: ${answers.author}
                repository, bugs and homepage: https://github.com/${repository}
                engines.node: >=${minNode}
  LICENSE       Copyright (c) ${answers["copyright-year"]} ${answers["copyright-holder"]}
  CI workflow   tests on Node.js ${testedNodeVersions.join(", ")}`);

let removeScript = args["remove-script"] ?? false;
if (interactive) {
    const confirm = (await ask("\nApply these changes? (Y/n) ")).toLowerCase();
    if (confirm !== "" && confirm !== "y" && confirm !== "yes") {
        readline.close();
        console.log("Nothing was changed.");
        process.exit(0);
    }
    if (args["remove-script"] === undefined) {
        const answer = (
            await ask(
                "Delete this setup script and its tests when done? (y/N) ",
            )
        ).toLowerCase();
        removeScript = answer === "y" || answer === "yes";
    }
}
readline?.close();

// package.json
packageJson.name = answers.name;
packageJson.version = answers.version;
packageJson.description = answers.description;
packageJson.keywords = keywords;
packageJson.author = answers.author;
packageJson.repository = {
    type: "git",
    url: `git+https://github.com/${repository}.git`,
};
packageJson.bugs = { url: `https://github.com/${repository}/issues` };
packageJson.homepage = `https://github.com/${repository}#readme`;
packageJson.engines = { ...packageJson.engines, node: `>=${minNode}` };
// Development needs the newer of the tools' minimum and the package's own minimum. Set it every
// time, so running the script again with an older version lowers it too.
if (packageJson.devEngines?.runtime) {
    packageJson.devEngines.runtime.version =
        minNode === OLDEST_TOOLS_NODE
            ? `>=${OLDEST_TOOLS_NODE_VERSION}`
            : `>=${minNode}`;
}

// LICENSE
const license = readFileSync(paths.license, "utf8");
const newLicense = license.replace(
    /^Copyright \(c\) .*$/m,
    `Copyright (c) ${answers["copyright-year"]} ${answers["copyright-holder"]}`,
);

// CI workflow test matrix
const workflow = readFileSync(paths.testWorkflow, "utf8");
const matrixPattern = /^(\s*node-version: )\[[^\]]*\]/m;
if (!matrixPattern.test(workflow)) {
    fail(`Could not find the Node.js version matrix in ${paths.testWorkflow}.`);
}
const newWorkflow = workflow.replace(
    matrixPattern,
    `$1[${testedNodeVersions.join(", ")}]`,
);

// Validate everything first, then write the files
writeFileSync(paths.license, newLicense);
writeFileSync(paths.testWorkflow, newWorkflow);

if (removeScript && packageJson.scripts?.setup) {
    delete packageJson.scripts.setup;
}
writeFileSync(paths.packageJson, `${JSON.stringify(packageJson, null, 4)}\n`);
console.log("\nUpdated package.json, LICENSE and the CI workflow.");

// package-lock.json and @types/node (its major version follows the oldest supported Node.js version)
if (!args["skip-install"]) {
    const typesNodeRange = packageJson.devDependencies?.["@types/node"] ?? "";
    const npmArgs =
        /\d+/.exec(typesNodeRange)?.[0] === String(minNode)
            ? ["install", "--package-lock-only", "--no-fund", "--no-audit"]
            : [
                  "install",
                  "--save-dev",
                  `@types/node@^${minNode}`,
                  "--no-fund",
                  "--no-audit",
              ];
    console.log(`Running npm ${npmArgs.join(" ")}`);
    try {
        const npmCli = findNpmCli();
        if (npmCli) {
            execFileSync(process.execPath, [npmCli, ...npmArgs], {
                cwd: root,
                stdio: "inherit",
            });
        } else if (process.platform !== "win32") {
            execFileSync("npm", npmArgs, { cwd: root, stdio: "inherit" });
        } else {
            throw new Error("npm's CLI script was not found");
        }
    } catch {
        console.error(
            `npm failed: run "npm ${npmArgs.join(" ")}" yourself to update package-lock.json.`,
        );
        process.exitCode = 1;
    }
}

if (removeScript && existsSync(paths.script)) {
    rmSync(paths.script);
    const scriptsFolder = dirname(paths.script);
    if (readdirSync(scriptsFolder).length === 0) {
        rmSync(scriptsFolder, { recursive: true });
    }
    rmSync(paths.scriptTests, { force: true });
    console.log("Deleted the setup script and its tests.");
}

console.log(`
Still to do by hand:
  - Write your own README.md, and list any third-party code you use in src/README.md.
  - Replace the example code in src/ and tests/.
  - To publish from GitHub Actions, follow "Publish" in the template's README.`);

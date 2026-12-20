// Tests for scripts/setup.mjs, which deletes this file too when it deletes itself. Each test runs
// the script with --yes --skip-install on a temporary copy of the files it edits, so the repository
// itself is never changed and npm is never run. The copy is reset to the template's placeholder
// values first, so the tests pass both in the template and in a project that was already set up.

import { execFileSync, spawnSync } from "node:child_process";
import {
    cpSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const repositoryRoot = join(__dirname, "..");
const copiedFiles = [
    "package.json",
    "LICENSE",
    join(".github", "workflows", "test_build.yml"),
    join("scripts", "setup.mjs"),
];

let folder: string;

/** Runs the setup script in the temporary folder and returns its exit code and output. */
const runSetup = (args: string[]) => {
    const result = spawnSync(
        process.execPath,
        [
            join(folder, "scripts", "setup.mjs"),
            "--yes",
            "--skip-install",
            ...args,
        ],
        {
            cwd: folder,
            encoding: "utf8",
        },
    );
    return {
        status: result.status,
        output: `${result.stdout}${result.stderr}`,
    };
};

const readText = (file: string) => readFileSync(join(folder, file), "utf8");
const readPackageJson = () => JSON.parse(readText("package.json"));
const testedNodeVersions = () =>
    /node-version: (\[[^\]]*\])/.exec(
        readText(join(".github", "workflows", "test_build.yml")),
    )?.[1];

const requiredArgs = [
    "--name",
    "my-package",
    "--author",
    "Test Author",
    "--repository",
    "https://github.com/owner/my-package",
];

describe("setup script", () => {
    beforeEach(() => {
        folder = mkdtempSync(join(tmpdir(), "setup-test-"));
        for (const file of copiedFiles) {
            mkdirSync(join(folder, file, ".."), { recursive: true });
            cpSync(join(repositoryRoot, file), join(folder, file));
        }
        // A fixed .nvmrc keeps the expected Node.js versions stable when the template moves on
        writeFileSync(join(folder, ".nvmrc"), "26\n");

        // The template's placeholder values, as the setup script finds them in a new repository
        const packageJson = readPackageJson();
        Object.assign(packageJson, {
            name: "npm-ts-template",
            version: "0.0.1",
            description:
                "A package template for NPM packages written in TypeScript",
            keywords: ["npm", "package", "template"],
            author: "Your company or name here",
            repository: {
                type: "git",
                url: "git+https://github.com/user/repository.git",
            },
            bugs: { url: "https://github.com/user/repository/issues" },
            homepage: "https://github.com/user/repository#readme",
            engines: { ...packageJson.engines, node: ">=22" },
        });
        packageJson.devEngines.runtime.version = ">=22.18";
        writeFileSync(
            join(folder, "package.json"),
            `${JSON.stringify(packageJson, null, 4)}\n`,
        );
        const workflow = join(folder, ".github", "workflows", "test_build.yml");
        writeFileSync(
            workflow,
            readFileSync(workflow, "utf8").replace(
                /node-version: \[[^\]]*\]/,
                "node-version: [22, 24, 26]",
            ),
        );
    });

    afterEach(() => {
        rmSync(folder, { recursive: true, force: true });
    });

    test("sets the package.json values, LICENSE and the CI test matrix", () => {
        const { status, output } = runSetup([
            ...requiredArgs,
            "--version",
            "1.2.3",
            "--description",
            "My package",
            "--keywords",
            "one, two",
            "--node",
            "24",
            "--copyright-holder",
            "Test Company",
            "--copyright-year",
            "2030",
        ]);
        expect(output).toContain("Updated package.json");
        expect(status).toBe(0);

        const packageJson = readPackageJson();
        expect(packageJson).toMatchObject({
            name: "my-package",
            version: "1.2.3",
            description: "My package",
            keywords: ["one", "two"],
            author: "Test Author",
            repository: {
                type: "git",
                url: "git+https://github.com/owner/my-package.git",
            },
            bugs: { url: "https://github.com/owner/my-package/issues" },
            homepage: "https://github.com/owner/my-package#readme",
            engines: { node: ">=24" },
            devEngines: { runtime: { version: ">=24" } },
        });
        expect(packageJson.scripts.setup).toBeDefined();
        expect(readText("LICENSE")).toContain(
            "Copyright (c) 2030 Test Company\n",
        );
        expect(testedNodeVersions()).toBe("[24, 26]");
    });

    test("tests every even Node.js version from the oldest supported one", () => {
        expect(runSetup([...requiredArgs, "--node", "22"]).status).toBe(0);
        expect(testedNodeVersions()).toBe("[22, 24, 26]");
        expect(readPackageJson().devEngines.runtime.version).toBe(">=22.18");
    });

    test("lowers the Node.js versions again when run a second time", () => {
        expect(runSetup([...requiredArgs, "--node", "24"]).status).toBe(0);
        expect(runSetup(["--node", "22"]).status).toBe(0);

        const packageJson = readPackageJson();
        expect(packageJson.name).toBe("my-package"); // Kept from the first run
        expect(packageJson.engines.node).toBe(">=22");
        expect(packageJson.devEngines.runtime.version).toBe(">=22.18");
        expect(testedNodeVersions()).toBe("[22, 24, 26]");
    });

    test("takes the package name and repository from the git remote", () => {
        execFileSync("git", ["init", "--quiet"], { cwd: folder });
        execFileSync(
            "git",
            [
                "remote",
                "add",
                "origin",
                "git@github.com:Some-Owner/My_Library.git",
            ],
            { cwd: folder },
        );

        expect(runSetup(["--author", "Test Author"]).status).toBe(0);
        expect(readPackageJson()).toMatchObject({
            name: "my_library",
            repository: {
                url: "git+https://github.com/Some-Owner/My_Library.git",
            },
        });
    });

    test.each([
        [["--name", "npm-ts-template"], "already taken on npm"],
        [["--name", "Not Valid"], "Use lowercase letters"],
        [["--version", "1.0"], "Use a semantic version"],
        [["--repository", "https://gitlab.com/owner/repo"], "Use a GitHub URL"],
        [["--node", "20"], "Use a Node.js major version from 22"],
        [["--node", "99"], "Use a Node.js major version from 22"],
        [["--copyright-year", "next year"], "Use a year"],
        [["--unknown-option"], "Unknown option"],
    ])("rejects %j and changes nothing", (args, message) => {
        const before = copiedFiles.map(readText);
        // Later options win, so each case overrides one of the valid required values
        const { status, output } = runSetup([...requiredArgs, ...args]);
        expect(output).toContain(message);
        expect(status).toBe(1);
        expect(copiedFiles.map(readText)).toEqual(before);
    });

    test("deletes itself with --remove-script", () => {
        expect(runSetup([...requiredArgs, "--remove-script"]).status).toBe(0);
        expect(readPackageJson().scripts.setup).toBeUndefined();
        expect(existsSync(join(folder, "scripts"))).toBe(false);
    });
});

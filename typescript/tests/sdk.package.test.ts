import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import test from "node:test";

const execFileAsync = promisify(execFile);
const PACKAGE_ROOT = new URL("../", import.meta.url);

test("npm pack publishes the Core registry dependency and no local file dependency", async () => {
    const temporaryDirectory = await mkdtemp(join(tmpdir(), "compose-sdk-pack-"));
    try {
        await execFileAsync(
            "npm",
            ["pack", "--json", "--ignore-scripts", "--pack-destination", temporaryDirectory],
            { cwd: PACKAGE_ROOT },
        );
        const packed = (await readdir(temporaryDirectory)).filter((entry) => entry.endsWith(".tgz"));
        assert.equal(packed.length, 1, "npm pack must produce exactly one tarball");
        const tarball = join(temporaryDirectory, packed[0]!);
        const { stdout: manifestText } = await execFileAsync(
            "tar",
            ["-xOf", tarball, "package/package.json"],
        );
        const manifest = JSON.parse(manifestText) as {
            dependencies?: Record<string, string>;
        };

        assert.equal(manifest.dependencies?.["@compose-market/core"], "^0.2.17");
        assert.equal(
            Object.values(manifest.dependencies ?? {}).some((value) => value.startsWith("file:")),
            false,
        );

        const sourceManifest = JSON.parse(await readFile(new URL("package.json", PACKAGE_ROOT), "utf8")) as {
            dependencies?: Record<string, string>;
        };
        assert.deepEqual(manifest.dependencies, sourceManifest.dependencies);
    } finally {
        await rm(temporaryDirectory, { recursive: true, force: true });
    }
});

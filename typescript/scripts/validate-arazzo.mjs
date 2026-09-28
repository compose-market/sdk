#!/usr/bin/env node
/**
 * CI guard: every `operationId` referenced by an Arazzo workflow must resolve to
 * an `operationId` actually defined in the referenced source OpenAPI document.
 *
 * Per the Arazzo Specification (Step Object, operationId field), a step's
 * `operationId` is "the name of an existing, resolvable operation, as defined
 * with a unique operationId" in one of the sourceDescriptions. The runtime
 * expression `$sourceDescriptions.<name>.<operationId>` therefore uses the
 * LITERAL OpenAPI `operationId` field value — NOT the tag-namespaced name that
 * Speakeasy gives the generated SDK function. (e.g. the manowar spec defines
 * `operationId: stream_create` under tag `agents`; the generated TS function is
 * `agents.streamCreate`, but the Arazzo reference must be `stream_create`.)
 *
 * `speakeasy lint arazzo` validates Arazzo *structure* only — it does NOT
 * cross-check that `$sourceDescriptions.<name>.<operationId>` points at a real
 * operation. Stale references (e.g. an operation renamed in the spec) therefore
 * pass lint and silently break generated tests/usage. This script closes that
 * gap by resolving every reference against the source spec's operationIds.
 *
 * Dependency-free on purpose (node builtins only), matching sync-version.mjs.
 * Exit code 0 = all references resolve; 1 = at least one dangling reference.
 */

import { readdirSync, readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const typescriptDir = join(scriptDir, "..");
const sharedDir = join(typescriptDir, "..", "shared");
const speakeasyDir = join(sharedDir, ".speakeasy");

/** Collect `operationId: <id>` definitions from an OpenAPI YAML document. */
function definedOperationIds(specText) {
    const ids = new Set();
    const re = /^\s*operationId:\s*["']?([A-Za-z0-9_.-]+)["']?\s*$/;
    for (const line of specText.split(/\r?\n/)) {
        const m = line.match(re);
        if (m) ids.add(m[1]);
    }
    return ids;
}

/** Parse the arazzo `sourceDescriptions` block into a name -> spec url map. */
function parseSourceDescriptions(arazzoText) {
    const sources = new Map();
    const lines = arazzoText.split(/\r?\n/);
    let inBlock = false;
    let current = null;
    for (const line of lines) {
        if (/^sourceDescriptions:\s*$/.test(line)) {
            inBlock = true;
            continue;
        }
        if (!inBlock) continue;
        if (/^\S/.test(line)) {
            inBlock = false;
            current = null;
            continue;
        }
        const nameMatch = line.match(/^\s*-\s*name:\s*(\S+)/);
        if (nameMatch) {
            current = nameMatch[1];
            continue;
        }
        const urlMatch = line.match(/^\s*url:\s*(\S+)/);
        if (urlMatch && current) {
            sources.set(current, urlMatch[1]);
            current = null;
        }
    }
    return sources;
}

/** Collect `$sourceDescriptions.<name>.<op>` references from an arazzo document. */
function parseReferences(arazzoText) {
    const refs = [];
    const re = /\$sourceDescriptions\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_.-]+)/g;
    const lines = arazzoText.split(/\r?\n/);
    lines.forEach((line, idx) => {
        let m;
        re.lastIndex = 0;
        while ((m = re.exec(line)) !== null) {
            refs.push({ source: m[1], op: m[2], line: idx + 1 });
        }
    });
    return refs;
}

const arazzoFiles = readdirSync(speakeasyDir).filter((f) => f.endsWith(".arazzo.yaml"));
if (arazzoFiles.length === 0) {
    console.error(`[arazzo] no *.arazzo.yaml files found in ${speakeasyDir}`);
    process.exit(1);
}

const specCache = new Map();
function loadSpec(specPath) {
    if (specCache.has(specPath)) return specCache.get(specPath);
    let ids = null;
    if (existsSync(specPath)) {
        ids = definedOperationIds(readFileSync(specPath, "utf-8"));
    }
    specCache.set(specPath, ids);
    return ids;
}

let failures = 0;
let checked = 0;
for (const file of arazzoFiles.sort()) {
    const arazzoPath = join(speakeasyDir, file);
    const text = readFileSync(arazzoPath, "utf-8");
    const sources = parseSourceDescriptions(text);
    const refs = parseReferences(text);

    for (const ref of refs) {
        checked++;
        const specRel = sources.get(ref.source);
        if (!specRel) {
            console.error(`[arazzo] ${file}:${ref.line} unknown sourceDescription '${ref.source}' (in $sourceDescriptions.${ref.source}.${ref.op})`);
            failures++;
            continue;
        }
        const specPath = resolve(speakeasyDir, specRel);
        const ids = loadSpec(specPath);
        if (ids === null) {
            console.error(`[arazzo] ${file}:${ref.line} source spec not found: ${specRel}`);
            failures++;
            continue;
        }
        if (!ids.has(ref.op)) {
            console.error(`[arazzo] ${file}:${ref.line} operationId '${ref.op}' not defined in ${specRel} (source '${ref.source}')`);
            failures++;
        }
    }
}

if (failures > 0) {
    console.error(`[arazzo] FAIL: ${failures} of ${checked} operationId reference(s) do not resolve.`);
    process.exit(1);
}
console.log(`[arazzo] OK: ${checked} operationId reference(s) across ${arazzoFiles.length} file(s) all resolve.`);

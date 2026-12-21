import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, sep } from "node:path";
import { after, describe, test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BUDGET_SOURCE = "vendor/oh-my-claudecode/agents/explore.md";
const NEAR = 0.8;

// A tool writes each of these, so a hand edit cannot keep them small.
const EXCLUDED = [
  ["vendor/", "node tools/sync.mjs writes it from the pinned upstream commits"],
  ["plugin/", "node tools/build.mjs writes it"],
  ["CHANGELOG.md", "node tools/release.mjs adds a section per release, so an agent reads it by section with offset and limit"],
];

const covers = (entry, path) => (entry.endsWith("/") ? path.startsWith(entry) : path === entry);

function readBudget() {
  const match = readFileSync(join(ROOT, BUDGET_SOURCE), "utf8").match(/`context\.readBudget\.maxBytes`, default (\d+); `context\.readBudget\.maxLines`, default (\d+)/);
  assert(match, `${BUDGET_SOURCE} no longer states OMC's default read budget in the form "\`context.readBudget.maxBytes\`, default N; \`context.readBudget.maxLines\`, default N". Find OMC's new defaults, then update the pattern in tests/read-budget.test.mjs and the numbers in CLAUDE.md and CONTRIBUTING.md.`);
  return { bytes: Number(match[1]), lines: Number(match[2]) };
}

// Untracked files that git would add count too, because tools/watch.mjs runs this test in a copy whose index holds only plugin/.
function repoFiles() {
  const run = spawnSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: ROOT, encoding: "utf8" });
  assert.equal(run.status, 0, `git ls-files failed, so the test cannot list the files to check. ${run.error?.message ?? run.stderr}`);
  const files = run.stdout.split("\0").filter(Boolean);
  assert(files.includes("CLAUDE.md"), "git ls-files lists no CLAUDE.md, so it did not list this repo. Run the test from a git checkout of omc-pstack-fy.");
  return files.filter((path) => existsSync(join(ROOT, path)));
}

// OMC's read-budget gate follows a symlink, and it skips a path that is not a regular file or that it cannot read. This does the same.
// It also skips a link that leaves the repo, so the test reads nothing outside the repo.
function read(dir, path) {
  const real = realpathSync(join(dir, path));
  if (!real.startsWith(realpathSync(dir) + sep) || !statSync(real).isFile()) return undefined;
  try {
    return readFileSync(real);
  } catch (error) {
    if (error.code === "EACCES" || error.code === "EPERM") return undefined;
    throw error;
  }
}

// Counts bytes and lines as OMC's gate does, so a final newline starts no new line. A NUL byte in the first 8 KB marks a binary, which is skipped.
// The gate also skips a binary by its extension. Skipping by NUL alone can fail a file that the gate allows, but never passes one that the gate denies.
function measure(content) {
  if (content.subarray(0, 8192).includes(0)) return undefined;
  if (content.length === 0) return { bytes: 0, lines: 0 };
  const newlines = content.filter((byte) => byte === 10).length;
  return { bytes: content.length, lines: content.at(-1) === 10 ? newlines : newlines + 1 };
}

const count = (n, unit) => `${n} ${unit}${n === 1 ? "" : "s"}`;

function judge(dir, path, budget) {
  const content = read(dir, path);
  const size = content && measure(content);
  if (!size) return {};
  const is = `${path} is ${count(size.bytes, "byte")} and ${count(size.lines, "line")}`;
  const limit = `OMC's read budget of ${budget.bytes} bytes or ${budget.lines} lines`;
  if (size.bytes > budget.bytes || size.lines > budget.lines) return { failure: `${is}, over ${limit}. Split it by topic so each part fits one Read.` };
  if (size.bytes > NEAR * budget.bytes || size.lines > NEAR * budget.lines) return { note: `NOTE ${is}, over ${NEAR * 100} percent of ${limit}. Split it by topic before it outgrows one Read.` };
  return {};
}

describe("read budget", () => {
  test("every hand-written file fits one Read", (t) => {
    const files = repoFiles();
    const stale = EXCLUDED.filter(([entry]) => !files.some((path) => covers(entry, path))).map(([entry, why]) => `${entry} (${why})`);
    assert.deepEqual(stale, [], "These excluded paths match no file in the repo. If one is missing from this checkout, restore it with `git restore <path>`. If the repo no longer has one, remove it from EXCLUDED in tests/read-budget.test.mjs.");
    const budget = readBudget();
    const failures = [];
    for (const path of files.filter((path) => !EXCLUDED.some(([entry]) => covers(entry, path)))) {
      const { failure, note } = judge(ROOT, path, budget);
      if (failure) failures.push(failure);
      if (note) t.diagnostic(note);
    }
    assert.deepEqual(failures, []);
  });

  describe("a file's verdict against a budget of 100 bytes or 10 lines", () => {
    const budget = { bytes: 100, lines: 10 };
    const dir = mkdtempSync(join(tmpdir(), "read-budget-"));
    after(() => rmSync(dir, { recursive: true, force: true }));
    const verdict = (path, content) => {
      writeFileSync(join(dir, path), content);
      return judge(dir, path, budget);
    };

    test("passes a file exactly at the byte budget and fails one a byte over", () => {
      assert.equal(verdict("at.md", "x".repeat(100)).failure, undefined);
      assert.equal(verdict("over.md", "x".repeat(101)).failure, "over.md is 101 bytes and 1 line, over OMC's read budget of 100 bytes or 10 lines. Split it by topic so each part fits one Read.");
    });

    test("passes a file exactly at the line budget and fails one a line over, where a final newline starts no new line", () => {
      assert.equal(verdict("at.md", "x\n".repeat(10)).failure, undefined);
      assert.equal(verdict("over.md", `${"x\n".repeat(10)}x`).failure, "over.md is 21 bytes and 11 lines, over OMC's read budget of 100 bytes or 10 lines. Split it by topic so each part fits one Read.");
    });

    test("notes a file over 80 percent of the budget without failing it", () => {
      assert.deepEqual(verdict("near.md", "x".repeat(81)), { note: "NOTE near.md is 81 bytes and 1 line, over 80 percent of OMC's read budget of 100 bytes or 10 lines. Split it by topic before it outgrows one Read." });
      assert.deepEqual(verdict("far.md", "x".repeat(80)), {});
    });

    test("skips a file with a NUL byte in its first 8 KB", () => {
      assert.deepEqual(verdict("binary", Buffer.alloc(101)), {});
    });

    test("skips a directory, a link to a directory, and a file it cannot read, as OMC's gate does", () => {
      mkdirSync(join(dir, "nested"));
      symlinkSync("nested", join(dir, "dir-link"));
      writeFileSync(join(dir, "locked.md"), "x");
      chmodSync(join(dir, "locked.md"), 0);
      for (const path of ["nested/", "dir-link", "locked.md"]) assert.deepEqual(judge(dir, path, budget), {}, path);
    });

    test("measures a link to a file as its target, as OMC's gate does, and skips a link that leaves the repo", () => {
      writeFileSync(join(dir, "target.md"), "x".repeat(101));
      symlinkSync("target.md", join(dir, "link.md"));
      symlinkSync(fileURLToPath(import.meta.url), join(dir, "outside.md"));
      assert.equal(judge(dir, "link.md", budget).failure, "link.md is 101 bytes and 1 line, over OMC's read budget of 100 bytes or 10 lines. Split it by topic so each part fits one Read.");
      assert.deepEqual(judge(dir, "outside.md", budget), {});
    });
  });
});

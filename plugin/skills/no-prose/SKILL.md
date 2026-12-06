---
name: no-prose
description: "Audit unstructured agent-facing prose, replace enforceable rules with code, types, lints, and tests, and prune remaining text by blinded ablation. Use for /omc-pstack-fy:no-prose."
disable-model-invocation: true
---

# No prose

Most omc-pstack-fy skills set `disable-model-invocation: true`, so the Skill tool refuses them. A refusal never means skip the step. To run a skill this one names, as `/omc-pstack-fy:<name>` or as the **<name>** skill, Read `../<name>/SKILL.md` from this skill's base directory and follow it. The Skill tool may run another plugin's skill of that name, such as `oh-my-claudecode:<name>`, which is a different skill. Write `/omc-pstack-fy:<name>` only when the user should type it.

Audit unstructured agent-facing text in scope, replace enforceable rules with executable code, types, lints, or tests, and keep only prose that proves its value under blinded ablation.

Scope defaults to the repository root, or to the directories and files the caller names.

## 1. Inventory and classify

List every unstructured agent-facing file in scope, including `AGENTS.md`, `CLAUDE.md`, `.claude/rules/**`, `.claude/skills/**`, and architecture or spec docs. For multi-file audits, record each file's byte size and total bytes before and after edits. Classify each individual claim, not just whole files, into restates code or types, mechanically enforceable, or irreducible judgment call.

## 2. Enforce first and delete dead prose

Apply the [**principle-encode-lessons-in-structure**](../principle-encode-lessons-in-structure/SKILL.md) skill before ablating any prose.

1. Delete claims that restate code, types, package scripts, or rules an existing linter or compiler check already enforces.
2. Convert remaining mechanically enforceable claims in scope into types, typed APIs, lints whose error messages name the replacement, or tests. Verify each new check fails on a real violation, then delete the replaced prose completely. Never leave duplicate prose beside the check.
3. Never delete an operational, runtime, or security rule based on a speculative sketch for code you did not inspect or edit. Keep operational, risk, and policy guardrails until real enforcing code exists and passes verification.
4. Shrink always-on root files such as `AGENTS.md` and `CLAUDE.md` to concise survivors that checks cannot catch. Keep task-specific judgment calls in on-demand skills or path-scoped rules instead of moving them into always-on root files.

If zero prose survives Step 2, or if you are reviewing a single short file whose only survivors are concise unencodable operational or policy guardrails, stop here and reply concisely without adding an ablation section or byte-count ceremony. When the caller only asked for an audit and pruned files across multiple docs, close with a brief next-step pointer to Step 3 for the surviving prose instead of padding the reply with an unrun plan.

## 3. Run a blinded ablation eval on surviving prose

Follow the [Eval playbook](../poteto-mode/playbooks/eval.md) of the [**poteto-mode**](../poteto-mode/SKILL.md) skill for blinding and grading hygiene whenever surviving prose remains to justify.

1. Pick 1 or 2 representative real tasks from the repository, each with an objective rubric and automated stress or probe tests.
2. Pre-register the prune rule before running any arm. For example, drop the larger text set unless its median beats the smaller set by at least 2 points with no probe regressions.
3. Run 3 fresh isolated replicates per condition on clean commits that differ only in the text under test. Run each replicate as its own Claude Code session, started in its own `git clone` of that condition's commit, for example with `claude -p` from a Bash call whose working folder is the clone. Never pass `--bare`, which skips `CLAUDE.md` and skills. Never run a replicate as an `Agent` subagent, because a subagent takes its instruction files from this conversation, even in its own worktree. Never use a git worktree in place of a clone, because a worktree with no `.claude/skills` folder loads the main checkout's project skills. Put the clones outside `~/.claude/`. Before the first run, confirm that no folder above them holds a `CLAUDE.md`, a `CLAUDE.local.md`, an `AGENTS.md`, or a `.claude` folder other than `~/.claude` itself, because a session loads instruction files from the folders above it. Confirm too that no skill in `~/.claude/skills/` or among the managed skills shares a name with a skill in a condition's commit, because that skill would load in place of the project one. Start each session with `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, so no run reads notes that an earlier run saved. The conditions are these.
   - Condition A has the full current instructions and skills.
   - Condition B has domain-only instructions.
   - Condition C has minimal root instructions only, with zero skills and zero extra docs.
4. Audit every run's raw transcript for actual file opens and leaks. A run's transcript is the `.jsonl` in `~/.claude/projects/<slug>/`, where `<slug>` is its clone's path with every character that is not a letter or digit changed to `-`. Its `Contents of <path>` lines name the instruction files the session loaded, and its skill listing names the skills the model can invoke. Check each run three ways. First, it loaded every instruction file of its condition's commit that loads at launch, and it listed every skill of that commit that the model can invoke. This first check leaves out what never shows at launch. A `CLAUDE.md` in a subfolder and a rule with a `paths` scope load only when the session works with a matching file. An `AGENTS.md` loads only when the clone's root holds no `CLAUDE.md`, `.claude/CLAUDE.md`, or `CLAUDE.local.md`. A skill that sets `disable-model-invocation: true` is never listed. Second, every other instruction file it loaded sits under `~/.claude/`, reaches the session through an import that starts in a file there, or is the machine's managed policy file. Third, every other skill it listed is listed by every run of all three conditions. Those shared files and skills are held constant, so name them in the report. An instruction file loaded from any other place fails the check, even when every run loaded it. A hook can add text to a session too, so read each run's hook context in its transcript and list it in the report. The check also fails when a held-constant file, a held-constant skill's description, or a run's hook context carries text under test that the run's own commit does not hold, or text that an earlier run saved. When a run fails a check, the conditions were not applied. Stop before grading, prune nothing, and report which files and skills each run loaded. Check the first replicate of each condition this way before you start the rest, because a session can skip its folder's files. Distinguish files the agent actually opened from files only loaded at startup, and flag any cross-condition read of git history, sibling branches, or other runs.
5. Grade blinded diffs and built artifacts only. Strip branch names, commit SHAs, and agent notes before grading. Score with automated probe tests plus a separate judge, picked and named in the report as the Eval playbook's "Grade deterministically first" step says, counterbalancing order for pairwise comparisons.

## 4. Report, prune by the rule, and encode failures

1. Report the scorecard across Conditions A, B, and C with medians, replicate spreads, probe pass rates, and byte sizes before and after.
2. List every doc and skill that was never opened, every leak or blinding defect found in transcripts or artifacts, and every case where extra text helped or hurt.
3. Delete every doc, rule, or skill that fails the pre-registered prune rule. Never rationalize keeping prose that missed the bar.
4. Convert every recurring failure mode seen across replicates into a test, type, or lint instead of adding new prose.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// Each rule is a name and the patterns that must all match one line, so a rule stays one bounded line.
const RULES = [
  ["opening: the first line is the answer or the next action", /first line is the answer, or the next action/, /command, path, or snippet that is the answer goes first/, /No preamble/],
  ["length: a simple question gets one to three sentences", /simple question gets one to three sentences/, /Stop when it is answered/],
  ["steps: a numbered list of bounded actions, as few as work", /numbered list/, /One bounded action per step/, /as few steps/],
  ["state: a todo tool holds the plan, the reply restates where it stands", /todo or task tool for multi-step work when one exists/, /not retell its plan in prose/, /restate where the work stands every turn/, /Never ask the user to remember anything/, /Skip the state line for a one-off question/],
  ["time: concrete units, and whose time", /concrete units/, /whose time/],
  ["wins: what now works comes before detail", /what now works/, /before any detail/],
  ["errors: cause and fix, no alarm words", /cause and its fix/, /Never 「糟糕」/],
  ["lists: at most five per group, the rest held and counted", /at most five items per group, ranked/, /Hold any further relevant items/, /how many you hold and how to see them/, /when asked or when they come next/],
  ["lists: completeness wins over the cap", /Open decisions, risks, and unverified claims always appear in full/, /list the user or a playbook asks for item by item shows every item/, /never analysis, search, or tool work/],
  ["evidence: every claim carries its label", /evidence or its label in the same sentence/, /Measured, inferred, or guess/],
  ["tangents: a second issue is one later-task line", /second issue/, /one separate line at the end/, /later task/],
  ["questions: run something first, ask only what it cannot settle", /Settle a question by running something when you can/, /Otherwise, an ambiguous request gets one short question before the work starts/, /Ask about a costly or one-way choice before acting/, /Ask any other question once, at the close/],
  ["offers: do the work instead of asking", /Never ask "want me to" about the task itself/, /Do the work/, /destructive or one-way step still gets its confirmation first/],
  ["debug spiral: test the shared assumption", /"still broken" three turns in a row/, /stop changing code/, /assumption the fixes share/, /test it/, /one diagnostic question only for a fact you cannot observe/],
  ["recap: none beyond the state line", /No closing pleasantries/, /no recap beyond the state line/],
  ["closing: one small next action or one question", /under two minutes/, /one question you need answered/, /Never hand the user a check you could run/],
];

const CONTEXT = [
  ["facts: limited working memory, off screen is forgotten", /limited working memory/, /off screen is forgotten/],
  ["facts: knowing what to do is not doing it", /Knowing what to do is not doing it/],
  ["facts: starting is the hard part", /starting is the hard part/],
  ["facts: vague time does not register", /Vague time does not register/],
  ["facts: a buried win goes unseen", /win buried in detail goes unseen/],
  ["precedence: these rules decide the reply's shape", /decide a reply's opening, order, length, and closing/],
  ["precedence: a named section stays, in this shape", /section that a (skill|playbook's reply) names stays/, /in this shape/],
  ["precedence: a skill's own output format stays as the skill writes it", /format that a skill prescribes for its own output stays as the skill writes it/],
  ["precedence: files follow their own skill's style", /manuscript,? (and|or) any text written to a file,? follows its own skill's style/],
  ["breaks: an explanation gets full length and headers", /explain or walk through/, /full length/, /headers/],
  ["breaks: errors, tests, security, and destructive confirmations stay complete", /Error reports, failing test output, security warnings, and confirmations before a destructive action keep their complete content/],
  ["breaks: the answer outranks a rule", /rule would remove the answer itself, the answer stays/],
];

const LEAD_IN = ["pre-send: each check is a deletion", /^Delete these\.$/];

const PRESEND = [
  ["pre-send: an announcing opener", /opening sentence that only announces/],
  ["pre-send: a recap or anything-else closer", /closing sentence that recaps or asks whether the user needs anything else/],
  ["pre-send: a sidebar", /sidebar/],
  ["pre-send: an empty hedge, real doubt as a label", /hedge that carries no information/, /real doubt goes in its evidence label/],
  ["pre-send: an idiom", /idiom/, /literal words/],
];

const LAST_CHECK = ["pre-send: the first and last lines alone tell what happened and what is next", /read only the first and last lines/, /what just happened/, /what the user does next/];

const HOMES = [
  {
    path: "plugin/output-styles/fy.md",
    from: "# fy reply style",
    to: /^## Every reply$/,
    own: [
      ["precedence: these rules hold under a loaded skill", /also under a loaded skill or playbook/],
      ["precedence: a delegate's report follows its brief", /delegate's report to its lead follows its brief/],
    ],
  },
  {
    path: "plugin/skills/fy-mode/SKILL.md",
    from: "## Shape every reply for action",
    to: /^## /,
    own: [
      ["override: in replies, poteto-mode's goal restatement never comes first", /In replies, this overrides poteto-mode's first-message rule/, /goal it restates goes in the state line or after the first line, never first/],
      ["override: a subagent brief and a PR's Why still open with the goal", /subagent brief and a PR's `## Why` still open with the goal/],
      ["override: a playbook's reply section is short and after the first line", /section that a playbook's reply names stays, short and after the first line/],
      ["override: poteto-mode's principle naming takes one line", /poteto-mode's naming of principles takes one line at most/],
      ["debug spiral: names poteto-mode's premise principle", /"still broken"/, /principle-attack-the-premise/],
      ["questions: a one-way choice goes through Decide with options", /costly or one-way choice/, /Decide with options/],
    ],
  },
];

const OLD_MEANINGS = [
  ["a loaded skill's reply rules win", /skill's rules win/],
  ["ranking never cuts a list", /never cuts/],
  ["the later-task line is the only offer", /only offer/],
];

function linesOf(path, from, to) {
  const lines = readFileSync(join(ROOT, path), "utf8").split("\n");
  const start = lines.indexOf(from);
  assert(start >= 0, `${path} has no line "${from}"`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => to.test(line));
  return end < 0 ? rest : rest.slice(0, end);
}

const says = (line, patterns) => patterns.every((pattern) => new RegExp(pattern.source, "i").test(line));
const missing = (lines, rules) => rules.filter(([, ...patterns]) => !lines.some((line) => says(line, patterns))).map(([name]) => name);
const uncovered = (lines, rules) => lines.filter((line) => !rules.some(([, ...patterns]) => says(line, patterns)));
const covered = (lines, rules) => rules.filter(([, ...patterns]) => lines.some((line) => says(line, patterns))).map(([name]) => name);

const numbered = (lines) => lines.filter((line) => /^\d+\. /.test(line));

function beforeSending(path, lines) {
  const start = lines.indexOf("### Before sending");
  assert(start >= 0, `${path} has no "### Before sending" heading in its reply rules`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^#{1,3} /.test(line));
  return end < 0 ? rest : rest.slice(0, end);
}

for (const home of HOMES) {
  describe(`reply rules in ${home.path}`, () => {
    const lines = () => linesOf(home.path, home.from, home.to);

    test("numbers every shared rule", () => {
      assert.deepEqual(missing(numbered(lines()), RULES), [], `${home.path} lost these numbered rules`);
    });

    test("numbers no rule that the shared list lacks", () => {
      assert.deepEqual(uncovered(numbered(lines()), RULES), [], `${home.path} has a numbered rule the other home may lack. Add it to both homes and to RULES in this test`);
    });

    test("states the facts, the precedence, and the breaks", () => {
      assert.deepEqual(missing(lines(), CONTEXT), [], `${home.path} lost these lines`);
    });

    test("keeps every pre-send check and the first-and-last-line test", () => {
      const section = beforeSending(home.path, lines());
      assert.deepEqual(missing(section, [LEAD_IN]), [], `${home.path} lost the lead-in that makes each check a deletion`);
      const items = section.filter((line) => line.startsWith("- "));
      assert.deepEqual(missing(items, PRESEND), [], `${home.path} lost these pre-send checks`);
      assert.deepEqual(uncovered(items, PRESEND), [], `${home.path} has a pre-send check the other home may lack. Add it to both homes and to PRESEND in this test`);
      assert.deepEqual(missing(section, [LAST_CHECK]), [], `${home.path} lost the last pre-send step`);
    });

    test("keeps the lines only this home needs", () => {
      assert.deepEqual(missing(lines(), home.own), [], `${home.path} lost these lines`);
    });

    test("drops the meanings these rules replaced", () => {
      const text = lines().join("\n");
      assert.deepEqual(OLD_MEANINGS.filter(([, pattern]) => pattern.test(text)).map(([name]) => name), [], `${home.path} still says`);
    });
  });
}

test("both homes carry the same numbered rules and pre-send checks", () => {
  const [style, skill] = HOMES.map((home) => {
    const lines = linesOf(home.path, home.from, home.to);
    const items = beforeSending(home.path, lines).filter((line) => line.startsWith("- "));
    return { rules: covered(numbered(lines), RULES), checks: covered(items, PRESEND), count: numbered(lines).length };
  });
  assert.deepEqual(skill, style);
});

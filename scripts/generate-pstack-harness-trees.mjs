#!/usr/bin/env node

import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PSTACK = join(ROOT, "pstack");
const SKILLS = join(PSTACK, "skills");
// Outside pstack/ so Cursor, which copies the whole plugin folder, does not install this tree too.
const OUT = join(ROOT, "harness", "pstack");
const TREE = "claude-code";
const NOTES = "docs/harness/claude-code";
const GUIDE = "docs/guide";
const MANIFESTS = ["plugin.json", ".claude-plugin/plugin.json"];
const FORK = "sanctuary";
const COMMAND = "node scripts/generate-pstack-harness-trees.mjs";
const GITHUB = "https://github.com/cursor/plugins";
const LINK = /\]\(([^)\s]+)\)/g;
const README = `# pstack harness tree

This folder is generated from \`pstack/skills\`, \`pstack/agents\`, \`pstack/${GUIDE}\`, \`pstack/${NOTES}\`, \`pstack/README.md\`, \`pstack/LICENSE\`, and \`pstack/plugin.json\`. Do not edit it by hand.

Each manifest in \`${TREE}/\` carries pstack's version followed by \`-${FORK}-\` and a 12-digit hash of the tree's file contents. A change to a file's content changes the hash, barring a collision too unlikely to plan for, so \`claude plugin update\` picks it up. A change to a file's executable bit alone keeps the version.

Cursor uses \`pstack/\` directly, and Claude Code installs \`${TREE}/\`. In the tree, Cursor's names are replaced with Claude Code's, and the notes in \`pstack/${NOTES}\` are pasted into the skills that need them. The tree leaves out the rest of \`pstack/\`, such as \`pstack/automations\` and \`pstack/assets\`. A relative link to a pstack file that the tree leaves out points at that file on GitHub \`main\` instead.

After editing those sources, run \`${COMMAND}\` from the repository root and commit the result.
`;

const RENAMES = [
  [/`Task`/g, "`Agent`"],
  [/\bTask subagent/g, "subagent"],
  [/\bTask (tool|call|spawn)/g, "`Agent` $1"],
  [/\bAskQuestion\b/g, "AskUserQuestion"],
  [/subagent_type: generalPurpose\b/g, 'subagent_type: "general-purpose"'],
  [/\bgeneralPurpose\b/g, "general-purpose"],
  [/(["`])(poteto-agent|comment-sicko)\1/g, "$1pstack:$2$1"],
  [/subagent_type: "lead"/g, 'subagent_type: "pstack:lead"'],
  [/~\/\.cursor\/rules\/pstack-models\.mdc/g, "~/.claude/rules/pstack-models.md"],
  [/\.cursor\/(skills|plugins)\b/g, ".claude/$1"],
  [/\.cursor-plugin\//g, ".claude-plugin/"],
  [/Opus 5\.5 always runs its `-fast` slug\.\s*/g, ""],
];
// setup-pstack keeps Cursor's slugs, because its migrations match them literally; its note says how to write them.
const MODEL_RENAMES = [
  [/\bclaude-(opus|fable|sonnet|haiku)-\d+-\d+-(low|medium|high|xhigh|max)(?:-fast)?\b/g, "$1 $2"],
  [/\bgemini-4-([a-z]+)-(low|medium|high|xhigh)\b/g, "gemini gemini-4-$1 $2"],
];
// Claude Code reads an agent's `model` line and accepts only its own model names there.
const AGENT_MODEL = [/^model: (.*)$/m, (_, slug) => `model: ${slug.match(/^claude-(opus|fable|sonnet|haiku)-/)?.[1] ?? "opus"}`];

// Cursor names that can remain after RENAMES. Each names the note that explains it, or PLAIN when a model reads it right as written.
// A name with no note fails the run, so a new Cursor name gets a rename or a note before it ships.
const PLAIN = "plain";
const TERMS = [
  { key: "`Task`", re: /`Task`|\bTask (tool|subagent|call|spawn)/ },
  { key: "`AskQuestion`", re: /\bAskQuestion/ },
  { key: "generalPurpose", re: /generalPurpose/ },
  { key: "poteto-agent", re: /(["`])(poteto-agent|comment-sicko)\1/ },
  { key: 'subagent_type: "lead"', re: /subagent_type: "lead"/ },
  { key: "todolist", re: /\btodo ?list\b/i, note: PLAIN },
  { key: "`run_in_background: true`", re: /run_in_background/, note: PLAIN },
  { key: "readonly, environment, cloud_base_branch", re: /readonly: (true|false)|readonly\/Ask|environment: "(cloud|local)"|cloud_base_branch/, note: "subagents" },
  { key: "`resume`", re: /`resume`/ },
  { key: "`file_attachments`", re: /file_attachments/ },
  { key: "claude-", re: /\bclaude-[a-z]+-\d/, note: "setup-pstack" },
  { key: "-fast", re: /-fast\b/, note: "setup-pstack" },
  { key: "grok-", re: /\bgrok-\d/, note: "setup-pstack" },
  { key: "Cursor rules", re: /pstack-models\.mdc|\.cursor\/rules|always-applied rule/, note: "setup-pstack" },
  { key: "model values", re: /inherit-parent|pstack-models\.md|\bgpt-\d|\bgemini gemini-|\b(opus|fable|sonnet|haiku) (low|medium|high|xhigh|max)\b/, note: "models" },
  { key: "Cursor paths", re: /\.cursor\/(skills|plugins)|\.cursor-plugin/ },
  { key: "principle skills", re: /\*\*[a-z-]+\*\* principle/, note: "skills" },
  { key: "agent-transcripts", re: /agent-transcripts|\.cursor\/projects|\b(active|whole|current|this run's) transcript/i, note: "transcripts" },
  { key: "Cursor-only features", re: /Bugbot|Cursor [Aa]utomation|cursor\.(sh|com)\/automations|[Cc]loud [Aa]gent|built-in PR tool|update_state|SendToUser/, note: "cursor-only" },
];
const ROUTE_NOTE = "skills";
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    if (name === ".DS_Store" || name === "node_modules") return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

function file(path) {
  return { bytes: readFileSync(path), executable: (statSync(path).mode & 0o111) !== 0 };
}

function renamed(path) {
  const text = readFileSync(path, "utf8");
  const where = relative(PSTACK, path);
  const renames = where.startsWith("skills/setup-pstack/") ? RENAMES : [...RENAMES, ...MODEL_RENAMES];
  return renames.reduce((out, [from, to]) => out.replace(from, to), where.startsWith("agents/") ? text.replace(...AGENT_MODEL) : text);
}

function note(name) {
  return readFileSync(join(PSTACK, NOTES, `${name}.md`), "utf8").trim();
}

const skills = readdirSync(SKILLS).filter((name) => existsSync(join(SKILLS, name, "SKILL.md")));

function classify(skill) {
  const dir = join(SKILLS, skill);
  const others = skills.filter((name) => name !== skill).join("|");
  const route = new RegExp(`the \\*\\*(?<bold>${others})\\*\\* skill|\`/(?<command>${others})\``, "g");
  const linksToSkill = (line, name) => line.includes(`(../${name}/`);
  const namesBareSkill = (line) =>
    [...line.matchAll(route)].some(({ groups }) => !linksToSkill(line, groups.bold ?? groups.command));
  const notes = new Set();
  const unexplained = new Set();
  for (const path of walk(dir).filter((path) => path.endsWith(".md"))) {
    const text = renamed(path);
    for (const term of TERMS) {
      if (!term.re.test(text) || term.note === PLAIN) continue;
      if (term.note && (term.note !== "setup-pstack" || skill === "setup-pstack")) notes.add(term.note);
      else unexplained.add(term.key);
    }
    if (text.split("\n").some(namesBareSkill)) notes.add(ROUTE_NOTE);
  }
  const wrap = notes.size > 0 && /^# /m.test(readFileSync(join(dir, "SKILL.md"), "utf8"));
  return { notes, unexplained, wrap };
}

const classes = new Map(skills.map((skill) => [skill, classify(skill)]));
const problems = [];
for (const [skill, { notes, unexplained, wrap }] of classes) {
  if (notes.size > 0 && !wrap) problems.push(`skills/${skill}/SKILL.md needs a Claude Code note but has no H1`);
  for (const key of unexplained) problems.push(`skills/${skill} still uses the Cursor name ${key} in the Claude Code copy; add a rename or a note`);
  for (const name of notes) if (!existsSync(join(PSTACK, NOTES, `${name}.md`))) problems.push(`no note ${NOTES}/${name}.md, needed by skills/${skill}`);
  // Cursor runs a skill by its folder name and Claude Code lists it by its frontmatter `name`, so the two must match. The Agent Skills spec limits both to SKILL_NAME.
  const frontmatter = readFileSync(join(SKILLS, skill, "SKILL.md"), "utf8").match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
  const name = frontmatter.match(/^name:(.*)$/m)?.[1].trim().replace(/^(["'])(.*)\1$/, "$2");
  if (name !== skill) problems.push(`skills/${skill}/SKILL.md has name ${JSON.stringify(name ?? "")}, not its folder name ${skill}`);
  if (!SKILL_NAME.test(skill) || skill.length > 64) problems.push(`skills/${skill} is not lowercase words joined by hyphens, at most 64 characters`);
}
for (const problem of problems) console.log(`FAIL ${problem}`);
if (problems.length > 0) process.exit(1);

// The pstack-relative path that a relative link in `from` points at, if that path exists.
function resolve(from, href) {
  const target = href.replace(/[#?].*/, "");
  if (!target || /^[a-z][a-z0-9+.-]*:/i.test(target)) return undefined;
  const path = posix.join(posix.dirname(from), target).replace(/\/$/, "");
  return existsSync(join(PSTACK, path)) ? path : undefined;
}

function has(files, path) {
  return files.has(path) || [...files.keys()].some((key) => key.startsWith(`${path}/`));
}

function render() {
  const copies = [
    ...walk(SKILLS),
    ...walk(join(PSTACK, "agents")),
    ...walk(join(PSTACK, GUIDE)),
    join(PSTACK, NOTES, "README.md"),
    join(PSTACK, "README.md"),
  ];
  const files = new Map(copies.map((path) => [relative(PSTACK, path), file(path)]));
  for (const [path, entry] of files) {
    if (/^(skills|agents|docs\/guide)\/.*\.md$/.test(path)) entry.bytes = Buffer.from(renamed(join(PSTACK, path)));
  }
  for (const [skill, { notes, wrap }] of classes) {
    if (!wrap) continue;
    const path = `skills/${skill}/SKILL.md`;
    const text = files.get(path).bytes.toString("utf8");
    const block = [...notes].sort().map(note).join("\n\n");
    files.get(path).bytes = Buffer.from(text.replace(/^(# .*)\n+/m, (heading) => `${heading.trimEnd()}\n\n${block}\n\n`));
  }
  files.set("LICENSE", file(join(PSTACK, "LICENSE")));
  const source = file(join(PSTACK, "plugin.json"));
  const fields = JSON.parse(source.bytes.toString("utf8"));
  if (typeof fields.version !== "string" || !fields.version.trim()) {
    console.log("FAIL pstack/plugin.json has no version to stamp");
    process.exit(1);
  }
  const manifest = { ...source, bytes: manifestBytes(fields) };
  for (const path of MANIFESTS) files.set(path, { ...manifest });
  for (const [path, entry] of files) {
    if (!path.endsWith(".md")) continue;
    const text = entry.bytes.toString("utf8").replace(LINK, (link, href) => {
      const target = resolve(path, href);
      if (!target || target.split("/")[0] === ".." || has(files, target)) return link;
      const kind = statSync(join(PSTACK, target)).isDirectory() ? "tree" : "blob";
      return `](${GITHUB}/${kind}/main/pstack/${target}${href.slice(href.search(/[#?]|$/))})`;
    });
    entry.bytes = Buffer.from(text);
  }
  const stamped = { ...manifest, bytes: manifestBytes({ ...fields, version: `${fields.version}-${FORK}-${treeHash(files)}` }) };
  for (const path of MANIFESTS) files.set(path, { ...stamped });
  return files;
}

function treeHash(files) {
  const hash = createHash("sha256");
  for (const path of [...files.keys()].sort()) {
    const { bytes } = files.get(path);
    hash.update(`${path}\0${bytes.length}\0`).update(bytes);
  }
  return hash.digest("hex").slice(0, 12);
}

function manifestBytes(fields) {
  return Buffer.from(`${JSON.stringify(fields, null, 2)}\n`);
}

// Claude Code installs only the tree, so a relative link that works from pstack/ has to work inside the tree too.
// Links to pstack files that the tree leaves out already point at GitHub, so a failure here is a link that leaves pstack/.
const files = render();
const rendered = new Map([["README.md", { bytes: Buffer.from(README), executable: false }]]);
const dangling = [];
for (const [path, entry] of files) {
  rendered.set(`${TREE}/${path}`, entry);
  if (!path.endsWith(".md")) continue;
  for (const [, href] of entry.bytes.toString("utf8").matchAll(LINK)) {
    const target = resolve(path, href);
    if (target && !has(files, target)) dangling.push(`harness/pstack/${TREE}/${path} links to ${href}, which is not in the tree`);
    const local = href.replace(/[#?].*/, "");
    if (local && !/^[a-z][a-z0-9+.-]*:/i.test(local) && !target) dangling.push(`pstack/${path} links to ${href}, which does not exist`);
  }
}
for (const link of dangling) console.log(`FAIL ${link}`);
if (dangling.length > 0) process.exit(1);

if (process.argv.includes("--check")) {
  const onDisk = new Map(existsSync(OUT) ? walk(OUT).map((path) => [relative(OUT, path), file(path)]) : []);
  const drifted = [...new Set([...rendered.keys(), ...onDisk.keys()])].sort().filter((path) => {
    const [want, have] = [rendered.get(path), onDisk.get(path)];
    return !want || !have || !want.bytes.equals(have.bytes) || want.executable !== have.executable;
  });
  for (const path of drifted.slice(0, 20)) console.log(`harness/pstack/${path}`);
  if (drifted.length > 0) {
    console.log(`harness/pstack is out of date. Run \`${COMMAND}\` and commit the result.`);
    process.exit(1);
  }
  console.log("harness/pstack is up to date.");
} else {
  rmSync(OUT, { recursive: true, force: true });
  for (const [path, { bytes, executable }] of rendered) {
    mkdirSync(dirname(join(OUT, path)), { recursive: true });
    writeFileSync(join(OUT, path), bytes);
    chmodSync(join(OUT, path), executable ? 0o755 : 0o644);
  }
  const wrapped = [...classes.values()].filter(({ wrap }) => wrap).length;
  console.log(`${skills.length} skills, ${wrapped} SKILL.md files with Claude Code notes`);
}

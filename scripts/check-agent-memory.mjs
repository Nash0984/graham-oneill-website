import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const memoryDir = path.join(root, ".agents", "memory");
const indexPath = path.join(memoryDir, "MEMORY.md");
const issues = [];

function issue(message) {
  issues.push(message);
}

function readUtf8(filePath, label) {
  try {
    return fs.readFileSync(filePath, "utf8");
  } catch {
    issue(`${label} is missing or unreadable`);
    return null;
  }
}

const index = readUtf8(indexPath, ".agents/memory/MEMORY.md");
const listedTopics = new Set();

if (index !== null) {
  const lines = index.split(/\r?\n/u);
  const entries = lines.filter((line) => line.trim() !== "");

  if (entries.length === 0) {
    issue("MEMORY.md must contain at least one topic link");
  }

  for (const [indexNumber, line] of lines.entries()) {
    if (line.trim() === "") continue;

    const match = /^- \[([^\]]+)\]\(([^)]+)\) — (.{1,200})$/u.exec(line);
    if (!match) {
      issue(
        `MEMORY.md line ${indexNumber + 1} must be a single-line topic pointer with a brief hook`,
      );
      continue;
    }

    const [, title, target] = match;
    if (line.length >= 200) {
      issue(`MEMORY.md line ${indexNumber + 1} must stay under 200 characters`);
    }
    if (listedTopics.has(target)) {
      issue(`MEMORY.md links to ${target} more than once`);
    }
    listedTopics.add(target);

    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*\.md$/u.test(target)) {
      issue(
        `MEMORY.md line ${indexNumber + 1} must link to a topic file in the same directory`,
      );
      continue;
    }

    const topicPath = path.resolve(memoryDir, target);
    if (!topicPath.startsWith(`${path.resolve(memoryDir)}${path.sep}`)) {
      issue(`MEMORY.md line ${indexNumber + 1} has an unsafe topic path`);
      continue;
    }

    let stat;
    try {
      stat = fs.lstatSync(topicPath);
    } catch {
      issue(
        `MEMORY.md line ${indexNumber + 1} links to a missing topic: ${target}`,
      );
      continue;
    }
    if (!stat.isFile() || stat.isSymbolicLink()) {
      issue(
        `MEMORY.md line ${indexNumber + 1} does not link to a file: ${target}`,
      );
      continue;
    }

    const topic = readUtf8(topicPath, target);
    if (topic === null) continue;

    const frontMatter =
      /^(?:\uFEFF)?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(topic);
    if (!frontMatter) {
      issue(`${target} must start with YAML front matter`);
      continue;
    }

    const yaml = frontMatter[1];
    if (!/^name:\s*[^#\s][^\r\n]*$/mu.test(yaml)) {
      issue(`${target} must define a non-empty front-matter name`);
    }
    if (!/^description:\s*[^#\s][^\r\n]*$/mu.test(yaml)) {
      issue(`${target} must define a non-empty front-matter description`);
    }
    if (!title.trim()) {
      issue(
        `MEMORY.md line ${indexNumber + 1} must have a non-empty topic title`,
      );
    }
  }
}

try {
  const topicFiles = fs
    .readdirSync(memoryDir, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isFile() &&
        entry.name.endsWith(".md") &&
        entry.name !== "MEMORY.md" &&
        entry.name !== "README.md",
    )
    .map((entry) => entry.name);

  for (const topicFile of topicFiles) {
    if (!listedTopics.has(topicFile)) {
      issue(`${topicFile} is not linked from MEMORY.md`);
    }
  }
} catch {
  issue(".agents/memory directory is missing or unreadable");
}

if (issues.length > 0) {
  console.error("Agent memory structure check failed:");
  for (const message of issues) console.error(`- ${message}`);
  process.exitCode = 1;
} else {
  console.log(
    "Agent memory structure is valid (content truth and provenance require human review).",
  );
}

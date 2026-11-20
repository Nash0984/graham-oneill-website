import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const NODE_VERSION_FILES = [
  ".nvmrc",
  "artifacts/applied-policy-systems/.nvmrc",
  "apps/staticGFO/.nvmrc",
];

function parseRangeBound(bound) {
  const operator = [">=", ">", "<=", "<"].find((candidate) =>
    bound.startsWith(candidate),
  );
  if (!operator) return null;

  const versionParts = bound.slice(operator.length).split(".");
  if (
    (versionParts.length !== 1 && versionParts.length !== 3) ||
    !versionParts.every((part) => /^\d+$/u.test(part)) ||
    (versionParts.length === 3 &&
      (versionParts[1] !== "0" || versionParts[2] !== "0"))
  ) {
    return null;
  }

  return { operator, major: Number(versionParts[0]) };
}

function parseMajorRange(range) {
  const bounds = typeof range === "string"
    ? range.trim().split(/\s+/u).map(parseRangeBound)
    : [];
  const [lower, upper] = bounds;
  if (
    bounds.length !== 2 ||
    !lower ||
    !upper ||
    lower.operator !== ">=" ||
    upper.operator !== "<" ||
    upper.major !== lower.major + 1
  ) {
    return null;
  }
  return lower.major;
}

export function validateActiveNodeRuntime(rootDir, version = process.versions.node) {
  let range;
  try {
    range = JSON.parse(
      fs.readFileSync(path.join(rootDir, "package.json"), "utf8"),
    ).engines?.node;
  } catch (error) {
    return [`Could not read package.json: ${error.message}`];
  }

  const supportedMajor = parseMajorRange(range);
  if (supportedMajor === null) {
    return [
      `Cannot check the active Node runtime: package.json engines.node must ` +
      `declare a full major range such as ">=26 <27"; found ${JSON.stringify(range)}.`,
    ];
  }

  const match = /^v?(\d+)\.\d+\.\d+$/u.exec(version);
  if (!match || Number(match[1]) !== supportedMajor) {
    return [
      `Unsupported Node.js runtime ${JSON.stringify(version)}. ` +
      `This repository requires Node ${supportedMajor} (${range}). ` +
      `Switch Node versions (for example, run "nvm install ${supportedMajor}" ` +
      `and "nvm use ${supportedMajor}"), then rerun the command. ` +
      `On Replit, use "bash scripts/setup-node-runtime.sh" for setup and ` +
      `"bash scripts/with-node-runtime.sh COMMAND" to run project commands.`,
    ];
  }
  return [];
}

export function validateNodeRuntime(rootDir) {
  const errors = [];
  let expectedMajor = null;
  const packagePath = path.join(rootDir, "package.json");
  let packageJson;

  try {
    packageJson = JSON.parse(fs.readFileSync(packagePath, "utf8"));
  } catch (error) {
    errors.push(`Could not read ${path.relative(rootDir, packagePath)}: ${error.message}`);
  }

  if (packageJson) {
    const range = packageJson.engines?.node;
    expectedMajor = parseMajorRange(range);
    if (expectedMajor === null) {
      errors.push(
        `package.json engines.node must allow one full Node major, ` +
          `for example ">=26 <27"; found ${JSON.stringify(range)}.`,
      );
    }
  }

  for (const relativePath of NODE_VERSION_FILES) {
    const filePath = path.join(rootDir, relativePath);
    let version;
    try {
      version = fs.readFileSync(filePath, "utf8").trim();
    } catch (error) {
      errors.push(`Could not read ${relativePath}: ${error.message}`);
      continue;
    }

    const normalizedVersion = version.startsWith("v")
      ? version.slice(1)
      : version;
    const versionParts = normalizedVersion.split(".");
    const isValidVersion =
      versionParts.length >= 1 &&
      versionParts.length <= 3 &&
      versionParts.every((part) => /^\d+$/u.test(part));
    if (!isValidVersion || (expectedMajor !== null && Number(versionParts[0]) !== expectedMajor)) {
      errors.push(
        `${relativePath} must specify Node ${expectedMajor}; found ${JSON.stringify(version)}.`,
      );
    }
  }

  return errors;
}

const scriptPath = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  const rootDir = path.resolve(path.dirname(scriptPath), "..");
  const preflight = process.argv.includes("--preflight");
  const errors = [
    ...validateActiveNodeRuntime(rootDir),
    ...(preflight ? [] : validateNodeRuntime(rootDir)),
  ];

  if (errors.length > 0) {
    console.error(errors.join("\n"));
    process.exitCode = 1;
  } else if (!preflight) {
    console.log("Node runtime configuration is aligned with package.json engines.node.");
  }
}

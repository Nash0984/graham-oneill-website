import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const NODE_VERSION_FILES = [
  ".nvmrc",
  "artifacts/applied-policy-systems/.nvmrc",
  "apps/portfolio/.nvmrc",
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

export function validateNodeRuntime(rootDir, expectedMajor = 24) {
  const errors = [];
  const packagePath = path.join(rootDir, "package.json");
  let packageJson;

  try {
    packageJson = JSON.parse(fs.readFileSync(packagePath, "utf8"));
  } catch (error) {
    errors.push(`Could not read ${path.relative(rootDir, packagePath)}: ${error.message}`);
  }

  if (packageJson) {
    const range = packageJson.engines?.node;
    const bounds = typeof range === "string"
      ? range.trim().split(/\s+/u).map(parseRangeBound)
      : [];
    const [lower, upper] = bounds;

    if (
      bounds.length !== 2 ||
      !lower ||
      !upper ||
      lower.operator !== ">=" ||
      lower.major !== expectedMajor ||
      upper.operator !== "<" ||
      upper.major !== expectedMajor + 1
    ) {
      errors.push(
        `package.json engines.node must allow the full Node ${expectedMajor} major, ` +
          `for example ">=${expectedMajor} <${expectedMajor + 1}"; found ${JSON.stringify(range)}.`,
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
    if (!isValidVersion || Number(versionParts[0]) !== expectedMajor) {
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
  const errors = validateNodeRuntime(rootDir);

  if (errors.length > 0) {
    console.error(errors.join("\n"));
    process.exitCode = 1;
  } else {
    console.log("Node runtime configuration is aligned on major 24.");
  }
}

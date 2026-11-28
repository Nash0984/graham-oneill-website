// Stands in for node:path in the browser build. The copied rules engine only joins paths when it lists a
// rule folder on disk, which the browser never does.
export function join(...parts) {
  return parts.join('/');
}

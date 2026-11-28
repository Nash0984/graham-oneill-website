// Starts the cited-rules MCP server on stdin and stdout. Logs go to stderr only.
import { createHandler, createLineSplitter, tooLongResponse } from './server.js';

const handler = createHandler();
const send = (line) => process.stdout.write(`${line}\n`);

const splitter = createLineSplitter({
  onLine(line) {
    const response = handler.handleLine(line);
    if (response !== null) send(response);
  },
  onTooLong: () => send(tooLongResponse()),
});

process.stdin.on('data', (chunk) => splitter.push(chunk));
process.stdin.on('end', () => splitter.end());
process.stderr.write('cited-rules MCP server ready on stdio\n');

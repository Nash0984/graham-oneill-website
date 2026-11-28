// MCP server core: newline-delimited JSON-RPC 2.0 handling with no dependencies and no I/O of its own.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadRuleSets } from '../calculation/snapRules.js';
import { loadJurisdictionDeductions } from '../calculation/snapJurisdictionDeductions.js';
import { checkAbawdRulePeriods, checkAbawdRules } from '../partners/abawdRules.js';
import { checkMedicaidCommunityEngagementRules } from '../calculation/checkMedicaidCommunityEngagement.js';
import { callTool, toolList } from './tools.js';

export const PROTOCOL_VERSION = '2025-06-18';
export const MAX_LINE_BYTES = 64 * 1024;
const SERVER_INFO = { name: 'cited-rules', title: 'Cited SNAP rules', version: '0.1.0' };

const RULES_DIR = new URL('../../rules/', import.meta.url);

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const reply = (id, result) => ({ jsonrpc: '2.0', id, result });
const failure = (id, code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });

// Reads only the repo's own rule files. No path comes from a request.
export function loadRules() {
  const snapRuleSets = loadRuleSets(fileURLToPath(RULES_DIR));
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- a fixed path inside the repo, never built from a request
  const abawd = JSON.parse(readFileSync(fileURLToPath(new URL('abawd/abawd-pl119-21.json', RULES_DIR)), 'utf8'));
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- a fixed path inside the repo, never built from a request
  const abawdBefore2025 = JSON.parse(readFileSync(fileURLToPath(new URL('abawd/abawd-pl118-5.json', RULES_DIR)), 'utf8'));
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- a fixed path inside the repo, never built from a request
  const medicaid = JSON.parse(readFileSync(fileURLToPath(new URL('medicaid/medicaid-community-engagement-pl119-21.json', RULES_DIR)), 'utf8'));
  const snapJurisdictionDeductions = loadJurisdictionDeductions(fileURLToPath(new URL('snap-jurisdiction-deductions/', RULES_DIR)), snapRuleSets);
  return { snapRuleSets, snapJurisdictionDeductions, abawdRules: checkAbawdRules(abawd), abawdRulePeriods: checkAbawdRulePeriods([abawdBefore2025, abawd]), medicaidCommunityEngagementRules: checkMedicaidCommunityEngagementRules(medicaid) };
}

export function createHandler({ clock = () => new Date(), rules = loadRules() } = {}) {
  const context = { clock, snapRuleSets: rules.snapRuleSets, snapJurisdictionDeductions: rules.snapJurisdictionDeductions, abawdRules: rules.abawdRules, abawdRulePeriods: rules.abawdRulePeriods, medicaidCommunityEngagementRules: rules.medicaidCommunityEngagementRules };

  function handleRequest(id, method, params) {
    switch (method) {
      case 'initialize':
        if (!isObject(params) || typeof params.protocolVersion !== 'string') return failure(id, -32602, 'initialize needs params.protocolVersion.');
        return reply(id, { protocolVersion: PROTOCOL_VERSION, capabilities: { tools: {} }, serverInfo: SERVER_INFO, instructions: 'Answers SNAP and Medicaid community engagement rule questions from dated rule files and returns the regulation citation. Says "I cannot confirm that" when the rule files give no cited source.' });
      case 'ping':
        return reply(id, {});
      case 'tools/list':
        return reply(id, { tools: toolList() });
      case 'tools/call': {
        if (!isObject(params) || typeof params.name !== 'string') return failure(id, -32602, 'tools/call needs params.name.');
        const outcome = callTool(params.name, params.arguments, context);
        if (outcome === undefined) return failure(id, -32602, `Unknown tool: ${params.name.slice(0, 80)}`);
        return reply(id, { content: [{ type: 'text', text: outcome.text }], structuredContent: outcome.structured, isError: outcome.isError === true });
      }
      default:
        return failure(id, -32601, `Method not found: ${method.slice(0, 80)}`);
    }
  }

  // Takes one parsed JSON value. Returns the response object, or null when no reply is due.
  function handleMessage(message) {
    if (!isObject(message)) return failure(null, -32600, 'Invalid request: expected a JSON object (batches are not supported).');
    const hasId = Object.hasOwn(message, 'id');
    if (hasId && typeof message.id !== 'string' && typeof message.id !== 'number') return failure(null, -32600, 'Invalid request: id must be a string or number.');
    if (typeof message.method !== 'string') {
      if (hasId && (Object.hasOwn(message, 'result') || Object.hasOwn(message, 'error'))) return null; // a reply from the client
      return failure(hasId ? message.id : null, -32600, 'Invalid request: method is missing.');
    }
    if (message.jsonrpc !== '2.0') return failure(hasId ? message.id : null, -32600, 'Invalid request: jsonrpc must be "2.0".');
    if (!hasId) return null; // notifications, including notifications/initialized, get no reply
    try {
      return handleRequest(message.id, message.method, message.params);
    } catch (error) {
      process.stderr.write(`internal error: ${error.stack ?? error}\n`);
      return failure(message.id, -32603, 'Internal error.');
    }
  }

  // Takes one line of text. Returns one line of JSON to send, or null.
  function handleLine(line) {
    if (Buffer.byteLength(line) > MAX_LINE_BYTES) return JSON.stringify(failure(null, -32600, `Message is over the ${MAX_LINE_BYTES} byte limit.`));
    if (line.trim() === '') return null;
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      return JSON.stringify(failure(null, -32700, 'Parse error: the line is not valid JSON.'));
    }
    const response = handleMessage(message);
    return response === null ? null : JSON.stringify(response);
  }

  return { handleMessage, handleLine };
}

// Splits a byte stream into lines. A line over the limit is dropped and reported once through onTooLong.
export function createLineSplitter({ onLine, onTooLong, maxBytes = MAX_LINE_BYTES }) {
  let pending = Buffer.alloc(0);
  let discarding = false;
  return {
    push(chunk) {
      let data = Buffer.concat([pending, chunk]);
      pending = Buffer.alloc(0);
      for (let newline = data.indexOf(0x0a); newline !== -1; newline = data.indexOf(0x0a)) {
        const line = data.subarray(0, newline);
        data = data.subarray(newline + 1);
        if (discarding) discarding = false;
        else if (line.length > maxBytes) onTooLong();
        else onLine(line.toString('utf8').replace(/\r$/, ''));
      }
      if (discarding) return;
      if (data.length > maxBytes) {
        discarding = true;
        onTooLong();
      } else pending = data;
    },
    end() {
      if (!discarding && pending.length > 0) onLine(pending.toString('utf8').replace(/\r$/, ''));
      pending = Buffer.alloc(0);
    },
  };
}

export const tooLongResponse = () => JSON.stringify(failure(null, -32600, `Message is over the ${MAX_LINE_BYTES} byte limit.`));

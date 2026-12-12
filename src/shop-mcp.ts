#!/usr/bin/env node
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { once } from 'node:events';
import { InvalidOperation, invoke, listOperations } from './shop/operations.js';

const supported = ['2025-11-25', '2025-06-18', '2025-03-26'];
const maxLine = 16384;
let state: 'start' | 'pending' | 'ready' = 'start';
function error(id: unknown, code: number, message: string) {
  return { jsonrpc: '2.0', id, error: { code, message } };
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function respond(raw: string) {
  let req: unknown;
  try {
    req = JSON.parse(raw);
  } catch {
    return error(null, -32700, 'Parse error');
  }
  if (!record(req) || req.jsonrpc !== '2.0' || typeof req.method !== 'string') {
    return error(null, -32600, 'Invalid request');
  }
  const { id, method } = req;
  if (id === undefined) {
    if (method === 'notifications/initialized' && state === 'pending') state = 'ready';
    return;
  }
  if (typeof id !== 'string' && !Number.isSafeInteger(id)) return error(null, -32600, 'Invalid request ID');
  const ok = (result: unknown) => ({ jsonrpc: '2.0', id, result });
  const params = req.params === undefined ? {} : req.params;
  if (!record(params)) return error(id, -32602, 'Invalid params');
  if (method === 'ping') return ok({});
  if (method === 'initialize' && state === 'start') {
    const version = params.protocolVersion;
    if (typeof version !== 'string' || !record(params.capabilities) || !record(params.clientInfo)) {
      return error(id, -32602, 'Invalid initialization');
    }
    state = 'pending';
    return ok({
      protocolVersion: supported.includes(version) ? version : supported[0],
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: 'renewal-shop', version: '0.1.0-alpha.1' },
    });
  }
  if (state !== 'ready') return error(id, -32002, 'Initialize the session first');
  if (method === 'tools/list') return ok({ tools: listOperations() });
  if (method !== 'tools/call') return error(id, -32601, 'Method not found');
  if (typeof params.name !== 'string') return error(id, -32602, 'Missing operation');
  try {
    const result = invoke(params.name, params.arguments === undefined ? {} : params.arguments);
    return ok({ structuredContent: result, content: [{ type: 'text', text: JSON.stringify(result) }] });
  } catch (e) {
    if (e instanceof InvalidOperation) return error(id, -32602, e.message);
    return ok({ isError: true, content: [{ type: 'text', text: 'Shop operation inconclusive. Check the local runtime.' }] });
  }
}

async function send(reply: unknown) {
  if (reply && !process.stdout.write(JSON.stringify(reply) + '\n')) await once(process.stdout, 'drain');
}

// Run bounded batches serially outside the transport thread so ping stays responsive.
let pending = Promise.resolve();
let queued = 0;
async function dispatch(raw: string, overflow: boolean) {
  if (overflow) return send(error(null, -32600, 'Frame too long'));
  if (state === 'ready') {
    let message: unknown;
    try { message = JSON.parse(raw); } catch { return send(error(null, -32700, 'Parse error')); }
    if (record(message) && message.method === 'tools/call' && record(message.params)) {
      const name = message.params.name;
      if (listOperations().some(t => t.name === name && !t.annotations.readOnlyHint)) {
        if (queued >= 8) await pending;
        queued++;
        pending = pending.then(async () => {
          try {
            const worker = new Worker(new URL(import.meta.url), { workerData: raw });
            const [reply] = await once(worker, 'message');
            await send(reply);
          } catch {
            await send(error(message.id, -32603, 'Local batch failed'));
          } finally { queued--; }
        });
        return;
      }
    }
  }
  await send(respond(raw));
}

if (!isMainThread) {
  state = 'ready';
  parentPort!.postMessage(respond(workerData));
} else {
  // MCP stdio uses one JSON-RPC message per line. Discard oversized frames until the next newline.
  let line = '';
  let overflow = false;
  for await (const chunk of process.stdin.setEncoding('utf8')) {
    const parts = chunk.split('\n');
    for (const [i, part] of parts.entries()) {
      if (!overflow && line.length + part.length <= maxLine) line += part;
      else overflow = true;
      if (i === parts.length - 1) break;
      await dispatch(line, overflow);
      line = '';
      overflow = false;
    }
  }
  if (line || overflow) await dispatch(line, overflow);
  await pending;
}

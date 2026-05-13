/**
 * gstack MCP server — exposes browser commands via Model Context Protocol
 *
 * This allows any MCP-compliant tool (Windsurf, Roo Code, Claude Desktop, etc.)
 * to use the gstack headless browser.
 *
 * Transport: stdio (JSON-RPC 2.0)
 */

import { COMMAND_DESCRIPTIONS } from './commands';
import { resolveConfig } from './config';
import * as fs from 'fs';

const config = resolveConfig();

interface ServerState {
  pid: number;
  port: number;
  token: string;
}

function readState(): ServerState | null {
  try {
    const data = fs.readFileSync(config.stateFile, 'utf-8');
    return JSON.parse(data);
  } catch {
    return null;
  }
}

async function sendCommand(state: ServerState, command: string, args: string[]): Promise<string> {
  const body = JSON.stringify({ command, args });
  const resp = await fetch(`http://127.0.0.1:${state.port}/command`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${state.token}`,
    },
    body,
    signal: AbortSignal.timeout(30000),
  });

  const text = await resp.text();
  if (resp.ok) {
    return text;
  } else {
    try {
      const err = JSON.parse(text);
      throw new Error(err.error || text);
    } catch {
      throw new Error(text);
    }
  }
}

async function handleRequest(request: any): Promise<any> {
  const { method, params, id } = request;

  switch (method) {
    case 'initialize':
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2024-11-05',
          capabilities: {},
          serverInfo: {
            name: 'gstack-browser',
            version: '1.0.0',
          },
        },
      };

    case 'tools/list':
      const tools = Object.entries(COMMAND_DESCRIPTIONS).map(([name, desc]) => ({
        name: `browser_${name.replace(/-/g, '_')}`,
        description: desc.description,
        inputSchema: {
          type: 'object',
          properties: {
            args: {
              type: 'array',
              items: { type: 'string' },
              description: `Arguments for ${name}. Usage: ${desc.usage || name}`,
            },
          },
          required: ['args'],
        },
      }));

      return {
        jsonrpc: '2.0',
        id,
        result: { tools },
      };

    case 'tools/call':
      const toolName = params.name;
      const browserCmd = toolName.replace(/^browser_/, '').replace(/_/g, '-');
      const args = params.arguments?.args || [];

      const state = readState();
      if (!state) {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: 'Error: gstack browser server is not running.' }],
            isError: true,
          },
        };
      }

      try {
        const result = await sendCommand(state, browserCmd, args);
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: result }],
          },
        };
      } catch (err: any) {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: `Error: ${err.message}` }],
            isError: true,
          },
        };
      }

    default:
      return {
        jsonrpc: '2.0',
        id,
        error: {
          code: -32601,
          message: `Method not found: ${method}`,
        },
      };
  }
}

export async function runMcpServer() {
  let buffer = '';
  const decoder = new TextDecoder();

  // Read from stdin using the stream reader for more robustness
  const reader = Bun.stdin.stream().getReader();

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      let newlineIndex;
      while ((newlineIndex = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, newlineIndex).trim();
        buffer = buffer.slice(newlineIndex + 1);

        if (!line) continue;

        try {
          const request = JSON.parse(line);
          const response = await handleRequest(request);
          process.stdout.write(JSON.stringify(response) + '\n');
        } catch (err) {
          console.error('[mcp] Failed to parse message:', line);
        }
      }
    }
  } catch (err: any) {
    console.error('[mcp] Server error:', err.message);
  } finally {
    reader.releaseLock();
  }
}

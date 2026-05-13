import { expect, test, describe } from "bun:test";
import { spawn } from "child_process";
import * as path from "path";

describe("MCP Server", () => {
  test("responds to initialize request", async () => {
    const cliPath = path.resolve(import.meta.dir, "../browse/src/cli.ts");
    const browse = spawn("bun", ["run", cliPath, "mcp"], {
      env: { ...process.env, BROWSE_PORT: "34568" }
    });

    const initRequest = {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2024-11-05",
        capabilities: {},
        clientInfo: { name: "test-suite", version: "1" }
      }
    };

    const responsePromise = new Promise<string>((resolve, reject) => {
      let output = "";
      browse.stdout.on("data", (data) => {
        output += data.toString();
        if (output.includes("\n")) {
          resolve(output.trim());
        }
      });
      browse.on("error", (err) => {
        console.error("Spawn error:", err);
        reject(err);
      });
      browse.stderr.on("data", (data) => {
        console.error("MCP Stderr:", data.toString());
      });
    });

    browse.stdin.write(JSON.stringify(initRequest) + "\n");

    const responseText = await responsePromise;
    const response = JSON.parse(responseText);
    expect(response.jsonrpc).toBe("2.0");
    expect(response.id).toBe(1);
    expect(response.result.serverInfo.name).toBe("gstack-browser");

    browse.kill();
  }, 20000); // 20s timeout for server startup
});

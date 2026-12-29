# LE-015 · The Bridge

Use Level-Edit with a local agent from a checkout or extracted AI kit. All 25 [API operations](API.md) use the same engine and documents as the editor. The default editor, SDK and CLI workflows remain independent of both servers. No package install or model account is required. Use Bun 1.4.5 for the CLI. The Python examples use the standard library and look for Bun first, then Node with Web Crypto.

Call `level_edit_workbench` with a `review` object to [capture a review or verify a bundle](WORKBENCH.md). Keep the request ID and explicit options inside the review. The optional outer API ID and the JSON-RPC call ID serve separate purposes.

## Try it in a minute

Run the following from the kit root. The first command launches a temporary MCP subprocess, calls inspect and closes the pipe. Compare the entire reply with the second command. Cinder takes 76 steps.

```sh
python3 examples/bridge.py
bun cli/level-edit.cjs inspect examples/cinder.plan.json
```

For your own map, use **AI handoff → API & SDKs · Try a request**. Choose **inspect** or **simulate**, run it locally and download both JSON files. Put request.json in your kit. In **Replay in**, choose **MCP · stdio**. Run the displayed command from a terminal. The result and SHA-256 receipt should match response.json. The editor never connects to a server. It only prepares files and displays instructions.

## Connect an MCP client

Register a stdio server using absolute paths on your machine. A typical client configuration looks like this.

```json
{
  "mcpServers": {
    "level-edit": {
      "command": "bun",
      "args": ["/absolute/path/to/Level-Edit/cli/level-edit.cjs", "mcp"]
    }
  }
}
```

Ask the client to list tools, then call `level_edit_inspect` with this arguments object.

```json
{"map":{"format":"le/1","name":"First relay","rows":["#######","#S.aAE#","#######"]}}
```

Expect four steps. Try `level_edit_simulate` with the same map, 24 agents and seed 42. Use `level_edit_schema` with name `plan` for an editable source schema. For an edit, pass a copy of the plan and a revision-bound patch to `level_edit_apply` with `dryRun` true. Inspect the change before adopting it.

Each tool is named `level_edit_<op>`. Its input schema comes from the corresponding request schema with api and op supplied by the bridge. Pass inline JSON values only. The optional string id inside arguments is part of the Level-Edit request. The JSON-RPC id only pairs a message with a reply. Sending a different API id, adding an explicit default or changing a document changes the request and can change the receipt.

### Wire format

Send one UTF-8 JSON-RPC 2.0 message per line. Standard output contains only protocol replies. A process handles requests in order until EOF. Each call starts with a fresh snapshot. Long simulations run to completion. The server does not implement progress, in-flight cancellation, resources or prompts.

The [2026-07-28 stdio binding](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio) uses per-request metadata. The following two lines work in a fresh process.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"server/discover","params":{"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientCapabilities":{}}}}
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientCapabilities":{}},"name":"level_edit_inspect","arguments":{"map":{"format":"le/1","name":"First relay","rows":["#######","#S.aAE#","#######"]}}}}
```

For [handshake clients](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle), use initialize, wait for the selected version, then send notifications/initialized. Supported handshake versions are 2025-11-25, 2025-06-18, 2025-03-26 and 2024-11-05. Both modes support ping, tools/list in a single page, and tools/call.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-editor","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"level_edit_capabilities","arguments":{}}}
```

Read the API reply in result.structuredContent or parse the first text block. Engine rejections carry isError true and the original issues. Unknown tools and malformed protocol messages have JSON-RPC errors. Frames allow 520,192 bytes, including space for protocol metadata. Overflow is discarded through the newline and the next frame can proceed.

## Optional HTTP API

Start the local service only when needed. This is a separate JSON API. Connect MCP clients through stdio. The service binds only 127.0.0.1, defaults to port 7315 and prints the actual address to stderr. Use `--port 0` for an available port or select another port explicitly. Stop with Ctrl+C.

```sh
bun cli/level-edit.cjs http
```

In another terminal run the following commands. Omit request.json to inspect Cinder.

```sh
python3 examples/bridge.py request.json --http 7315
curl -sS http://127.0.0.1:7315/v1/tools
curl -sS -H 'Content-Type: application/json' --data-binary @request.json http://127.0.0.1:7315/v1/request
```

| Method | Path | Response |
| --- | --- | --- |
| GET | /v1/capabilities | API capabilities reply |
| GET | /v1/tools | API version and the MCP tool descriptors |
| GET | /v1/schemas/plan | API schema reply, replace plan with any advertised schema name |
| POST | /v1/request | API reply for the full request, including api and op |

Use UTF-8 application/json. Successful API calls return 200. A rejected level returns 422, input errors return 400 and internal failures return 500. Check the JSON body for issues. Transport errors use an error string, including oversized bodies (413) and wrong media types (415). Requests allow 512,000 bytes and each input document allows 100,000 bytes. The API checks the compact JSON snapshot as well.

Use HTTP only on a trusted local machine. Other local processes can call this unauthenticated service. Do not forward the port or expose it through a proxy. The bridge requires the literal loopback Host with its port and rejects browser Origin and Sec-Fetch-Site headers. There is no CORS access, persistent editor state, filesystem tool, arbitrary command execution or remote Factory checkpoint management. Use the [Factory CLI](FACTORY.md) for batch work.

## Reproduce the checks

Run `python3 -S tests/bridge.py` from a checkout. It launches an ephemeral listener and real stdio pipes, compares every operation against CLI batch output, checks schema references, exercises rejected maps and malformed frames and closes the child processes. The CI browser test replays a downloaded request from the unpacked kit.

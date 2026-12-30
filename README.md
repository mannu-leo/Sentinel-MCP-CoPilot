# SentinelMCP

A local AI agent for support tickets and text files. Ollama chooses tools, a Node.js client calls a separate MCP server over stdio, and SQLite tracks requests and operator decisions. A change stays pending until a human reviews its exact arguments.

## Quick start on Windows

1. Extract the whole ZIP to a new folder. Use Node.js 24 or later. No npm packages or API keys are required.
2. For natural language tasks, install and start Ollama. Run `ollama pull llama3.2:3b` in PowerShell once. If the model is already listed by `ollama list`, skip the download.
3. Double-click **start.bat**. Keep the terminal open. If the browser does not open, copy the full private link from this terminal. The bare address lacks the access token.
4. Select **Playground**, check that the model is ready and send **Make a file graphic.txt**. Inspect the proposed name and empty contents. Before approval the file should be absent. Approve it, then look in Workspace and in the sandbox directory.
5. Approval applies the change immediately. **Continue task** lets Ollama finish its reply or request another step. Rejecting or closing a task does not undo earlier approvals. Closing the dialog leaves the request pending.
6. Run **check-model.bat** for six live prompts in a disposable workspace. It can take several minutes. Review any FAIL lines. It auto-approves only expected test writes inside that temporary workspace.

On other platforms use `npm start` and open the printed link. The dashboard binds to 127.0.0.1 on port 4387. For another port, set `$env:PORT="4390"` in PowerShell before `node server.js`. Close old instances first. To change the model set `$env:MODEL="your-installed-model-tag"` before launching. Use a local model supporting JSON Schema output. Ollama uses port 11434 unless OLLAMA_PORT is set.

**No Ollama?** Scripted tickets and Scripted files use the real MCP gateway with fixed inputs. The separate docs/index.html is a fully simulated, browser-only walkthrough. Open it directly or serve the docs directory on static hosting. Never publish the operator dashboard, its link, database or sandbox.

## Architecture

```mermaid
flowchart TD
  UI[Playground] --> A[Node agent]
  A <--> L[Ollama]
  A --> M[MCP stdio server]
  C[Copilot] --> M
  M --> G[Gateway and validation]
  G --> D[(SQLite audit and requests)]
  G --> R[Read or block]
  G --> P[Pending]
  P --> O[Operator review]
  O --> V[Revalidate and apply or reject]
  V --> S[Sandbox and tickets]
```

- planner.js provides structured choices from MCP discovery. There is no keyword command router. A missing create content field defaults to empty text when a filename exists. Invalid proposals have two retries. Always check whether the proposed text meets your intent.
- agent.js caps tasks at eight actions and stops repeated identical actions. The last two short exchanges inform the next prompt. Untrusted text may still mislead the model. Verify its claims against Activity.
- gateway.js enforces required fields, request expiry after 15 minutes, one-time decisions, ticket revisions and file preview checks. Rejection leaves data unchanged. Review one file at a time. Pending rows survive restarts. Continuations need the original tab and running server and are kept for up to 30 minutes, most recent 32 sessions.
- mcp.js and the operator server use the same SQLite path. MCP exposes no approval tool. The policy scores 0, 30 and 70 are fixed decision levels, not probability estimates.
- Allowed reads include list_files, read_file, list_tickets, list_notes and request_status. Review applies to create_file, edit_file, delete_file, set_status and add_note. Ticket deletion and invalid arguments are blocked.
- File tools take a simple filename in file and full replacement text in content when writing. Use .txt or .md and up to 4,000 characters. Hidden recovery files have names starting with .recovery- followed by a UUID and the original filename. To recover, stop the app and copy the desired backup to an unused valid filename inside sandbox.

## Copilot and CLI

Open the included client folder in VS Code with its parent intact. Use its .vscode/mcp.json and follow client/DEMO.md. Start the dashboard first and enable only Sentinel tools for the demo. An optional setup check runs with `node setup.js` and generates a machine-specific configuration under copilot. The client folder contains the portable VS Code configuration.

```powershell
node agent.js "List all open tickets"
node agent.js "Make a file notes.md containing Hello Manas"
npm test
npm run benchmark
npm run check:model
```

CLI tasks stop at pending. Review in the browser. Scripted file and ticket examples are also available with `node agent.js --file-demo` and `node agent.js`. Neither uses inference.

## Evidence and limitations

See [testing and demo notes](docs/verification.md). CI runs deterministic tests on Node 24 on Windows and Linux. The optional sdk_check.py requires Python with the MCP SDK installed. Run that check on a clean copy containing sandbox/brief.txt. Regenerate the standalone simulation with `npm run demo`.

This is a single-user local prototype. Only calls through Sentinel are governed. Other editor tools and processes can bypass these rules. Protect the operator link and local files. SQLite stores arguments and file previews in plaintext. Use synthetic data. Keep sandbox under your control and avoid concurrent external edits. SQLite and file operations cannot roll back together after a crash. Review the workspace before resubmitting an interrupted operation. Model output quality depends on the installed model. No remote service, identity system or production isolation is included.

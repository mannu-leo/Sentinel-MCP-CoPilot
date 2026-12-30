# Verification and demo guide

## Measured locally

Node 24.24.0 on Linux passed 61 tests. The independent Python MCP SDK discovered all 11 tools and checked read, review, block and status responses. The dashboard HTTP test starts a temporary Ollama-compatible stub, a real server and MCP subprocesses. It tests malformed arguments, approval, continuation and rejection. A lightweight JavaScript harness exercised the simulation. Browser rendering, Windows batch files, live VS Code Copilot and real Ollama inference were not verified here.

The sample benchmark recorded 800 expected decisions out of 800 sequential calls across eight repeated cases with a disposable SQLite file. Median gateway time was 0.26 ms and p95 was 1.33 ms. Timing includes validation and audit insertion and excludes model generation, transport and human review. All pending writes were rejected and the final workspace remained unchanged. This does not establish model accuracy or general security. See benchmark.json for raw measurements.

Run check-model.bat locally. It scores first tool, exact first arguments and strict single-action flow separately. Extra valid steps may fail this narrow test. Answer quality and report correctness require manual review.

## One-minute recording

1. Open Playground with Ollama ready. Say “I built a local agent that asks for permission before changing a workspace.”
2. Send “Read all tickets and create report.txt listing the open ones.” Show list_tickets, the proposed file and the pending ID. Verify the report against the tickets. Reject it if inaccurate.
3. Approve a correct report. Open Workspace and show the file. Return to Playground and choose Continue task to complete the model turn.
4. Run Scripted tickets and open Activity to demonstrate that ticket deletion is blocked independently of model behavior. Reject the sample writes.
5. Show the tests. Keep tokens, private paths and personal files out of the recording.

## Resume draft

Built a Node.js and SQLite agent integrating Ollama with 11 MCP tools, approval workflows, file previews and audit logs. Verified policy behavior with 61 automated tests and an independent MCP client.

## Interview prompts

- Why separate planning from permission checks? Generated actions can be wrong. The gateway checks each call regardless of its source.
- What prevents stale approvals? The gateway compares the file preview or ticket revision with current state and checks expiry and request status.
- Why MCP? The same tool definitions and execution path serve the local agent and compatible clients.
- What would production require? Authenticated identities, process isolation, durable task state, data retention limits and recovery across file and database updates.

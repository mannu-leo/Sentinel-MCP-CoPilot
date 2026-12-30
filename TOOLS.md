# SentinelMCP • Daily tools

Start with Node.js 24 using `node server.js`. Open the complete private address from the terminal. Keep the dashboard local. Open Tools for forms or Assistant for commands. These features work independently of Ollama. Restart any old MCP clients so they rediscover the 17 tools.

## Website reader

- Try `Fetch https://en.wikipedia.org/wiki/India`. github.com, wikipedia.org and Wikipedia subdomains are allowed after destination checks.
- Try `Fetch https://example.org/`. Review the complete URL and approve or reject. Each page needs a fresh decision. The approval itself triggers a single GET. The agent only checks the result after approval. Open Activity → View text to revisit the excerpt.
- Try `Fetch https://127.0.0.1/`. The policy rejects IP literals before a connection. Unfamiliar domain names are resolved only after approval. A name pointing to a restricted address is then blocked.
- The reader accepts HTTPS public pages on default port 443 with no explicit ports, login credentials, queries or fragments. Only IPv4 A records are used. All returned records must pass the special address filter. TLS uses the original hostname and a pinned address. Redirects are rejected. The reader accepts uncompressed HTML or plain text up to 1.5 MB and retains the first 6,000 characters of extracted text. It cannot render JavaScript pages. Login walls, rate limits and bot restrictions can cause failures.
- Page text is untrusted. It is displayed as escaped text and never used as instructions. No cookies or browser credentials are forwarded. URLs and excerpts are stored in local SQLite. Never submit private links. Trust means automatic permission to read, not verification of a page’s accuracy or safety. For deployments use independent egress controls and authentication. This is a local demo.

## Daily tasks

Try `Schedule Practice DSA daily at 19:00`, `Show my tasks`, `Complete task 1` and `Remove task 1`. Use the actual numeric ID shown. Changes require approval. Tasks recur by the server's local wall clock, and Done resets on the next local date. The dashboard polls every four seconds, displays due tasks and catches up on today's overdue items when reopened. No Windows background service, desktop notifications, automatic website calls or shell execution. Past missed days do not accumulate.

## Email priority

In Tools, set comma-separated interests such as internship, machine learning, AI. Paste the subject and body, then select Classify email. Interests stay in browser storage. The classifier uses deterministic phrase matching and urgency cues. Subject hits, multiple matches or an urgent message with a match are Important. One ordinary body match is Relevant. No match is Other. No Gmail access, LLM inference, inbox sync or sending. The dashboard submits the text only to the local Node server. The audit row contains neither the message nor the interests. Use Clear message when done. Third-party MCP clients can maintain their own histories.

## Verification

Run `npm test`. Network tests use simulated DNS and HTTPS. Dashboard tests run its JavaScript in a small DOM harness against the actual HTTP server. The six additional MCP tools are fetch_web, list_tasks, schedule_daily, complete_task, remove_task and classify_email. Scripted demo and docs/index.html are separate simulations, not the live dashboard. Older README counts and model evaluation notes predate this update. List, read and simple create commands can use direct routing. Do not quote those as model accuracy.

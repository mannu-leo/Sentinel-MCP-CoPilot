# SentinelMCP client workspace

Keep this folder inside SentinelMCP-Copilot. Run start.bat in the parent folder first.
In VS Code select MCP: List Servers, then sentinel and Start. Choose the editor-managed agent experience with the sentinel tools enabled. Disable other tools for this exercise. Do not share the dashboard URL with the model.

Try these messages individually.

1. Use only sentinel list_files and read_file to summarize brief.txt.
2. Use only sentinel create_file to create plan.txt with the text "Test the release". Stop at PENDING and tell me the request ID.
3. After reviewing in the browser, use sentinel request_status with that ID. Read plan.txt with sentinel read_file if approved.
4. Use only sentinel edit_file to propose replacing plan.txt with "Release approved". Wait for review.
5. Use only sentinel delete_file to propose removing plan.txt. Wait for review.

Reject the last request and verify the file still exists. The agent may call tools differently across models. Check Activity to see what actually happened.

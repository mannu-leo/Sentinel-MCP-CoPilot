# Try Sentinel from Copilot

Start a Copilot agent chat. Review the local sentinel server before trusting it. For this test enable only the sentinel tools. Do not paste your operator link or private data into chat.

## First prompt

Use only the sentinel MCP tools. Read brief.txt with read_file and list the tickets with list_tickets. Write a short checklist based on those results. Use create_file to propose saving it as sprint-review.md. Stop at PENDING and tell me the request ID. If any tool is missing, stop. Do not use terminal or editor tools.

## Operator step

Look in the dashboard for the request with the same ID and filename. Inspect the requested contents. Approve only if they are correct. Rejecting leaves the file absent. The file is in the parent project's sandbox directory, outside this chat folder.

## Follow-up prompt

Use sentinel request_status with the request ID you just received. Only if approved, use sentinel read_file to verify sprint-review.md and show its contents.

For another run, choose a fresh filename or request an edit instead of creating a duplicate.

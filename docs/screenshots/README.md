# SentinelMCP in action

## Review a proposed file change

When asked to create `developer.txt`, Sentinel shows the filename, proposed contents and expiry time. The operator can approve or reject the request directly in chat.

![Approval card for an empty developer.txt file with Approve and Reject controls](approval.webp)

## Check daily tasks

“Show my tasks” returns three scheduled items with completion controls. The side panel shows the connected local model, `llama3.2:3b`.

![Scheduled tasks alongside the connected Ollama model and example prompts](tasks.webp)

## Monitor tool calls

The dashboard shows the review queue and recent decisions. In this session, the gateway recorded 76 calls, including 47 auto-allowed and 9 blocked.

![Approval center with an empty queue and recent activity](dashboard.webp)

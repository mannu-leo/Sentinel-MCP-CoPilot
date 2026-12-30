<div align="center">

# 🛡️ Sentinel MCP CoPilot

### AI Agent with Human-in-the-Loop Tool Execution

An AI-powered assistant that connects language models with real-world tools through the Model Context Protocol (MCP), with policy-based execution, human approvals and real-time monitoring.

![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Ollama](https://img.shields.io/badge/Ollama-000000?style=for-the-badge&logo=ollama&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white)
![Gmail](https://img.shields.io/badge/Gmail_API-EA4335?style=for-the-badge&logo=gmail&logoColor=white)
![MCP](https://img.shields.io/badge/MCP-Protocol-6366F1?style=for-the-badge)

![Status](https://img.shields.io/badge/Status-In%20Development-orange)
![Platform](https://img.shields.io/badge/Platform-Local--First-blue)
![GitHub last commit](https://img.shields.io/github/last-commit/mannu-leo/Sentinel-MCP-CoPilot)
![GitHub repo size](https://img.shields.io/github/repo-size/mannu-leo/Sentinel-MCP-CoPilot)
## 📸 Project Preview

### Control Dashboard

Monitor tool executions, approval requests and gateway activity.

![Dashboard](docs/screenshots/dashboard.webp)

### Human-in-the-Loop Approval

Review proposed file changes before allowing the AI agent
to execute them.

![Approval](docs/screenshots/approval.webp)

### AI Assistant & Task Management

Interact with a locally running Llama 3.2 model and manage
daily tasks through natural language.

![Assistant](docs/screenshots/tasks.webp)

[Overview](#overview) •
[Features](#features) •
[Architecture](#system-architecture) •
[Installation](#installation) •
[Usage](#example-prompts) •
[Roadmap](#roadmap)

</div>

---

## Overview

Sentinel MCP CoPilot is a local-first AI agent designed to perform
everyday tasks through structured tool calls while keeping users
in control of sensitive operations.

The agent interprets natural language instructions, selects tools
and submits requests to a policy-based execution gateway.

Depending on the requested operation, the gateway can allow execution,
request human approval or block the action.

The project explores agentic AI, MCP integration, tool orchestration
and human-in-the-loop AI systems.

## The Problem

AI agents with direct access to external tools can introduce risks
such as:

- Unintended file modifications
- Destructive operations
- Unrestricted access to external websites
- Incorrect tool selection
- Limited visibility into agent actions

Sentinel addresses these risks by introducing an execution gateway
between the AI agent and its tools.

## Features

| Feature | Description |
|---------|-------------|
| AI Agent | Natural language task interpretation using Ollama |
| MCP Server | Custom Model Context Protocol integration |
| Human-in-the-Loop | Manual approval for sensitive operations |
| Policy Engine | ALLOW, ASK and BLOCK execution decisions |
| File Management | Create, read, edit and manage sandboxed files |
| Gmail Integration | Retrieve and classify emails |
| Web Reader | Retrieve website content with domain restrictions |
| Task Management | Create, schedule and manage daily tasks |
| Ticket Management | Create, retrieve and update support tickets |
| Web Summarization | Generate and save website summaries |
| Activity Monitoring | Inspect tool requests and execution results |
| GitHub Copilot | MCP-based integration with VS Code Copilot |
| Local Storage | SQLite-backed application state |

---

## System Architecture

```mermaid
flowchart TD

    U[User] --> D[Agent Dashboard]
    U --> C[VS Code Copilot]

    D --> A[AI Agent]
    A --> L[Ollama LLM]
    L --> P[Task Planner]

    C --> M[MCP Server]

    P --> G[Execution Gateway]
    M --> G

    G --> S{Policy Engine}

    S -->|ALLOW| E[Tool Execution]
    S -->|ASK| H[Human Approval]
    S -->|BLOCK| B[Request Rejected]

    H -->|Approved| E
    H -->|Rejected| B

    E --> F[File Tools]
    E --> W[Web Reader]
    E --> GM[Gmail API]
    E --> T[Task Manager]
    E --> K[Ticket Manager]

    G --> DB[(SQLite)]
    G --> R[Activity Dashboard]

    style G fill:#2563eb,color:#fff
    style S fill:#7c3aed,color:#fff
    style E fill:#16a34a,color:#fff
    style H fill:#d97706,color:#fff
    style B fill:#dc2626,color:#fff
```

*Conceptual architecture showing the main components and execution flow.*

---

## How It Works

1. The user submits a natural language instruction.
2. The AI model interprets the request.
3. The planner proposes a tool and its arguments.
4. The execution gateway validates the request.
5. The policy engine determines whether the action is permitted.
6. Sensitive operations wait for human approval.
7. The tool executes if authorized.
8. The result is returned to the user and displayed in the dashboard.

## Human-in-the-Loop Approval

```mermaid
sequenceDiagram
    participant U as User
    participant A as AI Agent
    participant G as Gateway
    participant T as File Tool

    U->>A: Create a file named notes.txt
    A->>G: create_file request
    G->>G: Validate arguments and policy
    G-->>U: Request approval

    alt User approves
        U->>G: Approve
        G->>T: Execute operation
        T-->>G: File created
        G-->>U: Execution successful
    else User rejects
        U->>G: Reject
        G-->>U: Operation cancelled
    end
```

---

## Execution Policies

The gateway uses three primary execution decisions.

| Decision | Behaviour | Example |
|----------|-----------|---------|
| 🟢 ALLOW | Execute immediately | List files |
| 🟡 ASK | Wait for human authorization | Create or edit a file |
| 🔴 BLOCK | Reject the operation | Access a restricted network address |

### Example Policy Decisions

| Operation | Expected Policy |
|-----------|-----------------|
| List files | ALLOW |
| Read a permitted file | ALLOW |
| Create a file | ASK |
| Edit an existing file | ASK |
| List tickets | ALLOW |
| Delete a protected ticket | BLOCK |
| Fetch a trusted website | ALLOW |
| Fetch an unknown domain | ASK |
| Access a restricted local address | BLOCK |

Actual decisions depend on the configured policies and request arguments.

---

## Technology Stack

| Layer | Technology |
|-------|------------|
| Backend | Node.js |
| Programming Language | JavaScript |
| AI Inference | Ollama |
| Agent Planning | Custom JavaScript Planner |
| Tool Integration | Model Context Protocol |
| Communication | JSON-RPC, HTTP, stdio |
| Database | SQLite |
| Frontend | HTML, CSS, JavaScript |
| Email Integration | Gmail API, OAuth 2.0 |
| Testing | Node.js Test Runner |
| CI | GitHub Actions |
| IDE Integration | VS Code, GitHub Copilot |

---

## Installation

### Prerequisites

- Node.js 24 or later
- Git
- Ollama for local AI inference
- VS Code with GitHub Copilot for optional MCP integration

### 1. Clone the repository

```bash
git clone https://github.com/mannu-leo/Sentinel-MCP-CoPilot.git
```

```bash
cd Sentinel-MCP-CoPilot
```

### 2. Install dependencies

```bash
npm install
```

### 3. Set up Ollama

Download Ollama from https://ollama.com

Pull a compatible model. For example:

```bash
ollama pull llama3.2:3b
```

Ensure the Ollama service is running.

```bash
ollama serve
```

Skip this command if Ollama is already running.

### 4. Start the application

```bash
node server.js
```

Open the local dashboard using the URL displayed in your terminal.

For the configuration using port 3000:

```text
http://localhost:3000
```

---

## Example Prompts

### File Management

```text
Create a file named project.txt
```

```text
List all available files.
```

```text
Read the contents of project.txt.
```

### Web Retrieval

```text
Fetch https://en.wikipedia.org/wiki/Artificial_intelligence
```

```text
Summarize the website and save it in summary.txt.
```

### Gmail Assistant

```text
Check my recent emails.
```

```text
Identify important emails in my inbox.
```

### Task Management

```text
Create a task to complete my DSA assignment tomorrow.
```

```text
Show my scheduled tasks.
```

### Ticket Management

```text
Show all available tickets.
```

```text
Change ticket 2 to Closed.
```

These prompts illustrate intended workflows. Tool selection and
multi-step execution may vary depending on the local language model.

---

## Gmail Integration

Sentinel supports Gmail integration through the Gmail API.

### Configuration

1. Create a project in Google Cloud Console.
2. Enable the Gmail API.
3. Configure the OAuth consent screen.
4. Create OAuth client credentials.
5. Download the credentials JSON file.
6. Configure the local credential location expected by `gmail.cjs`.
7. Complete the application's authorization flow.

Each user should authorize access to their own Gmail account.

> [!WARNING]
> Never commit OAuth credentials, access tokens, refresh tokens
> or private email data to the repository.

---

## MCP and GitHub Copilot Integration

Sentinel provides an MCP server that exposes tools to compatible
MCP clients.

Example VS Code MCP configuration:

```json
{
  "servers": {
    "sentinel-mcp": {
      "type": "stdio",
      "command": "node",
      "args": [
        "${workspaceFolder}/mcp.js",
        "--copilot"
      ]
    }
  }
}
```

### Connecting to VS Code

1. Open the repository root in VS Code.
2. Start the application server.
3. Configure the MCP server in `.vscode/mcp.json`.
4. Open the command palette using `Ctrl + Shift + P`.
5. Select `MCP: List Servers`.
6. Start the Sentinel MCP server.
7. Open Copilot Chat in Agent Mode.
8. Enable the required tools.

---

## Project Structure

| File / Directory | Responsibility |
|------------------|----------------|
| `agent.js` | Agent execution and orchestration |
| `planner.js` | Natural language task planning |
| `gateway.js` | Request validation and execution policies |
| `mcp.js` | MCP server implementation |
| `server.js` | Application server and API endpoints |
| `files.js` | File management tools |
| `gmail.cjs` | Gmail integration |
| `web-reader.js` | Website retrieval |
| `summary.cjs` | Content summarization |
| `productivity.js` | Task and productivity tools |
| `sentinel-core/` | Core application logic |
| `index.html` | Interactive dashboard |
| `evaluate.js` | AI agent evaluation |
| `benchmark.js` | Benchmarking utilities |
| `client/` | MCP client configuration |
| `docs/` | Documentation and benchmark data |
| `.github/workflows/` | Continuous integration |
| `TOOLS.md` | Tool documentation |

---

## Testing and Evaluation

### Run automated tests

```bash
npm test
```

### Run benchmarks

```bash
node benchmark.js
```

### Evaluate AI agent behaviour

```bash
node evaluate.js
```

### Testing Areas

- Tool argument validation
- File operation approval
- Unauthorized operation rejection
- File overwrite prevention
- HTTP endpoint behaviour
- Web retrieval restrictions
- Productivity tools
- Agent tool selection
- Multi-step execution

### Evaluation Metrics

The evaluation framework distinguishes between:

| Metric | Purpose |
|--------|---------|
| Tool Selection Accuracy | Whether the correct tool was selected |
| Argument Accuracy | Whether the correct parameters were generated |
| Workflow Completion | Whether the expected execution flow was completed |
| Execution Latency | Time required to process an operation |

Agent evaluation is separate from deterministic application tests.

---

## Security Considerations

- Human approval for sensitive operations
- Policy-based tool execution
- Restricted file workspace
- Request argument validation
- Domain-based web access controls
- Local credential management
- Execution history and activity monitoring

> [!IMPORTANT]
> Sentinel is an experimental project intended for local development
> and demonstration. Its security controls have not undergone an
> independent security audit. Review tool permissions before connecting
> sensitive accounts or data.

---

## Current Limitations

- Local model performance depends on available hardware.
- Natural language tool selection can produce incorrect actions.
- Multi-step workflows may require manual intervention.
- Repeated tool calls can interrupt task completion.
- Gmail integration requires individual OAuth configuration.
- General conversational memory is not yet implemented.

---

## Roadmap

- [x] Custom AI agent
- [x] MCP server integration
- [x] Human-in-the-loop approval system
- [x] Policy-based execution gateway
- [x] File management tools
- [x] Gmail integration
- [x] Website retrieval and summarization
- [x] Task scheduling
- [x] SQLite persistence
- [x] GitHub Copilot integration
- [ ] Improve agent tool selection accuracy
- [ ] Improve multi-step task reliability
- [ ] Conversational memory
- [ ] Multi-model support
- [ ] Desktop notifications
- [ ] Docker deployment
- [ ] Expanded evaluation dataset

---

## Documentation

- [Available Tools](TOOLS.md)
- [Copilot Setup](copilot/START.md)
- [Client Demo](client/DEMO.md)
- [Verification](docs/verification.md)
- [Benchmark Data](docs/benchmark.json)

---

## Author

**Manas**

B.Tech Computer Science and Engineering  
Graphic Era Hill University

[![GitHub](https://img.shields.io/badge/GitHub-mannu--leo-181717?style=for-the-badge&logo=github)](https://github.com/mannu-leo)

---

<div align="center">

Built with Node.js, Ollama and the Model Context Protocol.

⭐ Star the repository if you find this project useful.

</div>
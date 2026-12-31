# reevesagents-win

> Want to support us? For sponsorship inquiries: **[founders@eschatialabs.com](mailto:founders@eschatialabs.com?subject=Sponsorship%20inquiry%3A%20ReevesAgents)**.

MCP-only, ConPTY-driven agent control for **native Windows**. It lets one AI CLI (Claude Code, Codex CLI, Kimi Code, Qwen Code, Antigravity CLI, Hermes, Gemini CLI, Kiro CLI, GitHub Copilot CLI, Grok Build, or OpenCode CLI) spawn and drive other AI CLIs over MCP, with no tmux and no WSL.

It is the native-Windows sibling of [`reevesagents`](https://www.npmjs.com/package/reevesagents), the tmux-based manager for macOS, Linux, and WSL. Same idea, Windows-native runtime: each agent runs as a provider CLI in its own ConPTY pseudo-console, hosted by the MCP server for the session.

## Install

```
npm install -g reevesagents-win
```

Needs Node 22.12+ and at least one provider CLI installed and signed in.

## Use it

Connect it to a host CLI (or attach every detected host at once with bare `attach`), then that CLI gains the tools to spawn and steer other agents:

```
reevesagents-win attach       # attach all detected hosts
reevesagents-win attach cc    # or codex, kimi, qwen, agy, hermes, gemini, kiro, copilot, grok, opencode
```

For `opencode` (OpenCode CLI), `reevesagents-win` probes the installed binary and uses OpenCode's non-interactive `mcp add`, `mcp list`, and `mcp remove` commands automatically when supported (both with `reevesagents-win attach opencode` and bare `reevesagents-win attach`). On older OpenCode versions where `mcp add` only prompts interactively, configure it manually in OpenCode by adding a stdio MCP server named `reevesagents-win` that runs `reevesagents-win mcp`. On OpenCode builds without `mcp remove`, remove the `reevesagents-win` entry from OpenCode's MCP configuration manually when detaching.

Start a new session of the host CLI so it loads the tools, then ask the agent to spawn and drive others. Check your setup any time:

```
reevesagents-win doctor
reevesagents-win setup
```

## Tools

A focused drive loop over MCP: `list_providers`, `spawn`, `read`, `send_text`, `send_key`, `interrupt`, `kill`, `stop`, `list`, `list_hosts`, `attach_host`, `detach_host`, `doctor`, plus a getting-started guide resource and connect-time instructions.

## How it differs from reevesagents

- No tmux. Agents run in ConPTY consoles hosted by the MCP server, so they live for the session (close the host CLI session and they stop).
- MCP only. No TUI or web UI; it is meant to be driven by a host CLI.

Apache-2.0.

<div align="center">

# RELAY

### A compact, safe message dialect for internal agent swarms

**Fast on the wire. Cheap in tokens. Explicit at the boundary.**

[![Protocol](https://img.shields.io/badge/protocol-v1-22d3ee?style=for-the-badge)](./docs/protocol.md)
[![Status](https://img.shields.io/badge/status-design%20ready-a78bfa?style=for-the-badge)](#status)
[![n8n](https://img.shields.io/badge/n8n-ready-f97316?style=for-the-badge&logo=n8n&logoColor=white)](./n8n)
[![License](https://img.shields.io/badge/license-MIT-10b981?style=for-the-badge)](./LICENSE)

</div>

---

## What RELAY is

RELAY is a small, versioned communication layer for a known group of specialist agents working inside the same automation environment. It is deliberately narrower than a cross-vendor interoperability standard: its job is to make internal messages **predictable, inexpensive, observable, and safe to fail**.

A message has one fixed envelope:

```text
v|FROM|TO|INTENT|REF|PAYLOAD
```

A real request might look like this:

```text
1|SC|CP|REQ|482|L:4471,S:82,ACT:CALL
```

That means: protocol version 1; **SCOUT** is asking **COLDPEN** to process thread `482`; the lead is `4471`, the score is `82`, and the requested action is a call.

## Why it exists

JSON is excellent when messages cross system boundaries and fields must be self-describing. Within a known n8n swarm, however, repeated key names and prose can add cost without adding meaning. RELAY keeps the shared vocabulary in a versioned codebook and keeps the wire message compact.

> RELAY optimizes the internal operating loop. It does not attempt to replace broad interoperability protocols such as A2A.

| Design goal | RELAY decision |
|---|---|
| **Token efficiency** | Positional envelope, short agent codes, short intent codes, and compact key-value payloads. |
| **Stable parsing** | Every message begins with a version and follows the same six-part envelope. |
| **Shared meaning** | The codebook is a first-class artifact that can live in an n8n Data Table. |
| **Auditability** | HERALD translates compact wire messages into readable operational records. |
| **Safe failure** | Unknown versions, agents, intents, or malformed payloads produce `ESC`; agents never guess. |
| **Human control** | Escalation is part of the protocol rather than an afterthought in a dashboard. |

## Architecture

![RELAY internal agent swarm architecture](./assets/relay-architecture.png)

The reference swarm uses six roles:

| Code | Agent | Responsibility |
|---|---|---|
| `SC` | **SCOUT** | Finds and submits new work. |
| `QL` | **QUALIFIER** | Scores, classifies, and enriches work. |
| `CP` | **COLDPEN** | Produces outreach or task-specific drafts. |
| `SH` | **SHEPHERD** | Coordinates state transitions and follow-up actions. |
| `LG` | **LEDGER** | Records durable state, outcomes, and audit references. |
| `HR` | **HERALD** | Translates RELAY into readable logs, dashboards, and alerts. |

## Protocol at a glance

The complete normative definition is in [`docs/protocol.md`](./docs/protocol.md). The live symbol table is in [`codebook/relay-codebook.json`](./codebook/relay-codebook.json).

| Field | Meaning | Example |
|---|---|---|
| `v` | Protocol version | `1` |
| `FROM` | Sending agent code | `SC` |
| `TO` | Receiving agent code | `CP` |
| `INTENT` | Message purpose | `REQ` |
| `REF` | Thread, task, or correlation reference | `482` |
| `PAYLOAD` | Comma-separated compact fields | `L:4471,S:82,ACT:CALL` |

Supported intents in version 1 are `REQ`, `INF`, `QRY`, `ACK`, `ERR`, and `ESC`. The reserved escalation intent is intentionally simple: if an agent cannot safely interpret a message, it sends an `ESC` with a human-readable reason in the payload and stops processing that message.

## Repository contents

| Path | Purpose |
|---|---|
| [`docs/protocol.md`](./docs/protocol.md) | Normative envelope, parsing, validation, and failure behavior. |
| [`codebook/relay-codebook.json`](./codebook/relay-codebook.json) | Versioned agent, intent, domain, and payload symbol table. |
| [`examples/messages.md`](./examples/messages.md) | Valid requests, acknowledgements, results, queries, and escalations. |
| [`n8n/relay-encode.json`](./n8n/relay-encode.json) | Importable n8n Code node logic for encoding a message. |
| [`n8n/relay-encode-decode.json`](./n8n/relay-encode-decode.json) | Importable n8n Code node workflow for encoding and decoding messages. |
| [`tests/relay-test-suite.js`](./tests/relay-test-suite.js) | Dependency-free 12-case validation suite for round trips, malformed input, and safe escalation. |
| [`docs/testing.md`](./docs/testing.md) | Local and n8n test instructions with expected outputs. |
| [`assets/relay-architecture.mmd`](./assets/relay-architecture.mmd) | Editable Mermaid source for the architecture visual. |

## n8n integration pattern

The recommended build order is intentionally small:

1. Store the codebook in an n8n Data Table and give it a version.
2. Make every sending workflow call the shared encoder before dispatch.
3. Make every receiving workflow call the shared decoder before business logic.
4. Route decoded `ESC` messages to HERALD and a human review queue.
5. Persist both the compact wire message and HERALD’s readable translation.

The JSON file under [`n8n/`](./n8n) is a starter Code node workflow. The repository also includes a local test suite at [`tests/relay-test-suite.js`](./tests/relay-test-suite.js), which can be run with `node tests/relay-test-suite.js` and is designed to be adapted alongside the operator’s Data Table schema rather than treated as a hidden hardcoded standard.

## Status

RELAY is **design-ready** and intended for iterative implementation in n8n. The v1 contract favors a small vocabulary and conservative behavior over feature breadth. New symbols should be added through a codebook revision, and envelope changes require a protocol version increment.

## Contributing

Contributions should preserve the core properties of the protocol: compactness, explicit versioning, deterministic validation, readable translation, and safe escalation. Proposed changes should include an updated example and a statement about backward compatibility.

## License

RELAY is released under the MIT License. See [`LICENSE`](./LICENSE).

## References

[1]: https://a2a-protocol.org/latest/ "Agent2Agent Protocol"


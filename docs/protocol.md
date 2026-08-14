# RELAY Protocol Specification

**Status:** Design-ready  
**Version:** `1`  
**Scope:** Internal communication between known agents in an n8n automation swarm

## 1. Message envelope

Every RELAY message has exactly six pipe-delimited fields:

```text
VERSION|FROM|TO|INTENT|REF|PAYLOAD
```

The first five fields are positional and mandatory. `PAYLOAD` may be empty for intents such as `ACK`, but the delimiter must remain present.

| Field | Constraints |
|---|---|
| `VERSION` | A positive integer supported by the receiving agent. |
| `FROM` | An agent code in the active codebook. |
| `TO` | An agent code in the active codebook, or `HR` for HERALD escalation. |
| `INTENT` | A supported intent code in the active codebook. |
| `REF` | A non-empty correlation reference containing letters, digits, `_`, or `-`. |
| `PAYLOAD` | Zero or more comma-separated `KEY:VALUE` pairs. Values must not contain unescaped `|` or `,`. |

A valid example is:

```text
1|SC|CP|REQ|482|L:4471,S:82,ACT:CALL
```

## 2. Intent semantics

| Intent | Meaning | Expected behavior |
|---|---|---|
| `REQ` | Request work | Receiver validates, accepts, rejects, or escalates the request. |
| `INF` | Information or result | Receiver records the information and may acknowledge it. |
| `QRY` | Query state | Receiver returns a correlated `INF` or `ERR`. |
| `ACK` | Accepted or received | Sender may mark the message delivered. |
| `ERR` | Processing failure | Sender or receiver records the failure and may retry according to policy. |
| `ESC` | Human escalation | Processing stops and the message is routed to HERALD and human review. |

## 3. Payload rules

Payloads use short keys from the codebook. Keys are uppercase ASCII symbols. Values are either enum codes, bounded identifiers, integers, percentages, or short strings permitted by the relevant domain definition.

```text
L:4471,S:82,ACT:CALL
```

The example contains a lead identifier, a score, and an action. A payload should carry only information needed by the receiver and the audit trail. Prose belongs in HERALD’s translated record, not in the compact wire message.

## 4. Validation sequence

A decoder MUST validate in this order:

1. Confirm that the message is a string and contains exactly five pipe separators.
2. Confirm that the version is supported.
3. Confirm that `FROM`, `TO`, and `INTENT` exist in the active codebook.
4. Confirm that `REF` is present and syntactically valid.
5. Split the payload on commas and validate each key and value against the codebook.
6. Confirm that the intent is allowed for the sender and receiver pair.
7. Return a normalized decoded object without mutating the original wire message.

If any validation step fails, the decoder MUST NOT infer intent from context. It emits an escalation result with `ESC`, preserves the original message, and provides a short failure code for HERALD.

## 5. Safe escalation

An escalation has the same envelope shape:

```text
1|CP|HR|ESC|482|E:UNKNOWN_INTENT,RAW:...
```

Implementations should preserve the original raw message in a separate audit field when the payload cannot safely contain it. The human-facing translation should state what failed, which agent encountered it, which correlation reference was affected, and what decision is required.

## 6. Codebook versioning

The codebook is a shared runtime dependency. It should be stored in an n8n Data Table or equivalent versioned store with:

| Property | Example |
|---|---|
| `codebook_version` | `1.0.0` |
| `protocol_version` | `1` |
| `status` | `active` |
| `effective_at` | ISO 8601 timestamp |
| `symbols` | Agent, intent, domain, and payload definitions |

Adding a new symbol is backward-compatible when old agents can safely ignore it. Changing the meaning of an existing symbol or changing envelope structure requires a new protocol version.

## 7. Delivery and retries

RELAY defines message meaning, not transport guarantees. An n8n implementation should attach a transport identifier and persistence record outside the compact message. Retries must be idempotent by `(FROM, TO, INTENT, REF, transport_id)` or by a workflow-specific idempotency key.

A receiver may return `ACK` before or after durable work begins, but the workflow must document which behavior applies. `ACK` means accepted or received; it does not necessarily mean completed.

## 8. Non-goals

RELAY does not define cross-organization discovery, identity federation, transport negotiation, billing, or general-purpose remote procedure calls. Those concerns belong at a broader integration boundary. RELAY is intentionally a local dialect for a known swarm and a known operator.

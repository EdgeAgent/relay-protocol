# RELAY Test Suite

The test suite is a dependency-free Node.js script that mirrors the v1 contract implemented by the n8n starter workflow. It covers both successful round trips and fail-closed validation behavior.

## Run locally

From the repository root:

```bash
node tests/relay-test-suite.js
```

A successful run prints one `PASS` line per case and ends with:

```text
12/12 RELAY tests passed.
```

The suite exits with status `1` if any assertion fails, which makes it suitable for CI or a pre-commit check.

## Coverage

| Category | Cases |
|---|---:|
| Valid encode/decode round trips | 3 |
| Encoder sanitization | 1 |
| Missing required encoder field | 1 |
| Unknown version, agent, or intent | 3 |
| Malformed envelope or reference | 2 |
| Invalid payload and empty wire input | 2 |
| **Total** | **12** |

## Testing inside n8n

Import [`n8n/relay-encode-decode.json`](../n8n/relay-encode-decode.json), then pass one test input at a time into the **RELAY Encode** node. The output field `relay_wire` becomes the input to **RELAY Decode**. Valid cases should return `relay_valid: true`; invalid cases should return `relay_valid: false` and `relay_intent: ESC`.

A useful n8n test input is:

```json
{
  "version": 1,
  "from": "SC",
  "to": "CP",
  "intent": "REQ",
  "ref": "482",
  "payload": {
    "L": 4471,
    "S": 82,
    "ACT": "CALL"
  }
}
```

The expected wire output is:

```text
1|SC|CP|REQ|482|L:4471,S:82,ACT:CALL
```

The test suite is intentionally kept separate from the n8n workflow so that the same contract can be checked in a local shell, CI, or a deployment pipeline without requiring an active n8n instance.

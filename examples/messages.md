# RELAY Message Examples

These examples use the v1 codebook and are intended for tests, documentation, and workflow fixtures.

## Request work

```text
1|SC|CP|REQ|482|L:4471,S:82,ACT:CALL
```

SCOUT asks COLDPEN to prepare the next action for lead `4471`.

## Acknowledge receipt

```text
1|CP|SC|ACK|482|ST:DRAFTED
```

COLDPEN confirms that the request was accepted and the draft stage is recorded.

## Return a result

```text
1|CP|SH|INF|482|L:4471,ST:DRAFTED,ACT:CALL
```

COLDPEN informs SHEPHERD that the lead is drafted and ready for follow-up coordination.

## Query state

```text
1|SH|LG|QRY|482|L:4471
```

SHEPHERD asks LEDGER for the durable state of the lead.

## Return state

```text
1|LG|SH|INF|482|L:4471,ST:FOLLOWUP,S:82
```

LEDGER returns the current stage and score.

## Processing error

```text
1|CP|SH|ERR|482|E:INVALID_PAYLOAD,MSG:missing_action
```

COLDPEN cannot process the request because a required action is missing.

## Safe escalation

```text
1|CP|HR|ESC|482|E:UNKNOWN_INTENT,MSG:human_review_required
```

COLDPEN encountered an intent it does not understand. It stops processing and routes the issue to HERALD.

## Anti-pattern: prose on the wire

Avoid sending this inside the compact channel:

```text
Please call the lead because the score looks good and the previous email was opened.
```

That information can be represented with a codebook-backed payload and expanded by HERALD in the audit layer:

```text
1|SC|CP|REQ|482|L:4471,S:82,ACT:CALL
```

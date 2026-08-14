#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');

const AGENTS = new Set(['SC', 'QL', 'CP', 'SH', 'LG', 'HR']);
const INTENTS = new Set(['REQ', 'INF', 'QRY', 'ACK', 'ERR', 'ESC']);

function encode(input) {
  for (const key of ['version', 'from', 'to', 'intent', 'ref']) {
    if (input[key] === undefined || input[key] === null || input[key] === '') {
      throw new Error(`RELAY_MISSING_${key.toUpperCase()}`);
    }
  }

  const payload = input.payload ?? {};
  const payloadText = Object.entries(payload)
    .map(([key, value]) => `${key}:${String(value).replaceAll(',', ';').replaceAll('|', '/')}`)
    .join(',');

  return [input.version, input.from, input.to, input.intent, input.ref, payloadText].join('|');
}

function decode(wire) {
  const raw = String(wire ?? '');
  const parts = raw.split('|');
  const fail = (code, message) => ({
    relay_valid: false,
    relay_intent: 'ESC',
    relay_error: code,
    relay_message: message,
    relay_raw: raw,
  });

  if (parts.length !== 6) return fail('MALFORMED', 'expected_six_fields');

  const [version, from, to, intent, ref, payloadText] = parts;
  if (version !== '1') return fail('UNKNOWN_VERSION', version);
  if (!AGENTS.has(from) || !AGENTS.has(to)) return fail('UNKNOWN_AGENT', `${from}_${to}`);
  if (!INTENTS.has(intent)) return fail('UNKNOWN_INTENT', intent);
  if (!ref || !/^[A-Za-z0-9_-]+$/.test(ref)) return fail('MALFORMED', 'invalid_ref');

  const payload = {};
  if (payloadText) {
    for (const pair of payloadText.split(',')) {
      const [key, ...valueParts] = pair.split(':');
      const value = valueParts.join(':');
      if (!key || !value) return fail('INVALID_PAYLOAD', pair);
      payload[key] = value;
    }
  }

  return {
    relay_valid: true,
    relay_version: Number(version),
    relay_from: from,
    relay_to: to,
    relay_intent: intent,
    relay_ref: ref,
    relay_payload: payload,
    relay_raw: raw,
  };
}

function roundTrip(input, expected) {
  const wire = encode(input);
  const result = decode(wire);
  assert.equal(result.relay_valid, true, `${expected}: expected valid result`);
  assert.deepEqual(result.relay_payload, expected, `${JSON.stringify(expected)}: payload mismatch`);
  assert.equal(result.relay_from, input.from, `${expected}: sender mismatch`);
  assert.equal(result.relay_to, input.to, `${expected}: receiver mismatch`);
  assert.equal(result.relay_intent, input.intent, `${expected}: intent mismatch`);
  return wire;
}

const tests = [
  {
    name: 'valid request with lead score and action',
    run() {
      const wire = roundTrip(
        { version: 1, from: 'SC', to: 'CP', intent: 'REQ', ref: '482', payload: { L: 4471, S: 82, ACT: 'CALL' } },
        { L: '4471', S: '82', ACT: 'CALL' },
      );
      assert.equal(wire, '1|SC|CP|REQ|482|L:4471,S:82,ACT:CALL');
    },
  },
  {
    name: 'valid information result',
    run() {
      roundTrip(
        { version: 1, from: 'LG', to: 'SH', intent: 'INF', ref: '482', payload: { L: 4471, ST: 'FOLLOWUP', S: 82 } },
        { L: '4471', ST: 'FOLLOWUP', S: '82' },
      );
    },
  },
  {
    name: 'valid query with empty payload',
    run() {
      const wire = roundTrip(
        { version: 1, from: 'SH', to: 'LG', intent: 'QRY', ref: 'state_482', payload: {} },
        {},
      );
      assert.equal(wire, '1|SH|LG|QRY|state_482|');
    },
  },
  {
    name: 'encoder sanitizes comma and pipe characters',
    run() {
      const wire = encode({ version: 1, from: 'HR', to: 'SC', intent: 'INF', ref: 'audit-1', payload: { MSG: 'a,b|c' } });
      assert.equal(wire, '1|HR|SC|INF|audit-1|MSG:a;b/c');
    },
  },
  {
    name: 'missing required encoder field fails closed',
    run() {
      assert.throws(
        () => encode({ version: 1, from: 'SC', to: 'CP', intent: 'REQ', payload: {} }),
        /RELAY_MISSING_REF/,
      );
    },
  },
  {
    name: 'unknown protocol version escalates',
    run() {
      const result = decode('2|SC|CP|REQ|482|L:4471');
      assert.deepEqual(result, {
        relay_valid: false,
        relay_intent: 'ESC',
        relay_error: 'UNKNOWN_VERSION',
        relay_message: '2',
        relay_raw: '2|SC|CP|REQ|482|L:4471',
      });
    },
  },
  {
    name: 'unknown agent escalates',
    run() {
      const result = decode('1|XX|CP|REQ|482|L:4471');
      assert.equal(result.relay_error, 'UNKNOWN_AGENT');
      assert.equal(result.relay_intent, 'ESC');
    },
  },
  {
    name: 'unknown intent escalates',
    run() {
      const result = decode('1|SC|CP|SEND|482|L:4471');
      assert.equal(result.relay_error, 'UNKNOWN_INTENT');
      assert.equal(result.relay_intent, 'ESC');
    },
  },
  {
    name: 'malformed envelope escalates',
    run() {
      const result = decode('1|SC|CP|REQ|482');
      assert.equal(result.relay_error, 'MALFORMED');
      assert.equal(result.relay_message, 'expected_six_fields');
    },
  },
  {
    name: 'invalid reference escalates',
    run() {
      const result = decode('1|SC|CP|REQ|bad ref|L:4471');
      assert.equal(result.relay_error, 'MALFORMED');
      assert.equal(result.relay_message, 'invalid_ref');
    },
  },
  {
    name: 'invalid payload pair escalates',
    run() {
      const result = decode('1|SC|CP|REQ|482|L:4471,BROKEN');
      assert.equal(result.relay_error, 'INVALID_PAYLOAD');
      assert.equal(result.relay_message, 'BROKEN');
    },
  },
  {
    name: 'empty wire escalates',
    run() {
      const result = decode('');
      assert.equal(result.relay_error, 'MALFORMED');
      assert.equal(result.relay_intent, 'ESC');
    },
  },
];

let passed = 0;
for (const test of tests) {
  try {
    test.run();
    passed += 1;
    console.log(`PASS  ${test.name}`);
  } catch (error) {
    console.error(`FAIL  ${test.name}`);
    console.error(`      ${error.message}`);
    process.exitCode = 1;
  }
}

console.log(`\n${passed}/${tests.length} RELAY tests passed.`);
if (passed !== tests.length) process.exitCode = 1;

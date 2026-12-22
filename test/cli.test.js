import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs, renderHelp } from '../src/cli/args.js';

const BIN = path.resolve('bin/hookforge.js');

test('parseArgs parses command, positionals, long flags, and equals flags', () => {
  const parsed = parseArgs(['replay', 'evt_1', '--target=http://localhost:3000', '--retries', '4', '--json']);
  assert.equal(parsed.command, 'replay');
  assert.deepEqual(parsed.args, ['evt_1']);
  assert.equal(parsed.flags.target, 'http://localhost:3000');
  assert.equal(parsed.flags.retries, '4');
  assert.equal(parsed.flags.json, true);
  assert.match(renderHelp(), /HookForge v1\.0\.0/);
});

test('CLI doctor and fixture commands execute cleanly', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hookforge-cli-'));
  const storePath = path.join(tmpDir, 'events.jsonl');

  try {
    const doctorOut = execFileSync(process.execPath, [BIN, 'doctor', '--store', storePath], {
      encoding: 'utf8',
    });
    const doctor = JSON.parse(doctorOut);
    assert.equal(doctor.ok, true);
    assert.equal(doctor.capturedEvents, 0);

    const fixtureOut = execFileSync(process.execPath, [BIN, 'fixture', 'whatsapp'], {
      encoding: 'utf8',
    });
    const fixture = JSON.parse(fixtureOut);
    assert.equal(fixture.provider, 'whatsapp');
    assert.equal(fixture.body.object, 'whatsapp_business_account');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

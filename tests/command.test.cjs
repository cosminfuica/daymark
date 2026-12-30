const {test} = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');

function start(readyMs) {
  return spawnSync(process.execPath,[
    '--require',require.resolve('./slow-host.cjs'),require.resolve('../host/command.cjs'),'start'
  ],{encoding:'utf8',timeout:5000,env:{READY_MS:String(readyMs)}});
}

test('start waits through a slow macOS prompt even if readiness comes just before timeout',()=>{
  for (const ms of [25_000,59_999]) {
    const result = start(ms);
    assert.equal(result.status,0,`${ms} ms: ${result.stderr}`);
    assert.match(result.stdout,/http:\/\/100\.70\.80\.90:4387/);
    assert.equal(result.stderr.match(/macOS/g)?.length,1);
  }
});

test('start returns without a permission hint when the server is ready',()=>{
  const result = start(0);
  assert.equal(result.status,0,result.stderr);
  assert.equal(result.stderr,'');
});

test('start stops waiting if the server is still unavailable after a minute',()=>{
  const result = start(61_000);
  assert.equal(result.status,1,result.stderr);
  assert.match(result.stderr,/daymark status/);
  assert.match(result.stderr,/server\.log/);
  assert.equal(result.stdout,'');
});

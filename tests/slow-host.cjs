'use strict';

// Preload only in the CLI subprocess. Simulate a registered job before it listens.
const path = require('node:path');
const os = require('node:os');
const plist = path.join(os.homedir(),'Library/Application Support/Daymark/local.daymark.server.plist');
const ip = '100.70.80.90';
const ipURL = 'http://'+ip+':4387';
let elapsed = 0;
performance.now = () => elapsed;
require('node:timers/promises').setTimeout = async ms => { elapsed += ms; };
require('node:child_process').execFileSync = (command,args) => {
  if (command !== '/bin/launchctl' || args[0] !== 'print') { throw new Error('Unexpected command: '+command); }
  return `path = ${plist}\n${require.resolve('../host/server.cjs')}\npid = 123`;
};
require('../host/tailnet.cjs').network = async () => ({ip});
globalThis.fetch = async () => {
  if (elapsed < Number(process.env.READY_MS)) { throw new TypeError('Connection refused'); }
  return Response.json({app:'Daymark',pid:123,localURL:'http://127.0.0.1:4387',privateURL:ipURL,ipURL});
};

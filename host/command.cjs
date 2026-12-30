'use strict';

const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {setTimeout: delay} = require('node:timers/promises');
const {network} = require('./tailnet.cjs');

const port = 4387;
const label = 'local.daymark.server';
const domain = 'gui/'+process.getuid();
const target = domain+'/'+label;
const library = path.join(os.homedir(),'Library');
const dir = path.join(library,'Application Support','Daymark');
const plist = path.join(dir,label+'.plist');
const login = path.join(library,'LaunchAgents',label+'.plist');
const log = path.join(dir,'server.log');
const program = path.join(__dirname,'server.cjs');
const usage = `daymark start            Start in the background
daymark start --login    Also start at future macOS logins
daymark status           Show the addresses and login setting
daymark restart          Reload the app and preserve the login setting
daymark stop             Stop and turn off login startup. Keep your records.`;

function launch(...args) {
  return execFileSync('/bin/launchctl',args,{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:10_000});
}

function service() {
  let output;
  try { output = launch('print',target); }
  catch (error) {
    if (error.status === 113) { return null; }
    throw error;
  }
  const location = output.match(/^\s*path = (.+)$/m)?.[1];
  if (![plist,login].includes(location) || !output.includes(program)) {
    throw new Error('Another service uses '+label+'. It has been left alone.');
  }
  return {pid:Number(output.match(/^\s*pid = (\d+)$/m)?.[1])};
}

function atLogin() {
  if (!fs.lstatSync(login,{throwIfNoEntry:false})?.isSymbolicLink()) { return false; }
  return fs.readlinkSync(login) === plist;
}

function enableLogin() {
  if (atLogin()) { return; }
  fs.mkdirSync(path.dirname(login),{recursive:true});
  fs.symlinkSync(plist,login);
}

function writeConfig() {
  fs.mkdirSync(dir,{mode:0o700,recursive:true});
  const config = {
    Label:label,ProgramArguments:[process.argv0,program,path.join(dir,'book.sqlite'),String(port)],
    RunAtLoad:true,KeepAlive:true,ThrottleInterval:10,ProcessType:'Background',
    StandardErrorPath:log
  };
  const xml = execFileSync('/usr/bin/plutil',['-convert','xml1','-o','-','--','-'],{input:JSON.stringify(config)});
  const temporary = plist+'.'+process.pid+'.tmp';
  fs.writeFileSync(temporary,xml,{mode:0o600});
  fs.renameSync(temporary,plist);
}

async function addresses(job) {
  if (!job?.pid) { return null; }
  try {
    const response = await fetch('http://127.0.0.1:'+port+'/api/status',{signal:AbortSignal.timeout(1000)});
    const data = await response.json();
    return response.ok && data.app === 'Daymark' && data.pid === job.pid && data.privateURL ? data : null;
  } catch {
    // The listener may not be ready yet. Let start() retry the probe.
    return null;
  }
}

async function display(info) {
  console.log('Daymark is running on the Mac mini.');
  console.log('On this Mac             '+info.localURL+'/');
  const current = await network();
  if (info.ipURL !== 'http://'+current.ip+':'+port) { throw new Error('The Tailscale address changed. Run daymark restart.'); }
  const check = await fetch(info.ipURL+'/api/status',{signal:AbortSignal.timeout(6000)});
  if (!check.ok || (await check.json()).pid !== info.pid) {
    throw new Error('The private address did not respond as expected. Check Tailscale and run daymark restart.');
  }
  console.log('Your Tailscale devices  '+info.privateURL+'/');
  if (info.ipURL !== info.privateURL) { console.log('Private IP fallback     '+info.ipURL+'/'); }
  console.log(atLogin() ? 'Starts at login.' : 'Runs until you stop it or log out.');
}

async function stop() {
  if (!service()) { return; }
  launch('bootout',target);
  for (let i=0;i<50;i++) {
    if (!service()) { return; }
    await delay(100);
  }
  throw new Error('Still stopping. Check daymark status.');
}

async function start(persist) {
  if (!service()) {
    await network();
    writeConfig();
    launch('bootstrap',domain,plist);
  }
  const started = performance.now();
  let prompted = false;
  for (;;) {
    const info = await addresses(service());
    if (info) {
      if (persist) { enableLogin(); }
      return display(info);
    }
    const elapsed = performance.now()-started;
    if (elapsed >= 60_000) { break; }
    if (!prompted && elapsed >= 5000) {
      console.error('Still starting Daymark. Check for a macOS prompt asking Node to access the drive containing Daymark.');
      prompted = true;
    }
    await delay(Math.min(prompted ? 500 : 100,60_000-elapsed));
  }
  throw new Error('Daymark was not ready after 60 seconds. Run ./daymark status to check again. See '+log);
}

async function main(args) {
  const [command,option] = args;
  if (!command || ['help','--help','-h'].includes(command)) { return console.log(usage); }
  if (args.length > 1 && !(args.length===2 && command==='start' && option==='--login')) { throw new Error(usage); }
  if (command === 'start') { return start(option==='--login'); }
  if (command === 'stop') {
    await stop();
    if (atLogin()) { fs.unlinkSync(login); }
    return console.log('Daymark is stopped. Your records are still on this Mac.');
  }
  if (command === 'restart') {
    await stop();
    return start(false);
  }
  if (command === 'status') {
    const job = service();
    if (!job) { return console.log('Daymark is stopped. Run daymark start to open it.'); }
    const info = await addresses(job);
    if (!info) { throw new Error('Daymark is starting or unavailable. Check '+log); }
    return display(info);
  }
  throw new Error(usage);
}

process.umask(0o077);
main(process.argv.slice(2)).catch(/** @param {unknown} error */ error=>{
  console.error(error instanceof Error ? error.message : 'Daymark command failed.');
  process.exitCode = 1;
});

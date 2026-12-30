'use strict';

const {execFile} = require('node:child_process');
const {promisify} = require('node:util');
const {isIPv4} = require('node:net');
const {existsSync} = require('node:fs');
const run = promisify(execFile);

async function tailscale(...args) {
  const localDaemon = existsSync('/var/run/tailscaled.socket');
  const cli = existsSync('/usr/local/bin/tailscale') ? '/usr/local/bin/tailscale' : '/opt/homebrew/bin/tailscale';
  const options = localDaemon ? ['--socket=/var/run/tailscaled.socket'] : [];
  const {stdout} = await run(cli,[...options,...args],{timeout:4000});
  return JSON.parse(stdout);
}

function ownsDevice(identity, owner, address) {
  const node = identity?.Node;
  return Boolean(node?.User && String(node.User) === owner &&
    String(identity.UserProfile?.ID) === owner && !node.Tags?.length &&
    node.Addresses?.includes(address+'/32'));
}

function privateAddress(ip) {
  return isIPv4(ip) && ip.startsWith('100.') && Number(ip.split('.')[1]) >= 64 && Number(ip.split('.')[1]) < 128;
}

function deviceNetwork(status) {
  const self = status.Self;
  const ip = self?.TailscaleIPs?.find(privateAddress);
  if (status.BackendState !== 'Running' || !ip || !self.UserID || self.Tags?.length) {
    throw new Error('Connect this Mac to your personal Tailscale account and try again.');
  }
  const owner = String(self.UserID);
  const dns = status.CurrentTailnet?.MagicDNSEnabled ? self.DNSName?.replace(/\.$/,'') : null;
  const authorize = async socket => {
    const address = socket.remoteAddress;
    if (!privateAddress(address)) { return false; }
    const who = await tailscale('whois','--json',address+':'+socket.remotePort);
    return ownsDevice(who,owner,address);
  };
  return {ip,dns,owner,authorize};
}

async function network() {
  return deviceNetwork(await tailscale('status','--peers=false','--json'));
}

module.exports = {network,deviceNetwork,ownsDevice,privateAddress};

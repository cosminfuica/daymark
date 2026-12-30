'use strict';

const http = require('node:http');
const {createHash,randomUUID} = require('node:crypto');
const {gzipSync} = require('node:zlib');
const fs = require('node:fs');
const path = require('node:path');
const sqlite = require('node:sqlite');
const {once} = require('node:events');
const Ledger = require('../model.js');
const {privateAddress,network} = require('./tailnet.cjs');
const Database = sqlite.Database || sqlite.DatabaseSync;
const root = path.join(__dirname,'..');
const maxBytes = 6 * 1024 * 1024;

function openBook(file,owner) {
  fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
  fs.closeSync(fs.openSync(file,'a',0o600));
  const db = new Database(file);
  try {
    db.exec(`CREATE TABLE IF NOT EXISTS book (
      id INTEGER PRIMARY KEY CHECK(id=1), owner TEXT NOT NULL, revision TEXT NOT NULL, data TEXT NOT NULL
    )`);
    db.prepare('INSERT OR IGNORE INTO book VALUES (1,?,?,?)')
      .run(owner,randomUUID(),JSON.stringify({version:1,records:[]}));
    const query = db.prepare('SELECT owner, revision, data FROM book WHERE id=1');
    const initial = query.get();
    if (initial.owner !== owner) { throw new Error('This Daymark book belongs to a different Tailscale owner.'); }
    Ledger.parseBackup(initial.data);
    const replace = db.prepare('UPDATE book SET revision=?, data=? WHERE id=1 AND revision=?');
    return {
      read:()=>query.get(),
      save(previous, data) {
        const revision = randomUUID();
        return replace.run(revision,data,previous).changes === 1 ? revision : null;
      },
      close:()=>db.close()
    };
  } catch (error) {
    db.close();
    throw error;
  }
}

function publicFiles() {
  const types = {'.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
    '.html':'text/html; charset=utf-8','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
  const names = ['index.html','app.js','styles.css','icons.js','catalog.js','storage.js','model.js','service-order.js','quick-actions.js'];
  for (const asset of fs.readdirSync(path.join(root,'assets'),{withFileTypes:true})) {
    if (asset.isFile() && /\.(svg|woff2|webp)$/.test(asset.name)) { names.push('assets/'+asset.name); }
  }
  const files = new Map();
  for (const name of names) {
    const data = fs.readFileSync(path.join(root,name));
    const gzip = /\.(css|js|html|svg)$/.test(name) ? gzipSync(data) : null;
    files.set('/'+name,{data,gzip,type:types[path.extname(name)]});
  }
  const html = files.get('/index.html');
  files.set('/',html);
  const inline = html.data.toString().match(/<script>([\s\S]*?)<\/script>/)[1];
  const hash = createHash('sha256').update(inline).digest('base64');
  const policy = `default-src 'self'; script-src 'self' 'sha256-${hash}'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'`;
  return {files,policy};
}

function respond(res,status,data = '',type = 'text/plain; charset=utf-8') {
  res.writeHead(status,{'Content-Type':type});
  res.end(data);
}

async function bookRequest(req,res,book) {
  if (req.method === 'GET') {
    const {revision,data} = book.read();
    const tag = '"'+revision+'"';
    res.setHeader('ETag',tag);
    if (req.headers['if-none-match'] === tag) { return respond(res,304); }
    return respond(res,200,data,'application/json');
  }
  if (req.method !== 'PUT') { return respond(res,405); }
  if (req.headers.origin !== 'http://'+req.headers.host) { return respond(res,403); }
  const match = req.headers['if-match'];
  if (!match) { return respond(res,428); }
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') { return respond(res,415); }
  if (Number(req.headers['content-length']) > maxBytes) { return respond(res,413); }
  let length = 0;
  const chunks = [];
  for await (const chunk of req) {
    length += chunk.length;
    if (length > maxBytes) { return respond(res,413); }
    chunks.push(chunk);
  }
  let data;
  try {
    const text = new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));
    data = JSON.stringify({version:1,records:Ledger.parseBackup(text)});
  } catch { return respond(res,400); }
  if (Buffer.byteLength(data) > maxBytes) { return respond(res,413); }
  if (!/^"[0-9a-f-]{36}"$/.test(match)) { return respond(res,412); }
  let revision;
  try { revision = book.save(match.slice(1,-1),data); }
  catch { return respond(res,507); }
  if (!revision) { return respond(res,412); }
  res.setHeader('ETag','"'+revision+'"');
  respond(res,200,data,'application/json');
}

async function startServer({file,port,network,owner=network?.owner || 'local'}) {
  if (network && (!privateAddress(network.ip) || !network.owner || network.owner !== owner)) {
    throw new Error('Daymark needs a private Tailscale address and owner.');
  }
  const {files,policy} = publicFiles();
  const book = openBook(file,owner);
  const servers = [];
  const info = {app:'Daymark',pid:process.pid};
  let closed = false;
  async function close() {
    if (closed) { return; }
    closed = true;
    await Promise.all(servers.map(server=>new Promise(resolve=>{
      server.close(resolve);
      server.closeAllConnections();
    })));
    book.close();
  }
  async function listen(address,names,authorize) {
    const authorized = new WeakMap();
    const server = http.createServer({requestTimeout:15_000,headersTimeout:10_000},(req,res)=>{
      res.setHeader('Cache-Control','no-store');
      res.setHeader('X-Content-Type-Options','nosniff');
      res.setHeader('Content-Security-Policy',policy);
      res.setHeader('Referrer-Policy','same-origin');
      res.setHeader('Cross-Origin-Resource-Policy','same-origin');
      handle(req,res).catch(()=>{
        if (!res.headersSent && !res.destroyed) { respond(res,503,'Daymark is unavailable.'); }
      });
    });
    async function handle(req,res) {
      const host = req.headers.host;
      if (!names.some(n=>n && host===n+':'+port)) { return respond(res,403); }
      if (req.headers.origin && req.headers.origin !== 'http://'+host) { return respond(res,403); }
      if (authorize) {
        if (!authorized.has(req.socket)) { authorized.set(req.socket,authorize(req.socket).catch(()=>false)); }
        if (!await authorized.get(req.socket)) { return respond(res,403,'Use a device on your own Tailscale account.'); }
      }
      const route = req.url.split('?')[0];
      if (route === '/api/book') { return bookRequest(req,res,book); }
      if (req.method !== 'GET' && req.method !== 'HEAD') { return respond(res,405); }
      if (route === '/api/status') { return respond(res,200,JSON.stringify(info),'application/json'); }
      const asset = files.get(route);
      if (!asset) { return respond(res,404); }
      if (asset.gzip) {
        res.setHeader('Vary','Accept-Encoding');
        if (req.headers['accept-encoding']?.split(',').some(value=>value.trim().toLowerCase()==='gzip')) {
          res.setHeader('Content-Encoding','gzip');
          return respond(res,200,asset.gzip,asset.type);
        }
      }
      respond(res,200,asset.data,asset.type);
    }
    servers.push(server);
    server.keepAliveTimeout = 12_000;
    server.listen(port,address);
    await once(server,'listening');
    port = server.address().port;
  }
  try {
    await listen('127.0.0.1',['127.0.0.1','localhost']);
    info.localURL = 'http://127.0.0.1:'+port;
    if (network) {
      const {ip,dns,authorize} = network;
      if (typeof authorize !== 'function') { throw new Error('Device checks unavailable.'); }
      await listen(ip,[ip,dns,dns?.split('.')[0]],authorize);
      info.privateURL = 'http://'+(dns || ip)+':'+port;
      info.ipURL = 'http://'+ip+':'+port;
    }
    return {...info,close};
  } catch (error) {
    await close();
    throw error;
  }
}

module.exports = {startServer};

if (require.main === module) {
  process.umask(0o077);
  const [file,port] = process.argv.slice(2);
  network().then(net=>startServer({network:net,file,port:Number(port)})).then(app=>{
    const stop = () => app.close().then(()=>process.exit(0));
    process.once('SIGTERM',stop);
    process.once('SIGINT',stop);
  }).catch(/** @param {unknown} error */ error=>{
    console.error(new Date().toISOString(),error instanceof Error ? error.message : 'Daymark startup failed.');
    process.exitCode = 1;
  });
}

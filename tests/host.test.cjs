const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const {startServer} = require('../host/server.cjs');
const {ownsDevice,deviceNetwork} = require('../host/tailnet.cjs');
const Ledger = require('../model.js');
const [first,second] = Ledger.samples('2026-03-26');

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'daymark-test-'));
  const file = path.join(dir,'book.sqlite');
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  return {file,port:0};
}

async function write(url, revision, records, origin = url) {
  return fetch(url+'/api/book',{method:'PUT',headers:{
    Origin:origin, 'Content-Type':'application/json', 'If-Match':revision
  },body:JSON.stringify({version:1,records})});
}

test('two readers share one book, confirmed writes survive a stop, stale writes do not replace them',async t=>{
  const options = fixture(t);
  const a = await startServer(options);
  t.after(()=>a.close());
  const url = a.localURL;
  const r = await fetch(url+'/api/book');
  assert.equal(r.status,200);
  assert.deepEqual(await r.json(),{version:1,records:[]});
  const old = r.headers.get('etag');
  assert.ok(old);
  const success = await write(url,old,[first]);
  assert.equal(success.status,200);
  const next = success.headers.get('etag');
  assert.notEqual(next,old);
  assert.equal((await write(url,old,[second])).status,412);
  assert.equal((await fetch(url+'/api/book',{headers:{'If-None-Match':next}})).status,304);
  assert.deepEqual((await (await fetch(url+'/api/book')).json()).records,[first]);
  await a.close();
  await assert.rejects(fetch(url+'/api/book'));
  const reopened = await startServer(options);
  t.after(()=>reopened.close());
  const after = await fetch(reopened.localURL+'/api/book');
  assert.equal(after.headers.get('etag'),next);
  assert.deepEqual((await after.json()).records,[first]);
  assert.equal(fs.statSync(options.file).mode & 0o077,0);
});

test('one revision permits a single writer when requests overlap',async t=>{
  const server = await startServer(fixture(t));
  t.after(()=>server.close());
  const url = server.localURL;
  const old = (await fetch(url+'/api/book')).headers.get('etag');
  const results = await Promise.all([[first],[second]].map(records=>write(url,old,records)));
  assert.deepEqual(results.map(r=>r.status).sort((a,b)=>a-b),[200,412]);
  const kept = (await (await fetch(url+'/api/book')).json()).records;
  assert.deepEqual(kept,results[0].status===200?[first]:[second]);
});

test('compress only public app text when the browser accepts gzip',async t=>{
  const server = await startServer(fixture(t));
  t.after(()=>server.close());
  for (const accept of ['gzip, deflate','identity','gzip;q=0']) {
    const response = await fetch(server.localURL+'/app.js',{headers:{'Accept-Encoding':accept}});
    assert.equal(response.headers.get('content-encoding'),accept === 'gzip, deflate' ? 'gzip' : null);
    assert.equal(await response.text(),fs.readFileSync(require.resolve('../app.js'),'utf8'));
  }
  assert.equal((await fetch(server.localURL+'/api/book')).headers.get('content-encoding'),null);
});

test('only app files and same-origin versioned saves are accepted',async t=>{
  const server = await startServer(fixture(t));
  t.after(()=>server.close());
  const url = server.localURL;
  assert.match(await (await fetch(url)).text(),/Daymark/);
  assert.match((await fetch(url+'/assets/daymark.svg')).headers.get('content-type'),/svg/);
  assert.equal(await (await fetch(url+'/catalog.js')).text(),fs.readFileSync(require.resolve('../catalog.js'),'utf8'));
  for(const name of ['book.sqlite','host/server.cjs','tests/host.test.cjs','.checks/','README.md','assets/../host/server.cjs']){
    assert.equal((await fetch(url+'/'+name)).status,404);
  }
  const badHost = await new Promise((resolve,reject)=>{
    http.get(url+'/api/book',{headers:{Host:'unrelated.example'}},r=>{r.resume(); resolve(r.statusCode)}).on('error',reject);
  });
  assert.equal(badHost,403);
  const ticket = await fetch(url+'/api/book');
  const tag = ticket.headers.get('etag');
  assert.match(ticket.headers.get('cache-control'),/no-store/);
  assert.equal((await write(url,tag,[first],'https://unrelated.example')).status,403);
  assert.equal((await write(url,tag,[{...first,start:'invalid'}])).status,400);
  assert.equal((await write(url,tag,[first,first])).status,400);
  assert.equal((await write(url,tag,[{...first,notes:'x'.repeat(6*1024*1024)}])).status,413);
  assert.equal((await fetch(url+'/api/book',{method:'PUT',headers:{Origin:url,'Content-Type':'application/json'},body:'{}'})).status,428);
  assert.equal((await fetch(url+'/api/book')).headers.get('etag'),tag);
  assert.equal((await write(url,tag,[first])).status,200);
});

test('the private listener requires the Mac owner and the actual device address',()=>{
  const ip='100.70.80.90';
  const node={User:24,Addresses:[ip+'/32']};
  const identity={Node:node,UserProfile:{ID:24}};
  assert.equal(ownsDevice(identity,'24',ip),true);
  assert.equal(ownsDevice(identity,'19',ip),false);
  assert.equal(ownsDevice(identity,'24','100.70.80.91'),false);
  assert.equal(ownsDevice({...identity,Node:{...node,Tags:['tag:server']}},'24',ip),false);
  assert.equal(ownsDevice(null,'24',ip),false);
  assert.equal(ownsDevice({...identity,UserProfile:{ID:123}},'24',ip),false);
});

test('a different Tailscale owner cannot reopen a stored book',async t=>{
  const options = fixture(t);
  const firstOwner = await startServer({...options,owner:'101'});
  await firstOwner.close();
  await assert.rejects(startServer({...options,owner:'102'}),/owner/i);
  const original = await startServer({...options,owner:'101'});
  await original.close();
});

test('a machine without MagicDNS gets its private IP and never a public or wildcard address',()=>{
  const Self={UserID:10,TailscaleIPs:['100.70.80.90'],DNSName:'example.test.'};
  const status={Self,BackendState:'Running',CurrentTailnet:{MagicDNSEnabled:false}};
  const plain=deviceNetwork(status);
  assert.equal(plain.ip,'100.70.80.90');
  assert.equal(plain.dns,null);
  assert.equal(deviceNetwork({...status,CurrentTailnet:{MagicDNSEnabled:true}}).dns,'example.test');
  for(const ip of ['0.0.0.0','192.168.10.11','100.128.0.1','100.63.24.29','127.0.0.1']) {
    assert.throws(()=>deviceNetwork({...status,Self:{...Self,TailscaleIPs:[ip]}}));
  }
  assert.throws(()=>deviceNetwork({...status,BackendState:'Stopped'}));
  assert.throws(()=>deviceNetwork({...status,Self:{...Self,Tags:['tag:server']}}));
});

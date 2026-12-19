"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const core = require("../src/core");

test("JSON formats and validates",()=>{
  assert.equal(core.formatJson('{"a":1}',2),'{\n  "a": 1\n}');
  assert.equal(core.formatJson('{"a":1}',0),'{"a":1}');
  assert.equal(core.formatJson('null',2),'null');
  assert.throws(()=>core.formatJson("{invalid}",2));
  assert.throws(()=>core.formatJson("x".repeat(core.MAX_TEXT+1)));
});
test("Base64 Unicode roundtrip",()=>{
  const source="DesheeLabs — नमस्ते 🌍";
  assert.equal(core.decodeBase64(core.encodeBase64(source)),source);
  assert.equal(core.encodeBase64("hello"),"aGVsbG8=");
  assert.equal(core.decodeBase64(""),"");
  assert.throws(()=>core.decodeBase64("bad%"));
  assert.throws(()=>core.decodeBase64("/w==")); // invalid UTF-8
});
test("UUID v4 version and variant",()=>{
  const set=new Set(Array.from({length:100},()=>core.uuid()));
  assert.equal(set.size,100);
  for(const value of set) assert.match(value,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});
test("Password includes requested groups and rejects weak settings",()=>{
  for(let i=0;i<30;i++){
    const password=core.generatePassword(24,{upper:true,lower:true,digits:true,symbols:true});
    assert.equal(password.length,24);
    assert.match(password,/[A-Z]/);assert.match(password,/[a-z]/);assert.match(password,/[0-9]/);
    assert.match(password,/[^A-Za-z0-9]/);
  }
  assert.match(core.generatePassword(12,{digits:true}),/^\d{12}$/);
  assert.throws(()=>core.generatePassword(11,{upper:true}));
  assert.throws(()=>core.generatePassword(24,{}));
  assert.throws(()=>core.generatePassword(129,{upper:true}));
});
test("Random rejection sampling refuses out-of-range values",()=>{
  let calls=0;
  const rng={getRandomValues(a){a[0]=++calls===1?0xffffffff:7;return a;}};
  assert.equal(core.secureRandomInt(10,rng),7);assert.equal(calls,2);
});
test("All seven templates produce distinct Markdown",()=>{
  const results=core.TEMPLATES.map(t=>core.makeTemplate(t.id,"Demo Project"));
  assert.equal(results.length,7);
  assert.equal(new Set(results).size,7);
  for(const s of results) assert.ok(s.startsWith("# Demo Project\n"));
  assert.match(core.makeTemplate("project","Release"),/- \[ \] Test release build/);
  assert.throws(()=>core.makeTemplate("invalid",""));
});
test("Fences handle nested backticks",()=>{
  assert.equal(core.snippetFence("hello","js"),"```js\nhello\n```");
  const fence=core.snippetFence("code ``` here","javascript");
  assert.ok(fence.startsWith("````javascript"));
  assert.ok(fence.endsWith("````"));
});
test("Invalid snippet persistence records are filtered",()=>{
  assert.deepEqual(core.cleanSnippets(null),[]);
  assert.deepEqual(core.cleanSnippets([{},null,{id:"1",title:"x",language:"js",code:"hello"}]),[{id:"1",title:"x",language:"js",code:"hello"}]);
});

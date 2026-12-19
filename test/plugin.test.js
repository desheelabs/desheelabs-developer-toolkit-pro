"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const Module=require("node:module");
const path=require("node:path");

test("Bundled plugin loads, registers seven commands, formats selections and saves snippets through plugin storage",async()=>{
  const notices=[];
  class Plugin {
    constructor(){this.app={workspace:{getActiveViewOfType:()=>null}};this.commands=[];}
    async loadData(){return {snippets:[]};}
    async saveData(data){this.data=data;}
    addRibbonIcon(icon,title,callback){this.ribbon={icon,title,callback};}
    addCommand(c){this.commands.push(c);}
  }
  const original=Module._load;
  let Toolkit;
  try{
    Module._load=function(request,...args){
      if(request==="obsidian") return {Plugin,Modal:class{},Notice:class{constructor(text){notices.push(text);}},MarkdownView:class{}};
      return original.call(this,request,...args);
    };
    Toolkit=require(path.resolve(__dirname,"../main.js"));
  }finally{Module._load=original;}
  const plugin=new Toolkit();
  await plugin.onload();
  assert.equal(plugin.commands.length,7);
  assert.equal(new Set(plugin.commands.map(c=>c.id)).size,7);
  assert.ok(plugin.ribbon.callback);
  let selection='{"ok":true}';
  const editor={getSelection:()=>selection,replaceSelection:text=>{selection=text;}};
  plugin.commands.find(c=>c.id==="format-selected-json").editorCallback(editor);
  assert.equal(selection,'{\n  "ok": true\n}');
  selection="broken";
  plugin.commands.find(c=>c.id==="format-selected-json").editorCallback(editor);
  assert.equal(selection,"broken");
  plugin.commands.find(c=>c.id==="insert-uuid").editorCallback(editor);
  assert.match(selection,/^[0-9a-f-]{36}$/);
  await plugin.storeSnippets([{id:"1",title:"Demo",language:"js",code:"hello"}]);
  assert.equal(plugin.data.snippets[0].code,"hello");
  assert.deepEqual(plugin.snippets,plugin.data.snippets);
  plugin.onunload();
});

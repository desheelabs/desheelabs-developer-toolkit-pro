"use strict";
const { Plugin, Modal, Notice, MarkdownView } = require("obsidian");
const { MAX_TEXT, POOLS, formatJson, encodeBase64, decodeBase64, generatePassword, uuid,
  TEMPLATES, makeTemplate, snippetFence, cleanSnippets } = require("./core");

function el(parent, tag, className, text) {
  const node = parent.ownerDocument.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  parent.appendChild(node);
  return node;
}
function section(parent, title, detail) {
  const box = el(parent, "section", "dl-tool-card");
  el(box, "h3", "dl-section-title", title);
  if (detail) el(box, "p", "dl-muted", detail);
  return box;
}
function label(parent, title, tag = "input", options = {}) {
  const wrapper = el(parent, "label", "dl-field");
  el(wrapper, "span", "dl-label", title);
  const control = el(wrapper, tag, tag === "textarea" ? "dl-textarea" : "dl-input");
  for (const [key, value] of Object.entries(options)) {
    if (key in control) control[key] = value;
    else control.setAttribute(key, String(value));
  }
  return control;
}
function button(parent, text, fn, primary = false) {
  const node = el(parent, "button", primary ? "mod-cta dl-button" : "dl-button", text);
  node.type = "button";
  node.addEventListener("click", async () => {
    if (node.disabled) return;
    node.disabled = true;
    try { await fn(); }
    catch (error) { new Notice(error instanceof Error ? error.message : "Action could not be completed."); }
    finally { node.disabled = false; }
  });
  return node;
}
function option(select, value, text) {
  const node = el(select, "option", "", text);
  node.value = value;
}
async function copy(text) {
  if (!text) throw new Error("Generate or enter content first.");
  if (!globalThis.navigator?.clipboard?.writeText) throw new Error("Clipboard is unavailable. Select the output and copy manually.");
  await globalThis.navigator.clipboard.writeText(text);
  new Notice("Copied.");
}

class ToolkitModal extends Modal {
  constructor(plugin, tab, target) {
    super(plugin.app);
    this.plugin = plugin;
    this.activeTab = tab || "notes";
    this.target = target;
    
  }

  onOpen() {
    this.contentEl.classList.add("dl-toolkit");
    this.titleEl.setText("DesheeLabs Developer Toolkit");
    this.modalEl.classList.add("dl-toolkit-modal");
    this.render();
  }

  onClose() {
    this.contentEl.replaceChildren();
    this.contentEl.classList.remove("dl-toolkit");
    this.modalEl.classList.remove("dl-toolkit-modal");
    if (this.plugin.activeModal === this) this.plugin.activeModal = null;
    this.target = null;
  }

  render() {
    this.contentEl.replaceChildren();
    const intro = el(this.contentEl, "header", "dl-overview");
    el(intro, "p", "dl-muted", "Local developer tools for your vault. Your data stays on this device.");
    const navigation = el(this.contentEl, "nav", "dl-tabs");
    navigation.setAttribute("aria-label", "Toolkit sections");
    const tabs = [["notes","Notes & checklists"],["snippets","Snippets"],["json","JSON"],["utilities","Base64 & UUID"],["password","Password"]];
    for (const [id, title] of tabs) {
      const b = el(navigation, "button", id === this.activeTab ? "dl-tab is-active" : "dl-tab", title);
      b.type = "button";
      b.setAttribute("aria-pressed", String(id === this.activeTab));
      b.addEventListener("click", () => { this.activeTab = id; this.render(); });
    }
    const area = el(this.contentEl, "div", "dl-tool-body");
    switch (this.activeTab) {
      case "snippets": this.renderSnippets(area); break;
      case "json": this.renderJson(area); break;
      case "utilities": this.renderUtilities(area); break;
      case "password": this.renderPassword(area); break;
      default: this.renderNotes(area);
    }
  }

  insert(text) {
    if (!text) throw new Error("Generate content first.");
    const target = this.target;
    if (!target || target.view.file?.path !== target.path || target.view.getMode() !== "source" ||
        target.view.editor !== target.editor ||
        !this.app.workspace.getLeavesOfType("markdown").some(leaf => leaf.view === target.view)) {
      throw new Error("Open a Markdown note in editing mode, then reopen the toolkit. You can still copy the result.");
    }
    target.editor.replaceSelection(text);
    new Notice("Inserted into " + target.path);
    this.close();
  }

  output(parent, title, { insert = true, rows = 8 } = {}) {
    const result = label(parent, title, "textarea", {readOnly:true, rows, spellcheck:false});
    const actions = el(parent, "div", "dl-actions");
    button(actions, "Copy", () => copy(result.value));
    if (insert) button(actions, "Insert / replace selection", () => this.insert(result.value), true);
    return result;
  }

  renderNotes(root) {
    const box = section(root, "Markdown templates", "Generate development notes, checklists, bug reports and project documentation.");
    const fields = el(box, "div", "dl-fields");
    const type = label(fields, "Template", "select");
    for (const t of TEMPLATES) option(type, t.id, t.name);
    const title = label(fields, "Note title", "input", {placeholder:"My project",maxLength:200});
    const result = this.output(box, "Markdown preview", { rows: 12 });
    const refresh = () => { result.value = makeTemplate(type.value, title.value); };
    type.addEventListener("change", refresh);
    title.addEventListener("input", refresh);
    refresh();
  }

  renderSnippets(root) {
    const box = section(root, "Code snippets", "Save reusable snippets locally and insert a correctly escaped Markdown code block.");
    const tools = el(box, "div", "dl-fields");
    const search = label(tools, "Search snippets", "input", {placeholder:"Title or language"});
    const picker = label(tools, "Saved snippets", "select");
    const form = el(box, "div", "dl-fields");
    const title = label(form, "Snippet title", "input", {maxLength:100,placeholder:"API helper"});
    const language = label(form, "Language", "input", {maxLength:32,placeholder:"javascript"});
    const code = label(box, "Code", "textarea", {rows:10,spellcheck:false,maxLength:MAX_TEXT});
    const status = el(box, "p", "dl-muted");
    const controls = el(box, "div", "dl-actions");
    let selectedId = null;
    let saving = false;
    let confirmDelete = false;
    let deleteButton;
    const all = () => this.plugin.snippets;
    const updatePicker = () => {
      picker.replaceChildren();
      option(picker, "", "New snippet");
      const q = search.value.toLowerCase().trim();
      for (const s of all().filter(s => s.id === selectedId || (s.title+" "+s.language).toLowerCase().includes(q))) option(picker,s.id,s.title);
      picker.value = selectedId && Array.from(picker.options).some(o => o.value===selectedId) ? selectedId : "";
      status.textContent = all().length + " saved snippets (maximum 200).";
    };
    const select = id => {
      const item = all().find(s=>s.id===id);
      selectedId = item?.id || null;
      title.value = item?.title || "";
      language.value = item?.language || "";
      code.value = item?.code || "";
      confirmDelete = false;
      if (deleteButton) deleteButton.textContent = "Delete";
      updatePicker();
    };
    search.addEventListener("input",updatePicker);
    picker.addEventListener("change",()=>select(picker.value));
    button(controls, "New", () => { if (!saving) select(null); });
    button(controls, "Save snippet", async()=>{
      if (saving) return;
      const t = title.value.trim();
      if (!t || !code.value.trim()) throw new Error("Enter a snippet title and code.");
      if (code.value.length > MAX_TEXT) throw new Error("Snippet is too long.");
      if (!selectedId && all().length >= 200) throw new Error("Delete a snippet before adding another.");
      const id = selectedId || uuid();
      const entry = {id, title:t, language:language.value.trim(), code:code.value};
      const next = selectedId ? all().map(s=>s.id===id?entry:s) : [...all(),entry];
      saving=true;
      try { await this.plugin.storeSnippets(next); search.value=""; select(id); new Notice("Snippet saved."); }
      finally { saving=false; }
    },true);
    deleteButton=button(controls,"Delete",async()=>{
      if (saving || !selectedId) throw new Error("Select a saved snippet first.");
      if (!confirmDelete) { confirmDelete=true; deleteButton.textContent="Confirm delete"; return; }
      saving=true;
      try {
        await this.plugin.storeSnippets(all().filter(s=>s.id!==selectedId));
        select(null); new Notice("Snippet deleted.");
      } finally { saving=false; }
    });
    button(controls,"Copy code",()=>copy(code.value));
    button(controls,"Insert code block",()=>{
      if (!code.value.trim()) throw new Error("Enter or select a snippet.");
      this.insert(snippetFence(code.value,language.value));
    });
    select(null);
  }

  renderJson(root) {
    const box=section(root,"JSON formatter & validator","Validate and format JSON locally. JSON parsing normalizes whitespace and numbers; very large integers may lose precision.");
    const input=label(box,"JSON input","textarea",{rows:8,spellcheck:false,placeholder:'{"name":"DesheeLabs"}',maxLength:MAX_TEXT});
    const actions=el(box,"div","dl-actions");
    const status=el(box,"p","dl-status");
    status.setAttribute("role","status");
    const result=this.output(box,"Result");
    const run=(indent)=>{
      try {result.value=formatJson(input.value,indent);status.textContent="Valid JSON.";status.classList.remove("is-error");}
      catch(error){result.value="";status.textContent="Invalid JSON: "+error.message;status.classList.add("is-error");}
    };
    button(actions,"Format (2 spaces)",()=>run(2),true);
    button(actions,"Format (4 spaces)",()=>run(4));
    button(actions,"Minify",()=>run(0));
    button(actions,"Validate",()=>run(2));
    input.addEventListener("input",()=>{status.textContent="";result.value="";});
  }

  renderUtilities(root) {
    const base=section(root,"Base64 text codec","Encode and decode UTF-8 text. Base64 is not encryption.");
    const input=label(base,"Input","textarea",{rows:5,spellcheck:false,maxLength:MAX_TEXT});
    const actions=el(base,"div","dl-actions");
    const output=this.output(base,"Output",{rows:4});
    const convert=fn=>{output.value="";output.value=fn(input.value);};
    button(actions,"Encode",()=>convert(encodeBase64),true);
    button(actions,"Decode",()=>convert(decodeBase64));
    input.addEventListener("input",()=>{output.value="";});
    const ids=section(root,"UUID v4","Generate a random UUID using the platform's cryptographically secure random source.");
    const value=this.output(ids,"UUID",{rows:2});
    button(ids,"Generate UUID",()=>{value.value=uuid();},true);
  }

  renderPassword(root) {
    const box=section(root,"Password generator","Passwords are generated locally. They are not written to plugin storage or inserted into notes.");
    const length=label(box,"Length (12–128)","input",{type:"number",min:12,max:128,value:"24",step:1});
    const group=el(box,"div","dl-checks");
    const checks={};
    const names={upper:"Uppercase",lower:"Lowercase",digits:"Digits",symbols:"Symbols"};
    for (const pool of POOLS) {
      const wrapper=el(group,"label","dl-check");
      const c=el(wrapper,"input"); c.type="checkbox";c.checked=true;
      el(wrapper,"span","",names[pool.key]);checks[pool.key]=c;
    }
    const output=this.output(box,"Generated password",{insert:false,rows:2});
    button(box,"Generate password",()=>{
      output.value="";
      output.value=generatePassword(Number(length.value),Object.fromEntries(Object.entries(checks).map(([key,c])=>[key,c.checked])));
    },true);
    el(box,"p","dl-muted","Use a trusted password manager to store credentials. Clipboard contents may remain available to other apps.");
  }
}

class DesheeLabsDeveloperToolkit extends Plugin {
  async onload() {
    const saved=await this.loadData();
    this.snippets=cleanSnippets(saved?.snippets);
    this.activeModal=null;
    this.addRibbonIcon("code-2","Open developer toolkit",()=>this.openToolkit());
    for(const [id,name,tab] of [
      ["open-toolkit","Open developer toolkit","notes"],
      ["open-snippets","Manage code snippets","snippets"],
      ["open-json","Open JSON formatter","json"],
      ["open-utilities","Open Base64 and UUID tools","utilities"],
      ["open-password","Open password generator","password"]
    ]) this.addCommand({id,name,callback:()=>this.openToolkit(tab)});
    this.addCommand({id:"format-selected-json",name:"Format selected JSON",editorCallback:editor=>{
      const selection=editor.getSelection();
      if(!selection.trim()) {new Notice("Select JSON text first.");return;}
      try {editor.replaceSelection(formatJson(selection,2));new Notice("JSON formatted.");}
      catch(error) {new Notice("Invalid JSON: "+error.message);}
    }});
    this.addCommand({id:"insert-uuid",name:"Insert UUID v4",editorCallback:editor=>{
      try {editor.replaceSelection(uuid());}catch(error){new Notice(error.message);}
    }});
  }

  openToolkit(tab) {
    if(this.activeModal) this.activeModal.close();
    const view=this.app.workspace.getActiveViewOfType(MarkdownView);
    const target=view?.file && view.getMode()==="source" ? {view,editor:view.editor,path:view.file.path} : null;
    this.activeModal=new ToolkitModal(this,tab,target);
    this.activeModal.open();
  }

  async storeSnippets(next) {
    const clean=cleanSnippets(next);
    await this.saveData({snippets:clean});
    this.snippets=clean;
  }

  onunload() {
    this.activeModal?.close();
    this.activeModal=null;
  }
}

module.exports=DesheeLabsDeveloperToolkit;

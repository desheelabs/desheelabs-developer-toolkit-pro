"use strict";

// The pure utility functions use only standard Web APIs and never send data anywhere.
const MAX_TEXT = 500000;
const POOLS = [
  { key: "upper", chars: "ABCDEFGHIJKLMNOPQRSTUVWXYZ" },
  { key: "lower", chars: "abcdefghijklmnopqrstuvwxyz" },
  { key: "digits", chars: "0123456789" },
  { key: "symbols", chars: "!@#$%^&*()-_=+[]{}:?.," }
];

function checkLength(value) {
  const text = String(value ?? "");
  if (text.length > MAX_TEXT) throw new Error("Input is too large (limit 500,000 characters).");
  return text;
}

function formatJson(input, indent = 2) {
  const text = checkLength(input);
  return JSON.stringify(JSON.parse(text), null, [0, 2, 4].includes(indent) ? indent : 2);
}

function encodeBase64(input) {
  const bytes = new TextEncoder().encode(checkLength(input));
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return btoa(binary);
}

function decodeBase64(input) {
  const text = checkLength(input).replace(/\s/g, "");
  if (!text) return "";
  if (text.length % 4 !== 0 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(text)) {
    throw new Error("Enter valid standard Base64 with padding.");
  }
  const binary = atob(text);
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

function secureRandomInt(max, rng = globalThis.crypto) {
  if (!rng?.getRandomValues) throw new Error("Secure random generation is unavailable.");
  if (!Number.isInteger(max) || max < 1 || max > 0x100000000) throw new Error("Invalid random range.");
  const limit = 0x100000000 - (0x100000000 % max);
  const value = new Uint32Array(1);
  do { rng.getRandomValues(value); } while (value[0] >= limit);
  return value[0] % max;
}

function generatePassword(length, options, rng = globalThis.crypto) {
  if (!Number.isInteger(length) || length < 12 || length > 128) throw new Error("Choose a length from 12 to 128.");
  const eligible = POOLS.filter(p => options[p.key]).map(p => p.chars);
  if (!eligible.length) throw new Error("Choose at least one character group.");
  const pool = eligible.join("");
  const draw = chars => chars[secureRandomInt(chars.length, rng)];
  const result = eligible.map(draw);
  while (result.length < length) result.push(draw(pool));
  for (let i = result.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1, rng);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result.join("");
}

function uuid(rng = globalThis.crypto) {
  if (!rng?.getRandomValues) throw new Error("Secure random generation is unavailable.");
  const bytes = rng.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join("-");
}

const TEMPLATES = [
  { id: "daily", name: "Developer daily notes", make: title => `# ${title}\n\n## Focus\n- \n\n## Today's tasks\n- [ ] \n\n## Decisions\n- \n\n## Blockers\n- \n\n## Next steps\n- [ ] \n` },
  { id: "bug", name: "Bug report", make: title => `# ${title}\n\n## Summary\n\n## Steps to reproduce\n1. \n2. \n\n## Expected behaviour\n\n## Actual behaviour\n\n## Environment\n- Version: \n- OS: \n\n## Acceptance criteria\n- [ ] Issue reproduced\n- [ ] Fix tested\n` },
  { id: "project", name: "Project checklist", make: title => `# ${title}\n\n## Planning\n- [ ] Define scope\n- [ ] List dependencies\n\n## Development\n- [ ] Implement core features\n- [ ] Review code\n- [ ] Add tests\n\n## Release\n- [ ] Test release build\n- [ ] Update documentation\n- [ ] Publish release\n` },
  { id: "api", name: "API reference note", make: title => `# ${title}\n\n## Endpoint\n- Method: GET\n- URL: \n\n## Request\n\n## Response\n\n## Errors\n\n## Notes\n` },
  { id: "review", name: "Code review", make: title => `# ${title}\n\n## Change summary\n\n## Review checklist\n- [ ] Correctness\n- [ ] Error handling\n- [ ] Security and privacy\n- [ ] Tests\n- [ ] Documentation\n\n## Feedback\n- \n` },
  { id: "decision", name: "Architecture decision", make: title => `# ${title}\n\n## Status\nProposed\n\n## Context\n\n## Options\n\n## Decision\n\n## Consequences\n\n## Follow-up\n- [ ] \n` },
  { id: "readme", name: "Project README", make: title => `# ${title}\n\n## Overview\n\n## Features\n- \n\n## Prerequisites\n\n## Getting started\n\n## Usage\n\n## Testing\n\n## License\n` }
];

function makeTemplate(id, rawTitle) {
  const template = TEMPLATES.find(t => t.id === id);
  if (!template) throw new Error("Unknown template.");
  const title = String(rawTitle || template.name).replace(/[\r\n]/g, " ").trim().slice(0, 200) || template.name;
  return template.make(title);
}

function snippetFence(code, language) {
  const text = checkLength(code);
  const lang = String(language || "").trim().replace(/[^A-Za-z0-9_+.-]/g, "").slice(0, 32);
  const runs = text.match(/`+/g) || [];
  const longest = runs.reduce((max, s) => Math.max(max, s.length), 0);
  const fence = "`".repeat(Math.max(3, longest + 1));
  return fence + lang + "\n" + text + (text.endsWith("\n") ? "" : "\n") + fence;
}

function cleanSnippets(data) {
  if (!Array.isArray(data)) return [];
  return data.filter(s => s && typeof s.id === "string" && typeof s.title === "string" &&
    typeof s.code === "string" && typeof s.language === "string")
    .slice(0, 200).map(s => ({id:s.id.slice(0,100),title:s.title.slice(0,100),language:s.language.slice(0,32),code:s.code.slice(0,MAX_TEXT)}));
}

module.exports = { MAX_TEXT, POOLS, formatJson, encodeBase64, decodeBase64, secureRandomInt,
  generatePassword, uuid, TEMPLATES, makeTemplate, snippetFence, cleanSnippets };

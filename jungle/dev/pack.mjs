// The host serves unknown binaries as downloads, which some visitors may not fetch. So meshes travel as base64 inside .json (gzip takes the padding back).
// Run after any asset build: node jungle/dev/pack.mjs   Turns every assets/**/*.{bin,glb} into *.json and removes the raw file.
import fs from 'node:fs'; import path from 'node:path'; const root = path.resolve(import.meta.dirname, '../assets');
for (const f of fs.readdirSync(root, { recursive: true })) if (/\.(bin|glb)$/.test(f)) { const p = path.join(root, f); fs.writeFileSync(p + '.json', JSON.stringify({ base64: fs.readFileSync(p).toString('base64') })); fs.unlinkSync(p); console.log(f); }

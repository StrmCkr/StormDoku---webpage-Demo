// Convert legacy monolithic UCC stream progress into a small manifest plus JSONL discoveries.
const fs = require('node:fs');
const path = require('node:path');

const progressPath = path.resolve(process.argv[2] || '');
if (!fs.existsSync(progressPath)) throw new Error(`Missing progress file: ${progressPath}`);
const discoveriesPath = `${progressPath}.discoveries.jsonl`;
if (fs.existsSync(discoveriesPath)) throw new Error(`Already migrated: ${discoveriesPath}`);

const input = fs.openSync(progressPath, 'r');
const discoveriesTemp = `${discoveriesPath}.tmp`;
const output = fs.openSync(discoveriesTemp, 'w');
const marker = '"discoveries":[';
const readBuffer = Buffer.alloc(1024 * 1024);
let prefix = '', started = false, depth = 0, inString = false, escaped = false;
let item = '', count = 0, metadata;

function scan(text) {
  for (const ch of text) {
    if (!depth) {
      if (ch === '{') { depth = 1; item = '{'; inString = false; escaped = false; }
      continue;
    }
    item += ch;
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) {
      fs.writeSync(output, `${item}\n`);
      item = '';
      count++;
      if (count % 100000 === 0) process.stdout.write(`Migrated ${count} discoveries\n`);
    }
  }
}

try {
  for (;;) {
    const length = fs.readSync(input, readBuffer, 0, readBuffer.length, null);
    if (!length) break;
    const text = readBuffer.toString('utf8', 0, length);
    if (!started) {
      prefix += text;
      const markerAt = prefix.indexOf(marker);
      if (markerAt < 0) continue;
      metadata = JSON.parse(`${prefix.slice(0, markerAt).trimEnd().replace(/,$/, '')}}`);
      started = true;
      scan(prefix.slice(markerAt + marker.length));
      prefix = '';
    } else scan(text);
  }
} finally {
  fs.closeSync(input);
  fs.closeSync(output);
}
if (!started || depth || !metadata) throw new Error('Could not parse legacy progress file safely.');

const metadataTemp = `${progressPath}.meta.tmp`;
fs.writeFileSync(metadataTemp, JSON.stringify(metadata));
fs.renameSync(discoveriesTemp, discoveriesPath);
const backupPath = `${progressPath}.legacy.bak`;
fs.renameSync(progressPath, backupPath);
try {
  fs.renameSync(metadataTemp, progressPath);
  fs.rmSync(backupPath);
} catch (error) {
  if (fs.existsSync(progressPath)) fs.rmSync(progressPath);
  fs.renameSync(backupPath, progressPath);
  throw error;
}
console.log(`Migrated ${count} discoveries; checkpoint metadata is ${path.basename(progressPath)}.`);

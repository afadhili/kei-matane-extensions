import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
const index = JSON.parse(readFileSync('public/index.json', 'utf8'));
if (index.extensions.length !== 831) throw new Error('Unexpected port count');
const shinigami = index.extensions.find(e => e.id === 'shinigami');
if (shinigami?.version !== '1.0.1') throw new Error('Shinigami patch missing');
const publicKey = readFileSync('signed/public-key.txt', 'utf8').trim();
writeFileSync('public/index.json', JSON.stringify({
  formatVersion: index.formatVersion,
  name: index.name,
  publicKey,
  extensions: index.extensions
}, null, 2) + '\n');
copyFileSync('signed/index.json.sig', 'public/index.json.sig');
// build.sh runs the Matane verifier after restoring the signature;
// any change to a signed index or packaged archive aborts publication.

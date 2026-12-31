import assert from 'node:assert/strict';
import { nextVersion } from '../tools/bump_version.mjs';

assert.equal(nextVersion('1.0.0'), '1.0.1');
assert.equal(nextVersion('1.0.0', 'minor'), '1.1.0');
assert.equal(nextVersion('1.0.0', 'major'), '2.0.0');
assert.equal(nextVersion('1.2.9', 'patch'), '1.2.10');
assert.throws(() => nextVersion('1.0'), /Ungültige Version/);
assert.throws(() => nextVersion('1.0.0', 'build'), /Erlaubt sind/);
console.log('Version-Bump: Patch, Minor, Major und Validierung ok.');

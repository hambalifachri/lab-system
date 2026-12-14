const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { parseParticipants, validIdentity } = require('../frontend/participants');
assert.deepEqual(parseParticipants('nim,nama\n119800641,Wiwit, S.Si., Ph.D.'), [{ nim: '119800641', nama: 'Wiwit, S.Si., Ph.D.', jenis: 'dosen' }]);
assert.deepEqual(parseParticipants('\ufeffjenis,nomor_identitas,nama\r\nstaf,123456789,"Nama, S.T."\r\nmahasiswa,00123456789,Nama'), [
  { nim: '123456789', nama: 'Nama, S.T.', jenis: 'staf' },
  { nim: '00123456789', nama: 'Nama', jenis: 'mahasiswa' }
]);
assert.equal(parseParticipants('nim;nama\n00123456789;"Nama; gelar"')[0].nama, 'Nama; gelar');
for (const text of ['', 'nim,nama\n123,Nama', 'jenis,nomor_identitas,nama\nmahasiswa,123456789,Nama', 'nim,nama\n123456789,"Nama', 'nim,nama\n123456789,Nama\n123456789,Nama']) assert.throws(() => parseParticipants(text));
assert.throws(() => parseParticipants('nim,nama\n' + Array.from({length:26}, (_,i) => `${100000000+i},Nama`).join('\n')));
assert.equal(parseParticipants('nim,nama\n' + Array.from({length:25}, (_,i) => `${100000000+i},Nama`).join('\n')).length, 25);
assert.equal(validIdentity('123456789', 'mahasiswa'), false);
assert.equal(validIdentity('12345678900', 'dosen'), false);
for (const file of ['booking.html', 'index.html', 'admin-booking.html', 'admin-schedule.html']) {
  const html = fs.readFileSync(require('node:path').join(__dirname, '../frontend', file), 'utf8');
  for (const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)) new vm.Script(match[1]);
}
console.log('PASS: CSV legacy/typed, titles, delimiters, duplicates, limits, identities and HTML script syntax');

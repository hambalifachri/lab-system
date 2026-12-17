const assert = require('node:assert/strict');
const { manageParticipants } = require('../netlify/functions/lib/booking-participants.cjs');
const roster = ['00123456789', '123456789'];
const students = [{ nim: roster[0], nama: 'Nama, S.T.', jenis: 'mahasiswa', aktif: false }];
const writes = [];
const db = { from(table) { return {
  select() { return table === 'students' ? { in: (_, ids) => ({ data: students.filter(s => ids.includes(s.nim)) }) } :
    { eq: () => ({ maybeSingle: () => ({ data: { schedule_id: 3, participant_nims: roster } }) }) }; },
  insert(values) { writes.push([table, values]); return {}; },
  update(values) { return { eq(_, id) { writes.push([table, values, id]); return {}; } }; }
}; } };
(async () => {
  const [status, result] = await manageParticipants(db, 'GET', 1);
  assert.equal(status, 200);
  assert.deepEqual(result.data, [{ nim: roster[0], nama: 'Nama, S.T.', jenis: 'mahasiswa' }, { nim: roster[1], nama: '', jenis: 'dosen' }]);
  assert.equal((await manageParticipants(db, 'POST', 1, { participant_count: 2, participants: [result.data[0], result.data[0]] }))[0], 400);
  assert.equal(writes.length, 0);
  assert.equal((await manageParticipants(db, 'POST', 1, { participant_count: 2, participants: [
    { ...result.data[0], nama: 'Nama Baru' }, { ...result.data[1], nama: 'Pegawai Baru', jenis: 'staf' }
  ] }))[0], 200);
  assert.deepEqual(writes, [
    ['students', [{ nim: roster[1], nama: 'Pegawai Baru', jenis: 'staf', aktif: true }]],
    ['students', { nama: 'Nama Baru', jenis: 'mahasiswa' }, roster[0]],
    ['lab_bookings', { participant_count: 2, participant_nims: roster }, 1],
    ['lab_schedules', { participant_count: 2, participant_nims: roster }, 3]
  ]);
  console.log('PASS: roster lookup, missing names, invalid duplicates, name edits preserve active status, linked schedule updated');
})().catch(error => { console.error(error); process.exitCode = 1; });

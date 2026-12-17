const { validIdentity, identityType } = require('../../../frontend/participants');
const { isOperator } = require('./operator-access.cjs');

async function getParticipants(db, booking) {
  const ids = booking.participant_nims || [];
  if (!ids.length) return [];
  const { data, error } = await db.from('students').select('nim,nama,jenis').in('nim', ids);
  if (error) throw error;
  const byId = new Map(data.map(student => [student.nim, student]));
  return ids.map(nim => ({ nim, nama: byId.get(nim)?.nama || '', jenis: byId.get(nim)?.jenis || identityType(nim) }));
}

async function manageParticipants(db, method, id, body = {}) {
  const result = (status, data) => [status, data];
  const fail = (status, message) => result(status, { status: 'error', message });
  if (!Number.isSafeInteger(id) || id < 1) return fail(400, 'Booking tidak valid');
  const booking = await db.from('lab_bookings').select('schedule_id,participant_nims').eq('id', id).maybeSingle();
  if (booking.error) throw booking.error;
  if (!booking.data) return fail(404, 'Booking tidak ditemukan');
  if (method === 'GET') return result(200, { status: 'success', data: await getParticipants(db, booking.data) });

  const count = Number(body.participant_count);
  const source = Array.isArray(body.participants) ? body.participants :
    Array.isArray(body.participant_nims) ? body.participant_nims.map(nim => ({ nim })) : null;
  if (!Number.isInteger(count) || count < 1 || count > 25 || !source || source.length > count) {
    return fail(400, 'Jumlah peserta harus 1-25 dan tidak kurang dari jumlah identitas');
  }
  const rows = source.map(row => {
    const nim = String(row?.nim ?? '').trim();
    return { nim, nama: String(row?.nama ?? '').trim(), jenis: identityType(nim, row?.jenis) };
  });
  const ids = rows.map(row => row.nim);
  if (new Set(ids).size !== ids.length || rows.some(r => !validIdentity(r.nim, r.jenis) ||
      r.nama.length > 120 || /[\r\n]/.test(r.nama) || isOperator(r.nim) || /^99999999[89]\d{2}$/.test(r.nim))) {
    return fail(400, 'Gunakan identitas unik yang valid dan nama maksimal 120 karakter');
  }
  const named = rows.filter(row => row.nama);
  if (named.length) {
    const { data, error } = await db.from('students').select('nim,nama,jenis').in('nim', named.map(row => row.nim));
    if (error) throw error;
    const existing = new Map(data.map(row => [row.nim, row]));
    const newRows = named.filter(row => !existing.has(row.nim));
    if (newRows.length) {
      const { error } = await db.from('students').insert(newRows.map(row => ({ ...row, aktif: true })));
      if (error) throw error;
    }
    for (const row of named) {
      const old = existing.get(row.nim);
      if (!old || (old.nama === row.nama && old.jenis === row.jenis)) continue;
      const { error } = await db.from('students').update({ nama: row.nama, jenis: row.jenis }).eq('nim', row.nim);
      if (error) throw error;
    }
  }
  const patch = { participant_count: count, participant_nims: ids };
  const { error } = await db.from('lab_bookings').update(patch).eq('id', id);
  if (error) throw error;
  if (booking.data.schedule_id) {
    const { error } = await db.from('lab_schedules').update(patch).eq('id', booking.data.schedule_id);
    if (error) throw error;
  }
  return result(200, { status: 'success', message: 'Daftar peserta berhasil diperbarui' });
}

module.exports = { manageParticipants };

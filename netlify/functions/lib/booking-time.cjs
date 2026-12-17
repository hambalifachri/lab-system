const validTime = value => typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
const editable = ['pending', 'approved'];
const fail = (code, message) => [code, { status: 'error', message }];

async function changeBookingTime(db, body) {
  const id = Number(body.id);
  const start = body.start_time, end = body.end_time;
  if (!Number.isSafeInteger(id) || id <= 0 || !validTime(start) || !validTime(end) || start >= end) {
    return fail(400, 'Isi jam WIB yang valid. Jam selesai harus setelah jam mulai.');
  }
  const booking = await db.from('lab_bookings')
    .select('id,room_id,status,request_type,schedule_id,day_name,booking_date,period_start,period_end,start_time,end_time')
    .eq('id', id).maybeSingle();
  if (booking.error) throw booking.error;
  const row = booking.data;
  if (!row) return fail(404, 'Booking tidak ditemukan.');
  if (!editable.includes(row.status)) return fail(409, 'Booking yang ditolak atau dibatalkan tidak dapat diubah.');
  const fixed = row.request_type === 'fixed_schedule';
  if (!fixed && (start < '07:00' || end > '16:00')) return fail(400, 'Booking sekali hanya tersedia pukul 07:00 - 16:00 WIB.');
  const from = fixed ? row.period_start : row.booking_date;
  const to = fixed ? row.period_end : row.booking_date;
  if (!from || !to || !row.day_name) return fail(409, 'Hari atau periode booking belum lengkap.');
  const fields = 'id,start_time,end_time';
  const times = query => query.lt('start_time', end).gt('end_time', start).limit(1);
  let schedules = db.from('lab_schedules').select(fields).eq('room_id', row.room_id)
    .eq('day_name', row.day_name).eq('status', 'active').lte('period_start', to).gte('period_end', from);
  if (row.schedule_id) schedules = schedules.neq('id', row.schedule_id);
  const bookings = type => db.from('lab_bookings').select(fields).eq('room_id', row.room_id)
    .neq('id', id).eq('request_type', type).in('status', editable);
  let single = bookings('single').gte('booking_date', from).lte('booking_date', to);
  if (fixed) single = single.eq('day_name', row.day_name);
  const recurring = bookings('fixed_schedule').eq('day_name', row.day_name)
    .lte('period_start', to).gte('period_end', from);
  const checks = await Promise.all([schedules, single, recurring].map(times));
  const error = checks.find(result => result.error)?.error;
  if (error) throw error;
  if (checks.some(result => result.data?.length)) return fail(409, 'Jam baru bentrok dengan booking atau jadwal lain di ruangan ini.');

  const patch = { start_time: start, end_time: end };
  const previous = { start_time: row.start_time, end_time: row.end_time };
  const write = (table, key, values, expected) => db.from(table).update(values).eq('id', key)
    .eq('start_time', expected.start_time).eq('end_time', expected.end_time);
  let linked;
  if (row.schedule_id) {
    const result = await db.from('lab_schedules').select(fields).eq('id', row.schedule_id).maybeSingle();
    if (result.error) throw result.error;
    if (!result.data) return fail(409, 'Jadwal terkait tidak ditemukan.');
    linked = result.data;
    const saved = await write('lab_schedules', row.schedule_id, patch, linked).select('id').maybeSingle();
    if (saved.error) throw saved.error;
    if (!saved.data) return fail(409, 'Jadwal baru saja diubah. Muat ulang halaman.');
  }
  try {
    const saved = await write('lab_bookings', id, patch, previous).eq('status', row.status).select('id').maybeSingle();
    if (saved.error) throw saved.error;
    if (!saved.data) throw new Error('Booking berubah sebelum penyimpanan');
  } catch (error) {
    if (linked) {
      const rollback = await write('lab_schedules', row.schedule_id, {
        start_time: linked.start_time, end_time: linked.end_time
      }, patch).select('id').maybeSingle();
      if (rollback.error || !rollback.data) console.error('Booking time rollback failed', row.schedule_id, rollback.error);
    }
    throw error;
  }
  return [200, { status: 'success', message: 'Jam booking berhasil diperbarui.' }];
}
module.exports = { changeBookingTime };

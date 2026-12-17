const assert = require('node:assert/strict');
const { changeBookingTime } = require('../netlify/functions/lib/booking-time.cjs');
const row = { id: 1, schedule_id: 2, request_type: 'fixed_schedule', room_id: 3, status: 'approved',
  day_name: 'Senin', period_start: '2026-09-01', period_end: '2027-02-28',
  start_time: '13:15:00', end_time: '16:10:00' };
function fixture({ conflict = false, bookingFails = false } = {}) {
  const writes = [], filters = [];
  const db = { from(table) {
    let patch;
    const query = {
      select() { return this; },
      update(values) { patch = values; writes.push([table, values]); return this; },
      maybeSingle() {
        if (patch) return bookingFails && table === 'lab_bookings' ? { error: new Error('save failed') } : { data: { id: 1 } };
        return { data: table === 'lab_bookings' ? row : { ...row, id: 2 } };
      },
      limit() { return { data: conflict && table === 'lab_schedules' ? [{ id: 4 }] : [] }; }
    };
    for (const op of ['eq','neq','lt','gt','lte','gte','in']) {
      query[op] = (...args) => { filters.push([table, op, ...args]); return query; };
    }
    return query;
  } };
  return { db, writes, filters };
}
(async () => {
  const input = { id: 1, start_time: '09:00', end_time: '11:00' };
  const successful = fixture();
  assert.equal((await changeBookingTime(successful.db, { ...input, end_time: '09:60' }))[0], 400);
  assert.equal((await changeBookingTime(successful.db, input))[0], 200);
  assert.deepEqual(successful.writes, ['lab_schedules','lab_bookings'].map(table => [table, { start_time: '09:00', end_time: '11:00' }]));
  assert(successful.filters.some(f => f.join('/') === 'lab_schedules/neq/id/2'));
  assert(successful.filters.some(f => f.join('/') === 'lab_bookings/neq/id/1'));
  const blocked = fixture({ conflict: true });
  assert.equal((await changeBookingTime(blocked.db, input))[0], 409);
  assert.equal(blocked.writes.length, 0);
  const failed = fixture({ bookingFails: true });
  await assert.rejects(changeBookingTime(failed.db, input), /save failed/);
  assert.deepEqual(failed.writes.at(-1), ['lab_schedules', { start_time: '13:15:00', end_time: '16:10:00' }]);
  console.log('PASS: validation, conflict, self exclusion, linked schedule and rollback');
})().catch(error => { console.error(error); process.exitCode = 1; });

const { createClient } = require('@supabase/supabase-js');
const { changeBookingTime } = require('./lib/booking-time.cjs');
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

exports.handler = async event => {
  const reply = (statusCode, data) => ({
    statusCode, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: JSON.stringify(data)
  });
  if (event.httpMethod !== 'POST') return reply(405, { status: 'error', message: 'Method tidak diizinkan' });
  if (!event.headers['x-admin-token'] || event.headers['x-admin-token'] !== process.env.ADMIN_TOKEN) {
    return reply(401, { status: 'error', message: 'Akses admin ditolak' });
  }
  try {
    return reply(...await changeBookingTime(db, JSON.parse(event.body || '{}')));
  } catch (error) {
    console.error('Booking time update failed', error);
    return reply(500, { status: 'error', message: 'Jam belum tersimpan. Muat ulang dan periksa jadwal sebelum mencoba lagi.' });
  }
};

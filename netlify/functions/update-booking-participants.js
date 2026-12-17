const { createClient } = require("@supabase/supabase-js");

const { manageParticipants } = require("./lib/booking-participants.cjs");
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

function response(statusCode, data) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    body: JSON.stringify(data)
  };
}

function isAdmin(event) {
  return Boolean(event.headers["x-admin-token"] && event.headers["x-admin-token"] === process.env.ADMIN_TOKEN);
}

exports.handler = async function(event) {
  if (!["GET", "POST"].includes(event.httpMethod)) return response(405, { status: "error", message: "Method tidak diizinkan" });
  if (!isAdmin(event)) return response(401, { status: "error", message: "Akses admin ditolak" });
  try {
    const body = event.httpMethod === "POST" ? JSON.parse(event.body || "{}") : {};
    const id = Number(event.httpMethod === "GET" ? event.queryStringParameters?.id : body.id);
    return response(...await manageParticipants(supabase, event.httpMethod, id, body));
  } catch (error) {
    console.error("Admin booking participants:", error);
    return response(500, { status: "error", message: "Gagal memuat atau memperbarui peserta" });
  }
};

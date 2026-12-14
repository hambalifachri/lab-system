(function () {
  const escape = value => String(value ?? '-').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const date = value => value ? new Date(value + 'T00:00:00+07:00').toLocaleDateString('id-ID', { timeZone:'Asia/Jakarta', day:'numeric', month:'long', year:'numeric' }) : '-';
  const timestamp = value => new Date(value).toLocaleString('id-ID', { timeZone:'Asia/Jakarta', day:'numeric', month:'long', year:'numeric', hour:'2-digit', minute:'2-digit', hour12:false }) + ' WIB';
  const field = (label, value) => `<tr><th scope="row">${escape(label)}</th><td>${escape(value || '-')}</td></tr>`;
  window.renderBookingDocument = function (row, rules, code) {
    const root = document.getElementById('bookingDocument');
    const fixed = row.request_type === 'fixed_schedule';
    const status = {approved:'Disetujui',pending:'Menunggu persetujuan',rejected:'Ditolak',cancelled:'Dibatalkan'}[row.status] || row.status;
    const title = row.status === 'approved' ? 'Bukti Persetujuan Penggunaan Laboratorium' : 'Bukti Pengajuan Penggunaan Laboratorium';
    const category = {perkuliahan:'Perkuliahan / praktikum',ujian:'Ujian',pelatihan:'Pelatihan / workshop',lainnya:'Kegiatan lainnya'}[row.booking_category] || row.booking_category;
    const url = location.origin + '/booking-status?code=' + encodeURIComponent(code);
    const normalizedRules = rules.map(rule => String(rule).replace('login menggunakan NIM masing-masing', 'login menggunakan NIM atau nomor pegawai masing-masing').replace('menggunakan NIM masing-masing', 'menggunakan NIM atau nomor pegawai masing-masing'));
    root.innerHTML = `<header class="document-letterhead"><div><p class="document-unit">LABORATORIUM KOMPUTER</p><p class="document-faculty">Fakultas Teknik</p></div><div class="document-reference"><span>KODE BOOKING</span><strong>${escape(code)}</strong></div></header>
      <div class="document-title"><p>BUKTI BOOKING LABORATORIUM</p><h1>${title}</h1><span class="document-status">Status: ${escape(status)}</span></div>
      <section class="document-section"><h2>01 / Identitas Kegiatan</h2><table><tbody>${field('Penanggung jawab',row.borrower_name)}${field('Kelas / prodi / kegiatan',row.class_name)}${field('Jenis kegiatan',category)}${field('Jumlah peserta',`${row.participant_count} orang`)}${field('Keperluan',row.purpose)}</tbody></table></section>
      <section class="document-section"><h2>02 / Jadwal dan Ruangan</h2><table><tbody>${field('Ruangan',row.room_name)}${field('Jenis peminjaman',fixed?'Jadwal tetap semester':'Booking sekali')}${fixed ? field('Hari pelaksanaan',`Setiap ${row.day_name}`) + field('Periode berlaku',`${date(row.period_start)} s.d. ${date(row.period_end)}`) : field('Tanggal pelaksanaan',date(row.booking_date))}${field('Waktu',`${String(row.start_time || '').slice(0,5)} - ${String(row.end_time || '').slice(0,5)} WIB`)}${field('Semester / tahun akademik',fixed ? row.semester_label : `${row.academic_year || '-'} / ${{gasal:'Semester Gasal',genap:'Semester Genap',di_luar_periode:'Di luar periode'}[row.academic_period] || row.academic_period || '-'}`)}</tbody></table></section>
      ${row.admin_note ? `<section class="document-note"><h2>Catatan Pengelola</h2><p>${escape(row.admin_note)}</p></section>` : ''}
      ${normalizedRules.length ? `<section class="document-section document-rules"><h2>03 / Ketentuan Penggunaan</h2><ol>${normalizedRules.map(rule=>`<li>${escape(rule)}</li>`).join('')}</ol></section>` : ''}
      <section class="document-acceptance"><h2>Persetujuan Peraturan oleh Penanggung Jawab</h2><p>${row.rules_accepted_at ? `Persetujuan tercatat pada <strong>${escape(timestamp(row.rules_accepted_at))}</strong>.` : 'Persetujuan peraturan belum tercatat.'}</p><p>Catatan ini merupakan persetujuan peraturan penggunaan, bukan tanda tangan digital pengelola.</p></section>
      <footer class="document-footer"><p>Dokumen diterbitkan secara elektronik oleh sistem booking laboratorium. Status dapat berubah; periksa status terbaru melalui tautan berikut.</p><a href="${escape(url)}">${escape(url)}</a></footer>`;
    root.hidden = false;
    document.title = `${code} - Bukti Booking Laboratorium`;
  };
})();

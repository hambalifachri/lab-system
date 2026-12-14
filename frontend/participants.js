(function (root) {
  function validIdentity(number, type) {
    return type === 'mahasiswa' ? /^\d{11}$/.test(number) :
      ['dosen', 'staf'].includes(type) && /^\d{9}$/.test(number);
  }
  function identityType(number, type) {
    return String(type || (String(number).length === 9 ? 'dosen' : 'mahasiswa')).trim().toLowerCase();
  }
  function parseParticipants(text) {
    const lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    if (!lines.length) throw new Error('File peserta kosong.');
    const delimiter = lines[0].includes(';') ? ';' : ',';
    function cells(line) {
      const result = []; let cell = '', quoted = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          if (quoted && line[i + 1] === '"') { cell += '"'; i++; }
          else quoted = !quoted;
        } else if (char === delimiter && !quoted) { result.push(cell.trim()); cell = ''; }
        else cell += char;
      }
      if (quoted) throw new Error('Tanda kutip CSV tidak berpasangan.');
      result.push(cell.trim()); return result;
    }
    const header = cells(lines[0]).map(s => s.toLowerCase());
    const typed = header[0] === 'jenis';
    const hasHeader = typed || ['nim', 'nomor_identitas'].includes(header[0]);
    if (typed && header.join(',') !== 'jenis,nomor_identitas,nama') throw new Error('Gunakan header jenis,nomor_identitas,nama.');
    const records = lines.slice(hasHeader ? 1 : 0).map((line, index) => {
      const row = cells(line), nim = row[typed ? 1 : 0] || '';
      const jenis = identityType(nim, typed ? row[0] : '');
      // Legacy files may contain unquoted commas in academic titles.
      const nama = row.slice(typed ? 2 : 1).join(delimiter === ',' ? ', ' : '; ').trim();
      if (!validIdentity(nim, jenis) || !nama) throw new Error(`Baris ${index + (hasHeader ? 2 : 1)}: mahasiswa memakai NIM 11 digit; dosen/staf memakai nomor pegawai 9 digit, dan nama wajib diisi.`);
      return { nim, nama, jenis };
    });
    if (!records.length || records.length > 25) throw new Error('Isi 1-25 peserta per file.');
    if (new Set(records.map(r => r.nim)).size !== records.length) throw new Error('Nomor identitas peserta duplikat.');
    return records;
  }
  const api = { validIdentity, identityType, parseParticipants };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LabParticipants = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

export const maxFileBytes = 8 * 1024 * 1024;
export const fileTypes = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];

export class InputError extends Error {}

function field(value, limit) {
  if (typeof value !== 'string') return '';
  const clean = value.trim();
  if (clean.length > limit || /[\u0000-\u001f\u007f]/u.test(clean)) {
    throw new InputError('Check the length and formatting of your fields.');
  }
  return clean;
}

export function destination(kind, values) {
  if (kind === 'link') {
    const input = field(values.url, 2000);
    try {
      if (!input) throw new Error();
      const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(input) ? input : 'https://' + input);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || !url.hostname.includes('.')) {
        throw new Error();
      }
      return { url: url.href };
    } catch {
      throw new InputError('Enter a valid web address (https://example.com).');
    }
  }
  if (kind === 'contact') {
    const name = field(values.name, 120);
    const organization = field(values.organization, 120);
    const email = field(values.email, 200);
    const phone = field(values.phone, 50);
    if (!name) throw new InputError('Enter a contact name.');
    if (!email && !phone) throw new InputError('Add a phone number or an email.');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new InputError('Enter a valid email address.');
    if (phone && !/^\+?[\d ().-]{4,50}$/.test(phone)) throw new InputError('Enter a valid phone number.');
    return { name, organization, email, phone };
  }
  if (kind === 'file') {
    const filename = field(values.filename, 220);
    if (!filename || !fileTypes.includes(values.mime)) throw new InputError('Choose a PDF, JPG, PNG or WebP file.');
    return { filename, mime: values.mime };
  }
  throw new InputError('Choose a QR destination.');
}

export function detectFile(data) {
  const ascii = (start, end) => String.fromCharCode(...data.subarray(start, end));
  if (ascii(0, 5) === '%PDF-') return 'application/pdf';
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => data[index] === value)) return 'image/png';
  if (data[0] === 255 && data[1] === 216 && data[2] === 255) return 'image/jpeg';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export function dailyScans(rows, now = new Date()) {
  const counts = new Map(rows.map(({ day, count }) => [day, Number(count)]));
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(now.getTime() - (6 - index) * 86_400_000).toISOString().slice(0, 10);
    return { day, count: counts.get(day) ?? 0 };
  });
}

export function vcard(contact) {
  const escape = (value) => value.replaceAll('\\', '\\\\').replaceAll(';', '\\;').replaceAll(',', '\\,');
  const encoder = new TextEncoder();
  const fold = (line) => {
    let width = 0;
    return Array.from(line, (character) => {
      const size = encoder.encode(character).length;
      if (width + size <= 75) { width += size; return character; }
      width = size + 1;
      return '\r\n ' + character;
    }).join('');
  };
  return [
    'BEGIN:VCARD', 'VERSION:3.0', 'FN:' + escape(contact.name), 'N:;' + escape(contact.name) + ';;;',
    contact.organization && 'ORG:' + escape(contact.organization),
    contact.phone && 'TEL;TYPE=CELL:' + escape(contact.phone),
    contact.email && 'EMAIL:' + escape(contact.email), 'END:VCARD', ''
  ].filter((value, index, list) => value || index === list.length - 1).map(fold).join('\r\n');
}

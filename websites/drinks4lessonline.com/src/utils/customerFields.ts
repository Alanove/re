/** Lebanon local numbers are 8 digits. Accepts +961, 00961, and a leading 0. */
export function lebanonPhoneDigits(value: string): string | null {
  const digits = String(value || '').replace(/\D/g, '');
  let local = digits;
  if (local.startsWith('00961')) local = local.slice(5);
  else if (local.startsWith('961')) local = local.slice(3);
  if (local.startsWith('0')) local = local.slice(1);
  return /^\d{8}$/.test(local) ? local : null;
}

/** Accepts dd/mm/yyyy or yyyy-mm-dd. Returns YYYY-MM-DD when the person is 18 or older. */
export function parseAdultDob(value: string): string | null {
  const trimmed = String(value || '').trim();
  const dmy = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  let day = 0;
  let month = 0;
  let year = 0;
  if (dmy) {
    day = Number(dmy[1]);
    month = Number(dmy[2]);
    year = Number(dmy[3]);
  } else if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  } else {
    return null;
  }
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  const cutoff = new Date();
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setFullYear(cutoff.getFullYear() - 18);
  if (date > cutoff) return null;
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function formatDob(value: string | null | undefined): string {
  if (!value) return '';
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
  if (!iso) return '';
  return `${iso[3]}/${iso[2]}/${iso[1]}`;
}

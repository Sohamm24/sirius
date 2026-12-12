import { ACCEPTED_FILE_EXTENSIONS } from '../config/templates';

export function formatInrCompact(amount: number): string {
  if (amount >= 100000) {
    const lakhs = amount / 100000;
    const formatted = Number.isInteger(lakhs)
      ? lakhs.toString()
      : lakhs.toFixed(1).replace(/\.0$/, '');
    return `₹${formatted} lakh`;
  }
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function formatInrExact(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateSpreadsheetFile(file: File): string | null {
  const lowerName = file.name.toLowerCase();
  const hasValidExt = ACCEPTED_FILE_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext)
  );
  if (!hasValidExt) {
    return `Unsupported file format for "${file.name}". Please select a .csv, .xlsx, or .xls file.`;
  }
  if (file.size === 0) {
    return `File "${file.name}" appears to be empty (0 bytes). Please choose a valid data file.`;
  }
  return null;
}

export function formatDayOrdinalDate(date: Date): string {
  const day = date.getDate();
  const months = [
    'january',
    'february',
    'march',
    'april',
    'may',
    'june',
    'july',
    'august',
    'september',
    'october',
    'november',
    'december',
  ];
  const suffix =
    day % 10 === 1 && day !== 11
      ? 'st'
      : day % 10 === 2 && day !== 12
        ? 'nd'
        : day % 10 === 3 && day !== 13
          ? 'rd'
          : 'th';
  return `${day}${suffix} ${months[date.getMonth()]}`;
}

// Country data: phone rules, default currency, number formatting and tax-ID label.
// To add a country, add one entry here (and a test in tests/logic.test.mjs).
//   dial:   country calling code (digits only)
//   trunk:  national prefix people type before a local number ('0' in most countries)
//   mobile: regex for the national mobile number, after removing the trunk prefix
//   groups: how to space the national number for display
//   tax:    label for the tax number printed on bills; taxRe validates it (otherwise loose check)

export const GST_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

const R = (code, name, flag, dial, trunk, mobile, groups, phonePh, currency, locale, tax, taxPh = '') =>
  ({ code, name, flag, dial, trunk, mobile, groups, phonePh, currency, locale, tax, taxPh });

export const REGIONS = [
  { ...R('IN', 'India', '🇮🇳', '91', '0', /^[6-9]\d{9}$/, [5, 5], '98765 43210', 'INR', 'en-IN', 'GSTIN', '29ABCDE1234F1Z5'), taxRe: GST_RE, tollPh: '1800 425 4026' },
  R('US', 'United States', '🇺🇸', '1', '', /^[2-9]\d{2}[2-9]\d{6}$/, [3, 3, 4], '415 555 0123', 'USD', 'en-US', 'Tax ID'),
  R('CA', 'Canada', '🇨🇦', '1', '', /^[2-9]\d{2}[2-9]\d{6}$/, [3, 3, 4], '416 555 0123', 'CAD', 'en-CA', 'GST/HST number'),
  R('GB', 'United Kingdom', '🇬🇧', '44', '0', /^7\d{9}$/, [4, 6], '7700 900123', 'GBP', 'en-GB', 'VAT number', 'GB123456789'),
  R('IE', 'Ireland', '🇮🇪', '353', '0', /^8\d{8}$/, [2, 3, 4], '85 123 4567', 'EUR', 'en-IE', 'VAT number'),
  R('AE', 'United Arab Emirates', '🇦🇪', '971', '0', /^5\d{8}$/, [2, 3, 4], '50 123 4567', 'AED', 'en-AE', 'TRN'),
  R('SA', 'Saudi Arabia', '🇸🇦', '966', '0', /^5\d{8}$/, [2, 3, 4], '51 234 5678', 'SAR', 'en-SA', 'VAT number'),
  R('QA', 'Qatar', '🇶🇦', '974', '', /^[3-7]\d{7}$/, [4, 4], '3312 3456', 'QAR', 'en-QA', 'Tax number'),
  R('KW', 'Kuwait', '🇰🇼', '965', '', /^[569]\d{7}$/, [4, 4], '5012 3456', 'KWD', 'en-KW', 'Tax number'),
  R('OM', 'Oman', '🇴🇲', '968', '', /^[79]\d{7}$/, [4, 4], '9212 3456', 'OMR', 'en-OM', 'VAT number'),
  R('BH', 'Bahrain', '🇧🇭', '973', '', /^[36]\d{7}$/, [4, 4], '3600 1234', 'BHD', 'en-BH', 'VAT number'),
  R('SG', 'Singapore', '🇸🇬', '65', '', /^[89]\d{7}$/, [4, 4], '8123 4567', 'SGD', 'en-SG', 'GST reg. no.'),
  R('MY', 'Malaysia', '🇲🇾', '60', '0', /^1\d{8,9}$/, [2, 3, 4], '12 345 6789', 'MYR', 'en-MY', 'SST number'),
  R('AU', 'Australia', '🇦🇺', '61', '0', /^4\d{8}$/, [3, 3, 3], '412 345 678', 'AUD', 'en-AU', 'ABN'),
  R('NZ', 'New Zealand', '🇳🇿', '64', '0', /^2\d{7,9}$/, [2, 3, 4], '21 123 4567', 'NZD', 'en-NZ', 'GST number'),
  R('NP', 'Nepal', '🇳🇵', '977', '', /^9[78]\d{8}$/, [3, 7], '984 1234567', 'NPR', 'en-NP', 'PAN/VAT no.'),
  R('LK', 'Sri Lanka', '🇱🇰', '94', '0', /^7\d{8}$/, [2, 3, 4], '71 234 5678', 'LKR', 'en-LK', 'VAT number'),
  R('BD', 'Bangladesh', '🇧🇩', '880', '0', /^1[3-9]\d{8}$/, [4, 6], '1712 345678', 'BDT', 'en-BD', 'BIN'),
  R('PK', 'Pakistan', '🇵🇰', '92', '0', /^3\d{9}$/, [3, 7], '301 2345678', 'PKR', 'en-PK', 'NTN'),
  R('ZA', 'South Africa', '🇿🇦', '27', '0', /^[6-8]\d{8}$/, [2, 3, 4], '71 123 4567', 'ZAR', 'en-ZA', 'VAT number'),
  R('KE', 'Kenya', '🇰🇪', '254', '0', /^[17]\d{8}$/, [3, 6], '712 345678', 'KES', 'en-KE', 'KRA PIN'),
  R('NG', 'Nigeria', '🇳🇬', '234', '0', /^[789][01]\d{8}$/, [3, 3, 4], '802 123 4567', 'NGN', 'en-NG', 'TIN'),
  R('DE', 'Germany', '🇩🇪', '49', '0', /^1[5-7]\d{8,9}$/, [3, 8], '151 23456789', 'EUR', 'de-DE', 'USt-IdNr.'),
  R('FR', 'France', '🇫🇷', '33', '0', /^[67]\d{8}$/, [1, 2, 2, 2, 2], '6 12 34 56 78', 'EUR', 'fr-FR', 'N° TVA'),
  R('NL', 'Netherlands', '🇳🇱', '31', '0', /^6\d{8}$/, [1, 8], '6 12345678', 'EUR', 'nl-NL', 'BTW-nummer'),
  R('IT', 'Italy', '🇮🇹', '39', '', /^3\d{8,9}$/, [3, 3, 4], '312 345 6789', 'EUR', 'it-IT', 'Partita IVA'),
  R('ES', 'Spain', '🇪🇸', '34', '', /^[67]\d{8}$/, [3, 3, 3], '612 345 678', 'EUR', 'es-ES', 'NIF/IVA'),
  R('JP', 'Japan', '🇯🇵', '81', '0', /^[789]0\d{8}$/, [2, 4, 4], '90 1234 5678', 'JPY', 'ja-JP', 'Invoice reg. no.'),
  R('XX', 'Other country', '🌐', '', '', null, [], '+CC number', 'USD', 'en', 'Tax number'),
];

export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SAR', 'QAR', 'KWD', 'OMR', 'BHD', 'SGD', 'MYR', 'AUD', 'NZD', 'CAD',
  'NPR', 'LKR', 'BDT', 'PKR', 'ZAR', 'KES', 'NGN', 'JPY', 'CNY', 'HKD', 'CHF', 'SEK', 'NOK', 'DKK', 'THB', 'IDR', 'PHP'];

export const regionByCode = (c) => REGIONS.find((r) => r.code === c) || null;
export const validCurrency = (c) => typeof c === 'string' && CURRENCIES.includes(c);

const TZ = {
  'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Europe/London': 'GB', 'Europe/Dublin': 'IE', 'Asia/Dubai': 'AE', 'Asia/Riyadh': 'SA',
  'Asia/Qatar': 'QA', 'Asia/Kuwait': 'KW', 'Asia/Muscat': 'OM', 'Asia/Bahrain': 'BH', 'Asia/Singapore': 'SG', 'Asia/Kuala_Lumpur': 'MY',
  'Pacific/Auckland': 'NZ', 'Asia/Kathmandu': 'NP', 'Asia/Katmandu': 'NP', 'Asia/Colombo': 'LK', 'Asia/Dhaka': 'BD', 'Asia/Karachi': 'PK',
  'Africa/Johannesburg': 'ZA', 'Africa/Nairobi': 'KE', 'Africa/Lagos': 'NG', 'Europe/Berlin': 'DE', 'Europe/Paris': 'FR',
  'Europe/Amsterdam': 'NL', 'Europe/Rome': 'IT', 'Europe/Madrid': 'ES', 'Asia/Tokyo': 'JP',
  'America/Toronto': 'CA', 'America/Vancouver': 'CA', 'America/Edmonton': 'CA', 'America/Winnipeg': 'CA', 'America/Halifax': 'CA',
};

/** Best guess of the user's country from the device time zone, then language. Falls back to India. */
export function guessRegion() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (TZ[tz]) return TZ[tz];
    if (tz.startsWith('Australia/')) return 'AU';
    if (tz.startsWith('America/')) return 'US';
  } catch { /* ignore */ }
  const lang = (typeof navigator !== 'undefined' && navigator.language) || '';
  const cc = lang.split('-')[1]?.toUpperCase();
  return regionByCode(cc) ? cc : 'IN';
}

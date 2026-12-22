const CODES =
  'US CA GB AU NZ IE DE FR ES IT NL BE AT CH SE NO DK FI PT PL CZ GR HU RO BG HR SI SK EE LV LT LU MT CY IS JP KR SG HK TW MY TH PH ID VN IN AE SA IL TR ZA EG MA NG KE GH MX BR AR CL CO PE UY CR PA'.split(' ');

const names = new Intl.DisplayNames('en', { type: 'region' });

export const COUNTRIES = CODES.map((code) => ({ code, name: names.of(code) ?? code }));
export const COUNTRY_CODES = new Set(CODES);
export const countryName = (code: string) => (code === '*' ? 'Everywhere else' : (names.of(code) ?? code));

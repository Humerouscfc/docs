const CODES =
  'US CA GB AU NZ IE DE FR ES IT NL BE AT CH SE NO DK FI PT PL CZ GR HU RO BG HR SI SK EE LV LT LU MT CY IS JP KR SG HK TW MY TH PH ID VN IN AE SA IL TR ZA EG MA NG KE GH MX BR AR CL CO PE UY CR PA'.split(' ');

const names = new Intl.DisplayNames('en', { type: 'region' });

export const COUNTRIES = CODES.map((code) => ({ code, name: names.of(code) ?? code }));
export const COUNTRY_CODES = new Set(CODES);
export const countryName = (code: string) => (code === '*' ? 'Everywhere else' : (names.of(code) ?? code));

const list = (text: string) => text.split(',').map((entry) => entry.split(':') as [string, string]);

/** Countries where tax depends on the region, so it is picked from a list rather than typed. */
export const REGIONS: Record<string, [code: string, name: string][]> = {
  US: list(
    'AL:Alabama,AK:Alaska,AZ:Arizona,AR:Arkansas,CA:California,CO:Colorado,CT:Connecticut,DE:Delaware,DC:District of Columbia,FL:Florida,GA:Georgia,HI:Hawaii,ID:Idaho,IL:Illinois,IN:Indiana,IA:Iowa,KS:Kansas,KY:Kentucky,LA:Louisiana,ME:Maine,MD:Maryland,MA:Massachusetts,MI:Michigan,MN:Minnesota,MS:Mississippi,MO:Missouri,MT:Montana,NE:Nebraska,NV:Nevada,NH:New Hampshire,NJ:New Jersey,NM:New Mexico,NY:New York,NC:North Carolina,ND:North Dakota,OH:Ohio,OK:Oklahoma,OR:Oregon,PA:Pennsylvania,PR:Puerto Rico,RI:Rhode Island,SC:South Carolina,SD:South Dakota,TN:Tennessee,TX:Texas,UT:Utah,VT:Vermont,VA:Virginia,WA:Washington,WV:West Virginia,WI:Wisconsin,WY:Wyoming',
  ),
  CA: list(
    'AB:Alberta,BC:British Columbia,MB:Manitoba,NB:New Brunswick,NL:Newfoundland and Labrador,NS:Nova Scotia,NT:Northwest Territories,NU:Nunavut,ON:Ontario,PE:Prince Edward Island,QC:Quebec,SK:Saskatchewan,YT:Yukon',
  ),
  AU: list('ACT:Australian Capital Territory,NSW:New South Wales,NT:Northern Territory,QLD:Queensland,SA:South Australia,TAS:Tasmania,VIC:Victoria,WA:Western Australia'),
};

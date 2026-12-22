const list = (text: string) => text.split(',').map((entry) => entry.split(':') as [string, string]);

// Spelled out rather than taken from Intl.DisplayNames, whose wording differs between Node and browsers and breaks hydration.
export const COUNTRIES = list(
  'US:United States,CA:Canada,GB:United Kingdom,AU:Australia,NZ:New Zealand,AR:Argentina,AT:Austria,BE:Belgium,BR:Brazil,BG:Bulgaria,CL:Chile,CO:Colombia,CR:Costa Rica,HR:Croatia,CY:Cyprus,CZ:Czechia,DK:Denmark,EG:Egypt,EE:Estonia,FI:Finland,FR:France,DE:Germany,GH:Ghana,GR:Greece,HK:Hong Kong,HU:Hungary,IS:Iceland,IN:India,ID:Indonesia,IE:Ireland,IL:Israel,IT:Italy,JP:Japan,KE:Kenya,LV:Latvia,LT:Lithuania,LU:Luxembourg,MY:Malaysia,MT:Malta,MX:Mexico,MA:Morocco,NL:Netherlands,NG:Nigeria,NO:Norway,PA:Panama,PE:Peru,PH:Philippines,PL:Poland,PT:Portugal,RO:Romania,SA:Saudi Arabia,SG:Singapore,SK:Slovakia,SI:Slovenia,ZA:South Africa,KR:South Korea,ES:Spain,SE:Sweden,CH:Switzerland,TW:Taiwan,TH:Thailand,TR:Turkey,AE:United Arab Emirates,UY:Uruguay,VN:Vietnam',
).map(([code, name]) => ({ code, name }));

const names = new Map(COUNTRIES.map((c) => [c.code, c.name]));
export const COUNTRY_CODES = new Set(names.keys());
export const countryName = (code: string) => (code === '*' ? 'Everywhere else' : (names.get(code) ?? code));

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

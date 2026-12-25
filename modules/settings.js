import { f } from './dsl.js';
// Saved per school. `open` forms may be read by every signed-in account; the rest are for administrators.
export default {
  collections: {}, screens: { 'sample-data': { title: 'Sample Data', custom: 'sample', adminOnly: true } },
  settings: {
    'school-profile': { title: 'School Profile', open: true, about: 'Used on certificates, receipts, report cards and every printed page.',
      fields: f('name|School name|text?; tagline|Tagline|text?; logo|Logo|image?; phone|Phone|text?; email|Email|email?; website|Website|url?; address|Address|textarea?; city|City|text?; registration|Registration number|text?; board|Board or affiliation|text?; principal|Principal name|text?; established|Established year|text?') },
    localization: { title: 'Localization', open: true, about: 'Currency and dates used across the software.',
      fields: f('currency|Currency symbol|Rs,$,£,€,AED,SAR?; country|Country|text?; timezone|Time zone|text?; dateFormat|Date format|31 Dec 2026,31/12/2026,12/31/2026,2026-12-31?; weekStart|Week starts on|Monday,Sunday,Saturday?; weekend|Weekend|Sunday,Saturday and Sunday,Friday?; paper|Paper size|A4,Letter?'),
      defaults: { currency: 'Rs', dateFormat: '31 Dec 2026', weekStart: 'Monday', weekend: 'Sunday', paper: 'A4' } },
  },
};

import { INITIAL_DONORS } from './src/data/initialDonors.ts';

const incomplete = INITIAL_DONORS.filter(d => {
  const phone = d.phone ? d.phone.trim() : '';
  const hasPhone = phone !== '' && !phone.includes('XXXXXXXXX');
  const hasFb = d.facebookURL && d.facebookURL.trim() !== '';
  const hasWa = d.whatsapp && d.whatsapp.trim() !== '';
  const hasEmail = d.email && d.email.trim() !== '';
  return !hasPhone && !hasFb && !hasWa && !hasEmail;
});

console.log('Incomplete donors count:', incomplete.length);
console.log('Incomplete donors:', incomplete.map(d => ({ uid: d.uid, name: d.name, phone: d.phone, fb: d.facebookURL })));

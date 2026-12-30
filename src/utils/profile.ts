import { Donor } from '../types';

/**
 * Checks if a name is non-empty (names are allowed in any language).
 */
export const isBengaliName = (text: string): boolean => {
  return Boolean(text && text.trim().length > 0);
};

/**
 * Checks if a donor/user has submitted basic required details: Name, Blood Group, and Phone number.
 */
export const hasSubmittedBasicInfo = (donor: Partial<Donor> | null | undefined): boolean => {
  if (!donor) return false;
  const name = donor.name ? donor.name.trim() : '';
  const bloodGroup = donor.bloodGroup ? donor.bloodGroup.trim() : '';
  const phone = donor.phone ? donor.phone.trim() : '';
  
  const validName = name.length >= 2;
  const validBloodGroup = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Bombay Blood Group'].includes(bloodGroup);
  const validPhone = phone.length >= 10 && !phone.includes('XXXXXXXXX');
  
  return Boolean(validName && validBloodGroup && validPhone);
};

/**
 * Checks if a donor has filled 100% of their profile information.
 */
export const is100PercentProfileComplete = (donor: Donor | null | undefined): boolean => {
  if (!donor) return false;
  
  const nameOk = !!(donor.name && donor.name.trim() !== '');
  const phoneOk = !!(donor.phone && donor.phone.trim().length >= 10);
  const bloodOk = !!(donor.bloodGroup && donor.bloodGroup.trim() !== '');
  const divisionOk = !!(donor.division && donor.division.trim() !== '');
  const districtOk = !!(donor.district && donor.district.trim() !== '');
  const upazilaOk = !!(donor.upazila && donor.upazila.trim() !== '');
  const areaOk = !!((donor.area && donor.area.trim() !== '') || (donor.union && donor.union.trim() !== ''));
  const photoOk = !!((donor.photoURL && donor.photoURL.trim() !== '') || (donor.facebookURL && donor.facebookURL.trim() !== ''));
  
  return nameOk && phoneOk && bloodOk && divisionOk && districtOk && upazilaOk && areaOk && photoOk;
};

/**
 * Determines whether a donor gets the blue verification badge.
 * A blue badge is awarded automatically if 100% profile information is filled,
 * or if explicitly verified by an admin.
 */
export const hasBlueBadge = (donor: Donor | null | undefined): boolean => {
  if (!donor) return false;
  if (donor.isVerified) return true;
  return is100PercentProfileComplete(donor);
};

/**
 * Safely extracts a numeric timestamp (in milliseconds) from a donor's
 * createdAt or updatedAt field (supporting ISO strings, numbers, Firestore Timestamps, etc.).
 * If no date exists, falls back to numeric ID if available, or 0.
 */
export const getDonorTimestamp = (donor: Donor | null | undefined): number => {
  if (!donor) return 0;

  const parseValue = (val: any): number => {
    if (!val) return 0;
    if (typeof val === 'number') return val;
    if (typeof val === 'object' && typeof val.seconds === 'number') {
      return val.seconds * 1000;
    }
    if (typeof val === 'string') {
      const parsed = new Date(val).getTime();
      if (!isNaN(parsed)) return parsed;
    }
    if (val instanceof Date) {
      const parsed = val.getTime();
      if (!isNaN(parsed)) return parsed;
    }
    return 0;
  };

  const createdTime = parseValue(donor.createdAt);
  if (createdTime > 0) return createdTime;

  const updatedTime = parseValue(donor.updatedAt);
  if (updatedTime > 0) return updatedTime;

  // Fallback for initial static donors with uids like "sd_1", "sd_2", ... "sd_83"
  if (donor.uid && typeof donor.uid === 'string' && donor.uid.startsWith('sd_')) {
    const num = parseInt(donor.uid.replace('sd_', ''), 10);
    if (!isNaN(num)) return num; // sd_83 is newer than sd_1
  }

  return 0;
};

const ONLINE_TIMEOUT_MS = 5 * 60 * 1000;

/**
 * Checks whether a donor/user is currently online.
 * Returns true if it is the current signed-in user, or if isOnline is not explicitly false
 * and lastActiveAt was recorded within the last 5 minutes.
 */
export const isUserOnline = (
  donor: Partial<Donor> | null | undefined,
  currentUid?: string | null
): boolean => {
  if (!donor) return false;
  if (currentUid && donor.uid === currentUid) return true;
  if (donor.isOnline === false) return false;

  const raw: any = donor.lastActiveAt;
  if (!raw) return false;

  let ts = 0;
  if (typeof raw === 'number') {
    ts = raw;
  } else if (typeof raw === 'object' && typeof raw.seconds === 'number') {
    ts = raw.seconds * 1000;
  } else if (typeof raw === 'string') {
    const parsed = new Date(raw).getTime();
    if (!isNaN(parsed)) ts = parsed;
  }

  if (ts <= 0) return false;
  return Date.now() - ts < ONLINE_TIMEOUT_MS;
};


export interface Admin {
  id?: string;
  email: string;
  password?: string;
  name?: string;
  role: 'super_admin' | 'admin';
  createdAt?: any;
}

export interface MergeLog {
  id?: string;
  timestamp: any;
  adminName: string;
  adminEmail: string;
  oldDonorName: string;
  newUserName: string;
  oldDonorId: string;
  newUserUid: string;
  details: Record<string, 'old' | 'new'>;
}

export interface Donor {
  id?: string;
  name: string;
  photoURL?: string | null;
  phone: string;
  email?: string;
  bloodGroup: string;
  lastDonationDate?: string;
  donationHistory?: string[];
  division?: string;
  district?: string;
  upazila?: string;
  union?: string;
  area: string;
  // Permanent Address Fields
  permDivision?: string;
  permDistrict?: string;
  permUpazila?: string;
  permUnion?: string;
  permArea?: string;
  locationType?: 'city_corporation' | 'union';
  facebookURL?: string;
  uid: string;
  isProfileComplete?: boolean;
  createdAt?: string;
  updatedAt?: string;
  averageRating?: number;
  totalReviews?: number;
  donationCount?: number;
  verificationStatus?: 'none' | 'pending' | 'verified' | 'rejected';
  isVerified?: boolean;
  isClaimed?: boolean;
  claimedBy?: string;
  theme?: 'light' | 'dark';
  ownReferralCode?: string;
  username?: string;
  referredBy?: string;
  referralCount?: number;
  location?: { lat: number; lng: number };
  bookmarks?: string[];
  lastDonationReminderDate?: string;
  secondaryPhone?: string;
  whatsapp?: string;
  imo?: string;
  coverURL?: string;
  instagramURL?: string;
  isOnline?: boolean;
  lastActiveAt?: number;
  organizationName?: string;
  organizationId?: string;
}

export interface VolunteerOrganization {
  id?: string;
  name: string;
  logoURL?: string;
  facebookPageURL?: string;
  facebookGroupURL?: string;
  phone?: string;
  officeAddress?: string;
  status: 'pending' | 'approved' | 'rejected';
  submittedByUid: string;
  submittedByName: string;
  createdAt?: any;
  reviewedAt?: string;
}

export interface Claim {
  id?: string;
  newUserUid: string;
  newUserName: string;
  newUserEmail: string;
  oldDonorId: string;
  oldDonorName: string;
  status: 'pending' | 'merged' | 'rejected';
  createdAt: any;
}

export interface Review {
  id: string;
  donorUid: string;
  reviewerUid: string;
  reviewerName: string;
  reviewerPhotoURL?: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface MergeLog {
  id?: string;
  claimId: string;
  adminId: string;
  adminEmail: string;
  oldDonorId: string;
  newDonorUid: string;
  mergedAt: any;
}

export interface BloodRequest {
  id?: string;
  patientName: string;
  patientProblem: string;
  patientAddress?: string; // Legacy field
  patientDivision?: string;
  patientDistrict?: string;
  patientUpazila?: string;
  patientUnion?: string;
  patientArea?: string;
  bloodGroup: string;
  amount: number;
  hemoglobin: number;
  hospital: string;
  donationTime: string; // date-time string
  contactName: string;
  contactPhone: string;
  contactRelation: string;
  referenceName?: string;
  referenceFbId?: string;
  referencePhone?: string;
  status: 'Pending' | 'Completed';
  isUrgent?: boolean;
  requesterUid?: string;
  createdAt?: any;
  updatedAt?: any;
  location?: { lat: number; lng: number };
}

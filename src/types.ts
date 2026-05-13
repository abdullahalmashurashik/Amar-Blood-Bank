export interface Admin {
  id?: string;
  email: string;
  password?: string;
  role: 'super_admin' | 'admin';
  createdAt?: any;
}

export interface Donor {
  id?: string;
  name: string;
  photoURL: string | null;
  phone: string;
  email: string;
  bloodGroup: string;
  lastDonationDate: string;
  donationHistory: string[];
  division?: string;
  district?: string;
  upazila?: string;
  union?: string;
  area: string;
  locationType?: 'city_corporation' | 'union';
  facebookURL?: string;
  uid: string;
  isProfileComplete?: boolean;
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
}

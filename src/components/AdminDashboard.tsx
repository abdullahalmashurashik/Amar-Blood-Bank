import React, { useState, useEffect } from 'react';
import { jsPDF } from 'jspdf';
import ProfileMergeModal from '@/src/components/ProfileMergeModal';
import AdminAccountMergeModal from '@/src/components/AdminAccountMergeModal';
import { Donor, BloodRequest, Admin, Claim, MergeLog } from '@/src/types';
import { doc, deleteDoc, updateDoc, collection, addDoc, onSnapshot, serverTimestamp, setDoc, getDoc, query, orderBy, limit } from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from '@/src/lib/firebase';
import { PATIENT_PROBLEMS, MUKTAGACHA_DATA, LOCATIONS, UPAZILAS, UNIONS } from '@/src/constants';
import CustomSelect from '@/src/components/ui/CustomSelect';
import { Trash2, CheckCircle2, UserPlus, Clock, Search, Edit2, X, Save, ShieldCheck, Mail, Lock, Download, Menu, LogOut, ArrowLeft, ArrowRight, History, Contact, Droplet, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { selectMultipleContacts } from '@/src/utils/contactPicker';
import ContactPickerModal, { PhoneContact } from '@/src/components/ContactPickerModal';
import { compressImage } from '@/src/lib/imageUtils';
import LocationPickerMap from '@/src/components/LocationPickerMap';
import { is100PercentProfileComplete, hasBlueBadge, getDonorTimestamp, isBengaliName } from '@/src/utils/profile';

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, AreaChart, Area } from 'recharts';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const RELATIONS = ['নিজে', 'ভাই', 'বোন', 'ছেলে', 'মেয়ে', 'বাবা', 'মা', 'বন্ধু', 'আত্মীয়'];

function getFacebookPhotoURL(url: string | null | undefined): string | null {
  if (!url) return null;
  const cleanUrl = url.trim();
  if (cleanUrl.includes('graph.facebook.com')) return cleanUrl;
  
  try {
    const urlObj = new URL(cleanUrl);
    if (urlObj.hostname.includes('facebook.com')) {
      const idParam = urlObj.searchParams.get('id');
      if (idParam) {
        return `https://graph.facebook.com/${idParam}/picture?type=large`;
      }
      const pathParts = urlObj.pathname.split('/').filter(Boolean);
      if (pathParts.length > 0) {
        const username = pathParts[0];
        if (username && username !== 'profile.php' && username !== 'share' && username !== 'sharer' && username !== 'people' && username !== 'groups') {
          return `https://graph.facebook.com/${username}/picture?type=large`;
        }
        if (username === 'people' && pathParts.length >= 2) {
          const possibleUsername = pathParts[1];
          if (possibleUsername) return `https://graph.facebook.com/${possibleUsername}/picture?type=large`;
        }
      }
    }
  } catch (e) {
    if (/^\d+$/.test(cleanUrl)) {
      return `https://graph.facebook.com/${cleanUrl}/picture?type=large`;
    }
  }
  return null;
}

const getClosestMuktagachaLocation = (lat: number, lng: number) => {
  const unionCoords: Record<string, { lat: number, lng: number }> = {
    "মুক্তাগাছা পৌরসভা": { lat: 24.7570, lng: 90.2640 },
    "দুল্লা": { lat: 24.7081, lng: 90.2312 },
    "বড়গ্রাম": { lat: 24.7930, lng: 90.2920 },
    "তারাটি": { lat: 24.8150, lng: 90.2450 },
    "কুমারগাতা": { lat: 24.7310, lng: 90.2850 },
    "বাঁশাটি": { lat: 24.7450, lng: 90.2100 },
    "মানকোন": { lat: 24.7830, lng: 90.2410 },
    "ঘোগা": { lat: 24.6850, lng: 90.2780 },
    "দাওগাঁও": { lat: 24.8320, lng: 90.1750 },
    "কাশিমপুর": { lat: 24.7920, lng: 90.1980 },
    "খেরুয়াজানী": { lat: 24.7010, lng: 90.1820 }
  };

  let closestUnion = "মুক্তাগাছা পৌরসভা";
  let closestVillage = "";
  let minDistance = Infinity;

  for (const [unionName, coords] of Object.entries(unionCoords)) {
    const villages = MUKTAGACHA_DATA[unionName as keyof typeof MUKTAGACHA_DATA] || [];
    villages.forEach((village, idx) => {
      // Golden Spiral distribution
      const angle = (idx * 137.5) * Math.PI / 180;
      const r = 0.002 + 0.009 * (idx / Math.max(1, villages.length));
      const vLat = coords.lat + r * Math.sin(angle);
      const vLng = coords.lng + r * Math.cos(angle);

      const dist = Math.hypot(lat - vLat, lng - vLng);
      if (dist < minDistance) {
        minDistance = dist;
        closestUnion = unionName;
        closestVillage = village;
      }
    });
  }

  // Fallback if no village found
  if (!closestVillage) {
    closestVillage = (MUKTAGACHA_DATA[closestUnion as keyof typeof MUKTAGACHA_DATA] || [])[0] || "";
  }

  return {
    division: "ময়মনসিংহ",
    district: "ময়মনসিংহ",
    upazila: "মুক্তাগাছা",
    union: closestUnion,
    area: closestVillage
  };
};

export default function AdminDashboard({ donors, bloodRequests, onUpdate, currentAdmin, onBack, onLogout }: { donors: Donor[], bloodRequests: BloodRequest[], onUpdate: () => void, currentAdmin: Admin, onBack: () => void, onLogout: () => void }) {
  const [activeTab, setActiveTab] = useState<'donors' | 'requests' | 'admins' | 'claims' | 'logs' | 'analytics' | 'incomplete_profiles' | 'cleaning_logs'>('donors');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [donorSearch, setDonorSearch] = useState('');
  const [logSearch, setLogSearch] = useState('');
  const [logFilterAdminEmail, setLogFilterAdminEmail] = useState('All');
  const [adminContactFilter, setAdminContactFilter] = useState<'all' | 'incomplete'>('all');
  const [cleaningLogs, setCleaningLogs] = useState<any[]>([]);
  
  // Admin Management State
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');

  const isSuperAdmin = currentAdmin.role === 'super_admin';

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'cleaning_logs'), (snapshot) => {
      setCleaningLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => {
      console.error("Cleaning logs listener error:", error);
    });
    return unsub;
  }, []);

  // Data for Analytics Charts
  const bloodGroupData = BLOOD_GROUPS.map(bg => ({
    name: bg,
    value: donors.filter(d => d.bloodGroup === bg).length
  }));

  const CHART_COLORS = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316'];

  const last6Months = Array.from({ length: 6 }).map((_, i) => {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    return {
      name: d.toLocaleString('bn-BD', { month: 'short' }),
      requests: 0,
      completed: 0,
      month: d.getMonth(),
      year: d.getFullYear()
    };
  }).reverse();

  bloodRequests.forEach(req => {
    if (!req.createdAt) return;
    const date = new Date((req.createdAt as any)?.seconds ? (req.createdAt as any).seconds * 1000 : (req.createdAt as any));
    const monthData = last6Months.find(m => m.month === date.getMonth() && m.year === date.getFullYear());
    if (monthData) {
      monthData.requests++;
      if (req.status === 'Completed') monthData.completed++;
    }
  });

  useEffect(() => {
    if (isSuperAdmin && activeTab === 'admins') {
       const unsub = onSnapshot(collection(db, 'admins'), (snapshot) => {
         setAdmins(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Admin)));
       }, (error) => {
         console.error("Admins listener error:", error);
       });
       return unsub;
    }
  }, [isSuperAdmin, activeTab]);

  const handleAddAdmin = async () => {
    if (!newAdminEmail || !newAdminPassword) {
        alert('ইমেইল এবং পাসওয়ার্ড প্রদান করুন');
        return;
    }
    setLoading(true);
    try {
      const adminEmail = newAdminEmail.toLowerCase().trim();
      await setDoc(doc(db, 'admins', adminEmail), {
        email: adminEmail,
        password: newAdminPassword,
        role: 'admin',
        createdAt: serverTimestamp()
      });
      setNewAdminEmail('');
      setNewAdminPassword('');
      alert('নতুন এডমিন সফলভাবে যোগ করা হয়েছে');
    } catch (e: any) {
      console.error(e);
      alert('এডমিন যোগ করতে ব্যর্থ হয়েছে: ' + (e.message || 'Unknown error'));
    } finally {
      setLoading(false);
    }
  }

  const handleDeleteAdmin = async (id: string) => {
     if (confirm('এই এডমিনকে মুছে ফেলতে চান?')) {
        try {
          await deleteDoc(doc(db, 'admins', id));
        } catch (e: any) {
          alert('ডিলিট করতে ব্যর্থ: ' + (e.message || 'Permission denied'));
        }
     }
  }
  
  // Editing State
  const [editingDonorId, setEditingDonorId] = useState<string | null>(null);
  const [editDonorData, setEditDonorData] = useState<Partial<Donor>>({});
  
  // Admin Add New Donor State
  const [showAddDonorForm, setShowAddDonorForm] = useState(false);
  const [newDonorData, setNewDonorData] = useState<Partial<Donor>>({
    name: '',
    phone: '',
    secondaryPhone: '',
    whatsapp: '',
    imo: '',
    email: '',
    facebookURL: '',
    photoURL: '',
    coverURL: '',
    bloodGroup: '',
    division: '',
    district: '',
    upazila: '',
    union: '',
    area: '',
    lastDonationDate: '',
  });

  const [pickedContacts, setPickedContacts] = useState<PhoneContact[]>([]);
  const [showContactPicker, setShowContactPicker] = useState(false);

  const [saveSuccess, setSaveSuccess] = useState(false);

  const handleAddDonorByAdmin = async () => {
    if (loading) return;

    if (newDonorData.name && newDonorData.name.trim() !== '' && !isBengaliName(newDonorData.name.trim())) {
      alert('অনুগ্রহ করে রক্তদাতার নাম শুধুমাত্র বাংলায় লিখুন');
      return;
    }

    setLoading(true);
    setSaveSuccess(false);
    try {
        console.log('Attempting to add donor with data:', newDonorData);
        let locationType: 'city_corporation' | 'union' | undefined;
        // Normalizing to ensure consistency with constants.ts (Mymensingh সদর/সিটি কর্পোরেশন)
        if (newDonorData.upazila === "ময়মনসিংহ সদর" && newDonorData.union === "ময়মনসিংহ সিটি কর্পোরেশন") {
            locationType = 'city_corporation';
        } else if (newDonorData.upazila === "ময়মনসিংহ সদর") {
            locationType = 'union';
        }

        const generatedUid = 'admin_' + Date.now().toString();

        const dataToSave = {
            name: newDonorData.name?.trim() || 'অজ্ঞাত সদস্য',
            phone: newDonorData.phone?.trim() || '',
            secondaryPhone: newDonorData.secondaryPhone?.trim() || '',
            whatsapp: newDonorData.whatsapp?.trim() || '',
            imo: newDonorData.imo?.trim() || '',
            email: newDonorData.email?.trim() || '',
            facebookURL: newDonorData.facebookURL?.trim() || '',
            photoURL: newDonorData.photoURL?.trim() || '',
            coverURL: newDonorData.coverURL?.trim() || '',
            bloodGroup: newDonorData.bloodGroup || '',
            division: newDonorData.division || '',
            district: newDonorData.district || '',
            upazila: newDonorData.upazila || '',
            union: newDonorData.union || '',
            area: newDonorData.area?.trim() || '',
            lastDonationDate: newDonorData.lastDonationDate || '',
            locationType: locationType || '',
            uid: generatedUid,
            donationHistory: newDonorData.lastDonationDate ? [newDonorData.lastDonationDate] : [],
            isProfileComplete: true, 
            createdAt: new Date().toISOString(),
            referralCount: 0,
            verificationStatus: 'none',
            donationCount: 0
        };

        console.log('Final data to save to Firestore:', dataToSave);
        await setDoc(doc(db, 'donors', generatedUid), dataToSave);
        console.log('Firestore setDoc successful');
        
        setSaveSuccess(true);
        onUpdate();
        
        // Success feedback before closing
        setTimeout(() => {
            setNewDonorData({
                name: '',
                phone: '',
                secondaryPhone: '',
                whatsapp: '',
                imo: '',
                email: '',
                facebookURL: '',
                photoURL: '',
                coverURL: '',
                bloodGroup: '',
                division: '',
                district: '',
                upazila: '',
                union: '',
                area: '',
                lastDonationDate: '',
            });
            setShowAddDonorForm(false);
            setSaveSuccess(false);
        }, 2000);
    } catch (e: any) {
        console.error('Error adding donor:', e);
        alert('যোগ করতে ব্যর্থ: ' + (e.message || 'Error'));
    } finally {
        setLoading(false);
    }
  };
  
  const [editingRequestId, setEditingRequestId] = useState<string | null>(null);
  const [editRequestData, setEditRequestData] = useState<Partial<BloodRequest>>({});
  const [claims, setClaims] = useState<Claim[]>([]);
  const [selectedClaim, setSelectedClaim] = useState<Claim | null>(null);
  const [mergeLogs, setMergeLogs] = useState<MergeLog[]>([]);

  useEffect(() => {
    const claimsPath = 'claims';
    const logsPath = 'merge_logs';

    const unsubscribeClaims = onSnapshot(collection(db, claimsPath), (snapshot) => {
      setClaims(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Claim)));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, claimsPath);
    });

    const unsubscribeLogs = onSnapshot(query(collection(db, logsPath), orderBy('timestamp', 'desc'), limit(50)), (snapshot) => {
      setMergeLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as MergeLog)));
    }, (error) => {
      console.error("Logs error:", error);
    });

    return () => {
      unsubscribeClaims();
      unsubscribeLogs();
    };
  }, []);

  const handleMergeProfileFinal = async (selections: Record<string, 'old' | 'new'>) => {
    if (!selectedClaim) return;
    
    setLoading(true);
    const donorPath = 'donors';
    const claimPath = 'claims';
    const logPath = 'merge_logs';

    try {
      const oldDonorSnap = await getDoc(doc(db, donorPath, selectedClaim.oldDonorId));
      const newUserSnap = await getDoc(doc(db, donorPath, selectedClaim.newUserUid));
      
      if (!oldDonorSnap.exists() || !newUserSnap.exists()) {
        alert('তথ্য পাওয়া যায়নি');
        return;
      }

      const oldData = oldDonorSnap.data() as Donor;
      const newData = newUserSnap.data() as Donor;

      // Merge Donation History
      const mergedHistory = [...(oldData.donationHistory || []), ...(newData.donationHistory || [])]
        .filter((v, i, a) => a.indexOf(v) === i)
        .sort();

      // Apply Selections
      const finalData: any = {
        donationHistory: mergedHistory,
        donationCount: Math.max(oldData.donationCount || 0, mergedHistory.length),
        isProfileComplete: true,
        lastDonationDate: mergedHistory[mergedHistory.length - 1] || oldData.lastDonationDate || newData.lastDonationDate || null,
        isClaimed: true,
        claimedBy: selectedClaim.newUserUid,
        isVerified: true, // Always true after admin merge
      };

      // Map selected fields
      Object.entries(selections).forEach(([field, side]) => {
        const key = field as keyof Donor;
        const val = side === 'old' ? (oldData as any)[key] : (newData as any)[key];
        if (val !== undefined && val !== null) {
          finalData[key] = val;
        }
      });

      // Remove any remaining undefined values to prevent Firestore error
      const cleanedData = Object.fromEntries(
        Object.entries(finalData).filter(([_, v]) => v !== undefined)
      );

      await updateDoc(doc(db, donorPath, selectedClaim.newUserUid), cleanedData);
      
      // 2. Log the merge
      await addDoc(collection(db, logPath), {
        timestamp: serverTimestamp(),
        adminName: currentAdmin.name || currentAdmin.email,
        adminEmail: currentAdmin.email,
        oldDonorName: oldData.name,
        newUserName: newData.name,
        oldDonorId: selectedClaim.oldDonorId,
        newUserUid: selectedClaim.newUserUid,
        details: selections
      });

      await deleteDoc(doc(db, donorPath, selectedClaim.oldDonorId));
      await deleteDoc(doc(db, claimPath, selectedClaim.id!));

      alert('সফলভাবে প্রোফাইল মার্জ করা হয়েছে!');
      setSelectedClaim(null);
      onUpdate();
    } catch (e: any) {
      handleFirestoreError(e, OperationType.WRITE, 'merge-claim-final');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteClaim = async (claimId: string) => {
    if (!claimId) return;
    setLoading(true);
    try {
      await deleteDoc(doc(db, 'claims', claimId));
      setClaims(prev => prev.filter(c => c.id !== claimId));
      if (selectedClaim?.id === claimId) {
        setSelectedClaim(null);
      }
      alert('ক্লেইম রিকোয়েস্টটি সফলভাবে ডিলিট করা হয়েছে!');
    } catch (error: any) {
      console.error('Error deleting claim:', error);
      handleFirestoreError(error, OperationType.DELETE, `claims/${claimId}`);
      alert('ক্লেইম ডিলিট করতে সমস্যা হয়েছে: ' + (error?.message || 'অনুগ্রহ করে আবার চেষ্টা করুন'));
    } finally {
      setLoading(false);
    }
  };

  const [showAdminMergeModal, setShowAdminMergeModal] = useState(false);

  const handleCleanIncompleteContacts = async () => {
    const incomplete = donors.filter(d => {
      const phone = d.phone ? d.phone.trim() : '';
      const hasPhone = phone !== '' && !phone.includes('XXXXXXXXX');
      const hasFb = d.facebookURL && d.facebookURL.trim() !== '';
      const hasWa = d.whatsapp && d.whatsapp.trim() !== '';
      const hasEmail = d.email && d.email.trim() !== '';
      return !hasPhone && !hasFb && !hasWa && !hasEmail;
    });

    if (incomplete.length === 0) {
      alert('কোনো অসম্পূর্ণ কন্টাক্টযুক্ত রক্তদাতা পাওয়া যায়নি।');
      return;
    }

    if (confirm(`সতর্কতা: ${incomplete.length} জন রক্তদাতার কন্টাক্ট ইনফরমেশন (ফোন, ফেসবুক, হোয়াটসঅ্যাপ বা ইমেইল) সম্পূর্ণ অনুপস্থিত। আপনি কি নিশ্চিত যে এই রেকর্ডগুলো মুছে ডাটা ক্লিনিং করতে চান?`)) {
      setLoading(true);
      try {
        for (const donor of incomplete) {
          if (donor.uid) {
            await deleteDoc(doc(db, 'donors', donor.uid));
          }
        }
        alert('ডাটা ক্লিনিং সফলভাবে সম্পন্ন হয়েছে!');
        onUpdate();
      } catch (e: any) {
        alert('ডাটা ক্লিনিং ব্যর্থ হয়েছে: ' + (e.message || 'Error'));
      } finally {
        setLoading(false);
      }
    }
  };

  const handleCleanDuplicateRecords = async () => {
    const phoneMap = new Map<string, string[]>();
    donors.forEach(d => {
      if (d.phone && d.phone.trim().length > 5 && !d.phone.includes('XXXXXXXXX')) {
        const cleanPhone = d.phone.replace(/\D/g, '');
        const existing = phoneMap.get(cleanPhone) || [];
        phoneMap.set(cleanPhone, [...existing, d.uid]);
      }
    });

    let duplicateCount = 0;
    const uidsToDelete: string[] = [];

    phoneMap.forEach((uids) => {
      if (uids.length > 1) {
        for (let i = 1; i < uids.length; i++) {
          uidsToDelete.push(uids[i]);
          duplicateCount++;
        }
      }
    });

    if (duplicateCount === 0) {
      alert('কোনো ডুপ্লিকেট ফোন নম্বরযুক্ত রেকর্ড পাওয়া যায়নি।');
      return;
    }

    if (confirm(`সতর্কতা: একই ফোন নম্বরের ${duplicateCount}টি ডুপ্লিকেট রেকর্ড পাওয়া গেছে। আপনি কি ডুপ্লিকেট রেকর্ডগুলো মুছে ফেলতে চান?`)) {
      setLoading(true);
      try {
        for (const uid of uidsToDelete) {
          await deleteDoc(doc(db, 'donors', uid));
        }
        alert(`সফলভাবে ${duplicateCount}টি ডুপ্লিকেট রেকর্ড রিমুভ করা হয়েছে!`);
        onUpdate();
      } catch (e: any) {
        alert('ডুপ্লিকেট ক্লিনিং ব্যর্থ: ' + (e.message || 'Error'));
      } finally {
        setLoading(false);
      }
    }
  };

  const handleDeleteDonor = async (id: string) => {
    if (confirm('রক্তদাতাকে মুছে ফেলতে চান?')) {
      try {
        await deleteDoc(doc(db, 'donors', id));
        onUpdate();
      } catch (e: any) {
        alert('রক্তদাতা মুছতে ব্যর্থ: ' + (e.message || 'Permission denied'));
      }
    }
  };

  const handleUpdateDonor = async () => {
    if (!editingDonorId) return;

    if (editDonorData.name && editDonorData.name.trim() !== '' && !isBengaliName(editDonorData.name.trim())) {
      alert('অনুগ্রহ করে রক্তদাতার নাম শুধুমাত্র বাংলায় লিখুন');
      return;
    }

    setLoading(true);
    try {
        let locationType: 'city_corporation' | 'union' | undefined;
        if (editDonorData.upazila === "ময়মনসিংহ সদর" && editDonorData.union === "ময়মনসিংহ সিটি কর্পোরেশন") {
            locationType = 'city_corporation';
        } else if (editDonorData.upazila === "ময়মনসিংহ সদর") {
            locationType = 'union';
        }

        await updateDoc(doc(db, 'donors', editingDonorId), { ...editDonorData, locationType: locationType || null });
        alert('সফলভাবে আপডেট করা হয়েছে!');
        setEditingDonorId(null);
        onUpdate();
    } catch (e: any) {
        alert('আপডেট করতে ব্যর্থ: ' + (e.message || 'Error'));
    } finally {
        setLoading(false);
    }
  };

  const handleUpdateStatus = async (id: string, status: 'Pending' | 'Completed') => {
    try {
      await updateDoc(doc(db, 'requests', id), { status });
      onUpdate();
    } catch (e: any) {
      alert('স্ট্যাটাস আপডেট করতে ব্যর্থ: ' + (e.message || 'Error'));
    }
  };

  const handleDeleteRequest = async (id: string) => {
    if (confirm('রিকোয়েস্ট মুছে ফেলতে চান?')) {
      try {
        await deleteDoc(doc(db, 'requests', id));
        onUpdate();
      } catch (e: any) {
        alert('রিকোয়েস্ট মুছতে ব্যর্থ: ' + (e.message || 'Permission denied'));
      }
    }
  };

  const handleUpdateRequest = async () => {
    if (!editingRequestId) return;
    setLoading(true);
    try {
        await updateDoc(doc(db, 'requests', editingRequestId), {
            ...editRequestData,
            updatedAt: serverTimestamp()
        });
        setEditingRequestId(null);
        onUpdate();
    } catch (e: any) {
        alert('আপডেট করতে ব্যর্থ: ' + (e.message || 'Error'));
    } finally {
        setLoading(false);
    }
  };

  const filteredDonors = [...donors]
    .sort((a, b) => getDonorTimestamp(b) - getDonorTimestamp(a))
    .filter(d => {
        const phone = d.phone ? d.phone.trim() : '';
        const hasPhone = phone !== '' && !phone.includes('XXXXXXXXX');
        const hasFb = d.facebookURL && d.facebookURL.trim() !== '';
        const hasWa = d.whatsapp && d.whatsapp.trim() !== '';
        const hasEmail = d.email && d.email.trim() !== '';
        const isIncomplete = !hasPhone && !hasFb && !hasWa && !hasEmail;

        if (adminContactFilter === 'incomplete' && !isIncomplete) return false;

        const s = donorSearch.toLowerCase();
        const name = (d.name || '').toLowerCase();
        const phoneStr = d.phone || '';
        const area = (d.area || '').toLowerCase();
        const district = (d.district || '').toLowerCase();
        const upazila = (d.upazila || '').toLowerCase();
        const union = (d.union || '').toLowerCase();
        
        return name.includes(s) || 
               phoneStr.includes(s) || 
               area.includes(s) || 
               union.includes(s) ||
               district.includes(s) ||
               upazila.includes(s);
    });

  const handleExportDonorsCSV = () => {
    const headers = ['Name', 'Phone', 'Email', 'Blood Group', 'Division', 'District', 'Upazila', 'Union', 'Area', 'Last Donation Date', 'Facebook URL'];
    
    const csvContent = [
      headers.join(','),
      ...filteredDonors.map(donor => [
        `"${donor.name || ''}"`,
        `"${donor.phone || ''}"`,
        `"${donor.email || ''}"`,
        `"${donor.bloodGroup || ''}"`,
        `"${donor.division || ''}"`,
        `"${donor.district || ''}"`,
        `"${donor.upazila || ''}"`,
        `"${donor.union || ''}"`,
        `"${donor.area || ''}"`,
        `"${donor.lastDonationDate || ''}"`,
        `"${donor.facebookURL || ''}"`
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.setAttribute('download', 'donors_export.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportDonorsJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(filteredDonors, null, 2));
    const link = document.createElement('a');
    link.href = dataStr;
    link.setAttribute('download', 'donors_export.json');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportDonorsPDF = () => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const itemHeight = 60;
    const padding = 40;
    const headerHeight = 120;
    const canvasWidth = 800;
    const canvasHeight = headerHeight + (filteredDonors.length * itemHeight) + padding * 2 + 60;
    
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;

    // Draw white background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    // Draw header card
    ctx.fillStyle = '#dc2626'; // Red 600
    ctx.fillRect(0, 0, canvasWidth, headerHeight);

    // Title text
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('আমার ব্লাড ব্যাংক - রক্তদাতার তালিকা', padding, 50);

    // Subtitle/Metadata
    ctx.font = '16px sans-serif';
    const currentDate = new Date().toLocaleDateString('bn-BD', { day: '2-digit', month: 'long', year: 'numeric' });
    ctx.fillText(`রিপোর্ট তৈরির তারিখ: ${currentDate} | মোট রক্তদাতা: ${filteredDonors.length} জন`, padding, 85);

    // Draw columns header
    let currentY = headerHeight + 30;
    ctx.fillStyle = '#f3f4f6'; // Gray 100
    ctx.fillRect(padding, currentY - 20, canvasWidth - padding * 2, 35);
    
    ctx.fillStyle = '#374151'; // Gray 700
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('নাম', padding + 10, currentY);
    ctx.fillText('গ্রুপ', padding + 220, currentY);
    ctx.fillText('ফোন নাম্বার', padding + 300, currentY);
    ctx.fillText('ঠিকানা / এলাকা', padding + 480, currentY);

    currentY += 30;

    // Draw each donor row
    filteredDonors.forEach((donor, idx) => {
      // Zebra striping
      if (idx % 2 === 0) {
        ctx.fillStyle = '#f9fafb';
        ctx.fillRect(padding, currentY - 20, canvasWidth - padding * 2, 45);
      }

      // Border bottom
      ctx.strokeStyle = '#e5e7eb';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padding, currentY + 25);
      ctx.lineTo(canvasWidth - padding, currentY + 25);
      ctx.stroke();

      // Donor Info
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(donor.name || '', padding + 10, currentY + 5);

      // Blood Group
      ctx.fillStyle = '#dc2626';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(donor.bloodGroup || '', padding + 220, currentY + 5);

      // Phone
      ctx.fillStyle = '#4b5563';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(donor.phone || 'মোবাইল নাম্বার', padding + 300, currentY + 5);

      // Address
      ctx.fillStyle = '#4b5563';
      ctx.font = '12px sans-serif';
      const address = [donor.area, donor.union, donor.upazila].filter(Boolean).join(', ');
      const truncatedAddress = address.length > 35 ? address.substring(0, 35) + '...' : address;
      ctx.fillText(truncatedAddress || 'ঠিকানা নেই', padding + 480, currentY + 5);

      currentY += 50;
    });

    // Footer note
    ctx.fillStyle = '#9ca3af';
    ctx.font = 'italic 11px sans-serif';
    ctx.fillText('মানবতার কল্যাণে - আমার ব্লাড ব্যাংক', padding, canvasHeight - 30);

    // Convert canvas to image and generate PDF
    const imgData = canvas.toDataURL('image/jpeg', 1.0);
    const pdf = new jsPDF('p', 'px', [canvasWidth, canvasHeight]);
    pdf.addImage(imgData, 'JPEG', 0, 0, canvasWidth, canvasHeight);
    pdf.save(`Blood-Donors-List-${new Date().toISOString().split('T')[0]}.pdf`);
  };

  return (
    <div className="flex flex-col gap-6 w-full max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Admin Header with Sidebar Menu */}
        <div className="relative">
          <div className="flex items-center justify-between bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
            <div className="flex items-center gap-3">
              <button onClick={onBack} className="p-2.5 bg-gray-50 border border-gray-100 rounded-xl text-gray-400 hover:text-red-500 transition-all"><ArrowLeft size={18} /></button>
              <h2 className="text-xl font-black text-gray-800">এডমিন প্যানেল</h2>
            </div>
            
            <button 
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="p-2 bg-gray-50 border border-gray-100 rounded-xl text-gray-600 hover:text-red-500 transition-all focus:outline-none"
            >
              <Menu size={20} />
            </button>
          </div>

          {/* Sidebar Menu (Full Height) */}
          <AnimatePresence>
            {isMenuOpen && (
              <>
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[60]" 
                  onClick={() => setIsMenuOpen(false)} 
                />
                <motion.div 
                  initial={{ x: '100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '100%' }}
                  transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                  className="fixed right-0 top-0 bottom-0 w-[280px] bg-white shadow-2xl z-[70] flex flex-col"
                >
                  <div className="p-6 border-b border-gray-100 flex items-center justify-between">
                    <div>
                      <h3 className="text-xl font-black text-gray-800">অ্যাডমিন মেনু</h3>
                      <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-1">প্যানেল কন্ট্রোল</p>
                    </div>
                    <button 
                      onClick={() => setIsMenuOpen(false)}
                      className="p-2 bg-gray-50 border border-gray-100 rounded-xl text-gray-400 hover:text-red-500 transition-all"
                    >
                      <X size={20} />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto py-4 px-3 flex flex-col gap-1">
                    <button 
                        onClick={() => { setActiveTab('donors'); setIsMenuOpen(false); }} 
                        className={`flex items-center gap-4 px-4 py-4 rounded-2xl text-sm font-bold transition-all ${activeTab === 'donors' ? 'bg-red-50 text-red-600 shadow-sm shadow-red-100/50' : 'text-gray-700 hover:bg-gray-50'}`}
                    >
                        <UserPlus size={18} /> মেম্বার লিস্ট
                    </button>
                    <button 
                        onClick={() => { setActiveTab('requests'); setIsMenuOpen(false); }} 
                        className={`flex items-center gap-4 px-4 py-4 rounded-2xl text-sm font-bold transition-all ${activeTab === 'requests' ? 'bg-red-50 text-red-600 shadow-sm shadow-red-100/50' : 'text-gray-700 hover:bg-gray-50'}`}
                    >
                        <Clock size={18} /> রিকোয়েস্ট
                    </button>
                    <button 
                        onClick={() => { setActiveTab('verifications' as any); setIsMenuOpen(false); }} 
                        className={`flex items-center gap-4 px-4 py-4 rounded-2xl text-sm font-bold transition-all ${activeTab === ('verifications' as any) ? 'bg-red-50 text-red-600 shadow-sm shadow-red-100/50' : 'text-gray-700 hover:bg-gray-50'}`}
                    >
                        <ShieldCheck size={18} /> ভেরিফিকেশন ({donors.filter(d => d.verificationStatus === 'pending').length})
                    </button>
                    <button 
                        onClick={() => { setActiveTab('claims'); setIsMenuOpen(false); }} 
                        className={`flex items-center gap-4 px-4 py-4 rounded-2xl text-sm font-bold transition-all ${activeTab === 'claims' ? 'bg-red-50 text-red-600 shadow-sm shadow-red-100/50' : 'text-gray-700 hover:bg-gray-50'}`}
                    >
                        <UserPlus size={18} /> প্রোফাইল ক্লেইম ({claims.length})
                    </button>
                    <button 
                        onClick={() => { setActiveTab('logs' as any); setIsMenuOpen(false); }} 
                        className={`flex items-center gap-4 px-4 py-4 rounded-2xl text-sm font-bold transition-all ${activeTab === ('logs' as any) ? 'bg-red-50 text-red-600 shadow-sm shadow-red-100/50' : 'text-gray-700 hover:bg-gray-50'}`}
                    >
                        <History size={18} /> মার্জ লগস
                    </button>
                    <button 
                        onClick={() => { setActiveTab('analytics'); setIsMenuOpen(false); }} 
                        className={`flex items-center gap-4 px-4 py-4 rounded-2xl text-sm font-bold transition-all ${activeTab === 'analytics' ? 'bg-red-50 text-red-600 shadow-sm shadow-red-100/50' : 'text-gray-700 hover:bg-gray-50'}`}
                    >
                        <Clock size={18} /> এনালাইটিক্স
                    </button>
                    {isSuperAdmin && (
                        <button 
                            onClick={() => { setActiveTab('admins'); setIsMenuOpen(false); }} 
                            className={`flex items-center gap-4 px-4 py-4 rounded-2xl text-sm font-bold transition-all ${activeTab === 'admins' ? 'bg-red-50 text-red-600 shadow-sm shadow-red-100/50' : 'text-gray-700 hover:bg-gray-50'}`}
                        >
                            <ShieldCheck size={18} /> এডমিন সেটআপ
                        </button>
                    )}
                  </div>

                  <div className="p-6 border-t border-gray-100">
                    <button 
                        onClick={() => { onLogout(); setIsMenuOpen(false); }} 
                        className="w-full flex items-center justify-center gap-3 px-4 py-4 rounded-2xl text-sm font-black text-white bg-red-600 shadow-lg shadow-red-100 active:scale-95 transition-all"
                    >
                        <LogOut size={18} /> লগ আউট করুন
                    </button>
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>

        {activeTab === ('verifications' as any) && (
            <div className="flex flex-col gap-5">
                <div className="px-1">
                    <h2 className="text-xl font-black text-gray-800">ভেরিফিকেশন রিকোয়েস্ট</h2>
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-1">পেন্ডিং রিকোয়েস্টসমূহ রিভিউ করুন</p>
                </div>
                
                <div className="grid grid-cols-1 gap-3">
                    {donors.filter(d => d.verificationStatus === 'pending').length === 0 ? (
                        <div className="bg-white p-12 rounded-3xl border border-gray-100 flex flex-col items-center justify-center text-center">
                            <ShieldCheck size={48} className="text-gray-100 mb-4" />
                            <p className="text-sm font-bold text-gray-400">কোনো পেন্ডিং ভেরিফিকেশন রিকোয়েস্ট নেই</p>
                        </div>
                    ) : (
                        donors.filter(d => d.verificationStatus === 'pending').map(donor => (
                            <div key={donor.uid} className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm flex flex-col sm:flex-row sm:items-center gap-4">
                                <div className="w-14 h-14 rounded-full border-2 border-red-50 p-0.5 bg-white overflow-hidden shrink-0 shadow-sm mx-auto sm:mx-0">
                                    <img 
                                        src={donor.photoURL || getFacebookPhotoURL(donor.facebookURL) || undefined || 'https://via.placeholder.com/150'} 
                                        className="w-full h-full rounded-full object-cover" 
                                    />
                                </div>
                                <div className="flex-1 text-center sm:text-left">
                                    <h3 className="font-black text-gray-900 flex items-center justify-center sm:justify-start gap-2">
                                        {donor.name}
                                        <span className="bg-red-50 text-red-600 text-[9px] font-black px-2 py-0.5 rounded-full border border-red-100">
                                            {donor.bloodGroup}
                                        </span>
                                    </h3>
                                    <p className="text-[10px] font-bold text-gray-400 mt-1 uppercase tracking-widest">রক্ত দিয়েছেন: <span className="text-red-600">{donor.donationCount || 0} বার</span></p>
                                    <div className="mt-2 flex flex-wrap justify-center sm:justify-start gap-2">
                                        <a href={`tel:${donor.phone}`} className="text-[10px] font-black text-gray-500 bg-gray-50 px-2.5 py-1 rounded-lg border border-gray-100 flex items-center gap-1.5">
                                            <Search size={10} /> ফোন দেখুন
                                        </a>
                                        {donor.facebookURL && (
                                            <a href={donor.facebookURL} target="_blank" className="text-[10px] font-black text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-100 flex items-center gap-1.5">
                                                <ShieldCheck size={10} /> ফেসবুক প্রোফাইল
                                            </a>
                                        )}
                                    </div>
                                </div>
                                <div className="flex gap-2 shrink-0">
                                    <button 
                                        onClick={async () => {
                                            if(confirm(`${donor.name}-এর ভেরিফিকেশন একসেপ্ট করতে চান?`)) {
                                                try {
                                                    await updateDoc(doc(db, 'donors', donor.uid), {
                                                        verificationStatus: 'verified',
                                                        isVerified: true
                                                    });
                                                    onUpdate();
                                                    alert('ভেরিফিকেশন সফল হয়েছে!');
                                                } catch(e) {
                                                    alert('ভেরিফিকেশন ব্যর্থ হয়েছে');
                                                }
                                            }
                                        }}
                                        className="flex-1 sm:flex-none bg-red-600 text-white px-6 py-2.5 rounded-2xl font-black text-xs shadow-lg shadow-red-100 active:scale-95 transition-all"
                                    >
                                        একসেপ্ট করুন
                                    </button>
                                    <button 
                                        onClick={async () => {
                                            if(confirm(`${donor.name}-এর ভেরিফিকেশন রিজেক্ট করতে চান?`)) {
                                                try {
                                                    await updateDoc(doc(db, 'donors', donor.uid), {
                                                        verificationStatus: 'rejected',
                                                        isVerified: false
                                                    });
                                                    onUpdate();
                                                    alert('রিকোয়েস্ট রিজেক্ট করা হয়েছে');
                                                } catch(e) {
                                                    alert('ব্যর্থ হয়েছে');
                                                }
                                            }
                                        }}
                                        className="flex-1 sm:flex-none bg-gray-100 text-gray-500 px-6 py-2.5 rounded-2xl font-black text-xs active:scale-95 transition-all"
                                    >
                                        রিজেক্ট
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        )}

        {activeTab === 'claims' && (
            <div className="flex flex-col gap-5">
                <div className="px-1 flex items-center justify-between">
                    <div>
                        <h2 className="text-xl font-black text-gray-800">প্রোফাইল ক্লেইম রিকোয়েস্ট</h2>
                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-1">ইউজারদের ক্লেইম রিকোয়েস্টসমূহ রিভিউ করুন</p>
                    </div>
                </div>
                
                <div className="grid grid-cols-1 gap-4">
                    {claims.length === 0 ? (
                        <div className="bg-white p-12 rounded-3xl border border-gray-100 flex flex-col items-center justify-center text-center">
                            <UserPlus size={48} className="text-gray-100 mb-4" />
                            <p className="text-sm font-bold text-gray-400">কোনো ক্লেইম রিকোয়েস্ট নেই</p>
                        </div>
                    ) : (
                        claims.map(claim => {
                            const oldDonor = donors.find(d => d.uid === claim.oldDonorId);
                            const newUser = donors.find(d => d.uid === claim.newUserUid);
                            
                            return (
                                <div key={claim.id} className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex flex-col gap-4">
                                    <div className="flex flex-col md:flex-row gap-6 items-center">
                                        <div className="flex-1 w-full bg-red-50/50 p-4 rounded-2xl border border-red-50">
                                            <p className="text-[10px] font-black text-red-400 uppercase mb-2">পুরাতন রক্তদাতা প্রোফাইল</p>
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-full bg-white border border-red-100 overflow-hidden shrink-0">
                                                    <img src={oldDonor?.photoURL || 'https://via.placeholder.com/150'} className="w-full h-full object-cover" />
                                                </div>
                                                <div>
                                                    <p className="font-bold text-gray-900 text-sm">{oldDonor?.name || claim.oldDonorName || 'অজ্ঞাত'}</p>
                                                    <p className="text-[10px] text-gray-500">{oldDonor?.phone || 'ফোন নেই'}</p>
                                                </div>
                                            </div>
                                        </div>
                                        
                                        <div className="bg-gray-100 p-2 rounded-full hidden md:block">
                                            <ArrowLeft className="text-gray-400 rotate-180" size={16} />
                                        </div>

                                        <div className="flex-1 w-full bg-emerald-50/50 p-4 rounded-2xl border border-emerald-50">
                                            <p className="text-[10px] font-black text-emerald-400 uppercase mb-2">ক্লেইমকারী ইউজার (নতুন)</p>
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-full bg-white border border-emerald-100 overflow-hidden shrink-0">
                                                    <img src={newUser?.photoURL || 'https://via.placeholder.com/150'} className="w-full h-full object-cover" />
                                                </div>
                                                <div>
                                                    <p className="font-bold text-gray-900 text-sm">{newUser?.name || claim.newUserName || 'অজ্ঞাত'}</p>
                                                    <p className="text-[10px] text-gray-500">{newUser?.email || claim.newUserEmail || 'ইমেইল নেই'}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    
                                    <div className="flex flex-col gap-2">
                                        <p className="text-xs text-gray-600 bg-gray-50 p-3 rounded-xl italic">
                                            "এই ইউজার দাবি করছেন যে উপরের রক্তদাতা প্রোফাইলটি আসলে তার। আপনি মার্জ করলে সকল তথ্য নতুন ইউজারের একাউন্টে চলে যাবে।"
                                        </p>
                                        <div className="flex gap-2 mt-2">
                                            <button 
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setSelectedClaim(claim);
                                                }}
                                                className="flex-1 bg-red-600 text-white py-3 rounded-2xl font-black text-xs shadow-lg shadow-red-100 active:scale-95 transition-all"
                                            >
                                                তথ্য যাচাই ও মার্জ করুন
                                            </button>
                                            <button 
                                                onClick={async (e) => {
                                                    e.stopPropagation();
                                                    if(confirm('এই ক্লেইম রিকোয়েস্টটি ডিলিট করতে চান?')) {
                                                        await handleDeleteClaim(claim.id!);
                                                    }
                                                }}
                                                disabled={loading}
                                                className="px-6 bg-gray-100 text-gray-600 hover:bg-red-50 hover:text-red-600 py-3 rounded-2xl font-black text-xs active:scale-95 transition-all disabled:opacity-50"
                                            >
                                                ডিলিট
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            </div>
        )}
        {activeTab === 'analytics' && (
            <div className="flex flex-col gap-6 animate-in fade-in duration-500">
                <div className="px-1">
                    <h2 className="text-xl font-black text-gray-800">এডমিন এনালাইটিক্স</h2>
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-1">ডোনেশন ও রিকোয়েস্ট পরিসংখ্যান</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Monthly Trends */}
                    <div className="bg-white p-6 rounded-[32px] border border-gray-100 shadow-sm flex flex-col gap-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-black text-gray-800">রিকোয়েস্ট ট্রেন্ড (গত ৬ মাস)</h3>
                            <div className="flex items-center gap-3">
                                <div className="flex items-center gap-1.5">
                                    <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                                    <span className="text-[9px] font-bold text-gray-400 uppercase">মোট</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
                                    <span className="text-[9px] font-bold text-gray-400 uppercase">সফল</span>
                                </div>
                            </div>
                        </div>
                        <div className="h-[250px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={last6Months}>
                                    <defs>
                                        <linearGradient id="colorReq" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.1}/>
                                            <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                                        </linearGradient>
                                        <linearGradient id="colorComp" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.1}/>
                                            <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 10, fontWeight: 'bold', fill: '#94a3b8'}} />
                                    <YAxis axisLine={false} tickLine={false} tick={{fontSize: 10, fontWeight: 'bold', fill: '#94a3b8'}} />
                                    <Tooltip 
                                        contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontSize: '12px' }}
                                    />
                                    <Area type="monotone" dataKey="requests" stroke="#ef4444" strokeWidth={3} fillOpacity={1} fill="url(#colorReq)" />
                                    <Area type="monotone" dataKey="completed" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorComp)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Blood Group Distribution */}
                    <div className="bg-white p-6 rounded-[32px] border border-gray-100 shadow-sm flex flex-col gap-4">
                        <h3 className="text-sm font-black text-gray-800">রক্তের গ্রুপ ডিস্ট্রিবিউশন</h3>
                        <div className="h-[250px] w-full flex flex-col sm:flex-row items-center gap-4">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={bloodGroupData}
                                        innerRadius={60}
                                        outerRadius={80}
                                        paddingAngle={5}
                                        dataKey="value"
                                    >
                                        {bloodGroupData.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip 
                                        contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontSize: '12px' }}
                                    />
                                </PieChart>
                            </ResponsiveContainer>
                            <div className="grid grid-cols-2 gap-x-6 gap-y-2 shrink-0">
                                {bloodGroupData.map((entry, index) => (
                                    <div key={entry.name} className="flex items-center gap-2">
                                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}></div>
                                        <span className="text-[10px] font-black text-gray-600">{entry.name}: <span className="text-gray-400">{entry.value}</span></span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Summary Cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                        { label: 'মোট মেম্বার', value: donors.length, icon: UserPlus, color: 'text-blue-600', bg: 'bg-blue-50' },
                        { label: 'সক্রিয় রিকোয়েস্ট', value: bloodRequests.filter(r => r.status !== 'Completed').length, icon: Droplet, color: 'text-red-600', bg: 'bg-red-50' },
                        { label: 'ভেরিফাইড মেম্বার', value: donors.filter(d => d.isVerified).length, icon: ShieldCheck, color: 'text-emerald-600', bg: 'bg-emerald-50' },
                        { label: 'মোট সম্পন্ন', value: bloodRequests.filter(r => r.status === 'Completed').length, icon: CheckCircle2, color: 'text-purple-600', bg: 'bg-purple-50' }
                    ].map((stat, i) => (
                        <div key={i} className="bg-white p-5 rounded-[28px] border border-gray-100 shadow-sm flex flex-col gap-2 items-center text-center">
                            <div className={`p-3 ${stat.bg} ${stat.color} rounded-2xl`}>
                                <stat.icon size={20} />
                            </div>
                            <div>
                                <p className="text-2xl font-black text-gray-900 leading-none">{stat.value}</p>
                                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">{stat.label}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        )}

        {activeTab === 'donors' && (
            <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-3">
                    <div className="flex justify-between items-center px-1">
                        <h2 className="text-xl font-black text-gray-800">রক্তদাতা ম্যানেজমেন্ট</h2>
                        <div className="flex gap-2">
                             <button onClick={handleExportDonorsJSON} className="text-[10px] bg-red-50 hover:bg-red-100 text-red-600 border border-red-100 py-1.5 px-3 rounded-xl font-black flex items-center gap-1 transition-all"><Download size={12}/> JSON</button>
                             <button onClick={handleExportDonorsCSV} className="text-[10px] bg-red-50 hover:bg-red-100 text-red-600 border border-red-100 py-1.5 px-3 rounded-xl font-black flex items-center gap-1 transition-all"><Download size={12}/> CSV</button>
                        </div>
                    </div>
                    <div className="relative">
                        <input 
                            type="text"
                            placeholder="সদস্য খুঁজুন (নাম বা ফোন)..."
                            value={donorSearch}
                            onChange={(e) => setDonorSearch(e.target.value)}
                            className="w-full pl-10 pr-4 py-3 bg-white border border-gray-100 rounded-2xl text-sm shadow-sm focus:ring-2 focus:ring-red-100 outline-none"
                        />
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                    </div>

                    {/* Milestone 3+ Donation Alert Banner */}
                    {(() => {
                        const milestoneUnverified = donors.filter(d => {
                            const count = d.donationCount || (d.donationHistory ? d.donationHistory.length : 0);
                            return count >= 3 && !d.isVerified;
                        });

                        if (milestoneUnverified.length === 0) return null;

                        return (
                            <div className="bg-gradient-to-r from-amber-50 via-amber-100/70 to-yellow-50 border-2 border-amber-300 rounded-3xl p-4 sm:p-5 shadow-md flex flex-col gap-3">
                                <div className="flex items-center justify-between gap-2 border-b border-amber-200/80 pb-2.5">
                                    <div className="flex items-center gap-2">
                                        <span className="p-2 bg-amber-500 text-white rounded-2xl shadow-sm text-base">🏆</span>
                                        <div>
                                            <h3 className="font-black text-amber-900 text-sm sm:text-base leading-tight">
                                                ৩+ রক্তদান মাইলস্টোন অ্যালার্ট ({milestoneUnverified.length} জন)
                                            </h3>
                                            <p className="text-[11px] font-bold text-amber-800/90 leading-tight">
                                                এই রক্তদাতারা ৩টি বা তার বেশি রক্তদান সম্পন্ন করেছেন কিন্তু এখনও 'ভেরিফাইড' ব্যাজ পাননি। এক ক্লিকে অনুমোদন দিন।
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-1">
                                    {milestoneUnverified.map(mDonor => {
                                        const count = mDonor.donationCount || (mDonor.donationHistory ? mDonor.donationHistory.length : 0);
                                        return (
                                            <div key={mDonor.uid} className="bg-white p-3.5 rounded-2xl border border-amber-200 shadow-sm flex items-center justify-between gap-3">
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div className="w-11 h-11 rounded-full border-2 border-amber-500 p-0.5 bg-white shrink-0 overflow-hidden">
                                                        {(() => {
                                                            const photo = mDonor.photoURL || getFacebookPhotoURL(mDonor.facebookURL);
                                                            return photo ? (
                                                                <img src={photo} alt={mDonor.name} className="w-full h-full rounded-full object-cover" referrerPolicy="no-referrer" />
                                                            ) : (
                                                                <div className="w-full h-full rounded-full bg-amber-100 flex items-center justify-center text-amber-700 font-bold text-sm">
                                                                    {(mDonor.name || '?').charAt(0)}
                                                                </div>
                                                            );
                                                        })()}
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <p className="font-bold text-gray-900 text-xs truncate leading-tight">{mDonor.name || 'অজ্ঞাত'}</p>
                                                        <p className="text-[10px] text-gray-500 font-medium truncate mt-0.5">{mDonor.phone || 'নম্বর নেই'}</p>
                                                        <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-black text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                                                            🎉 {count} বার রক্তদান
                                                        </span>
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={async () => {
                                                        try {
                                                            const docRef = doc(db, 'donors', mDonor.uid);
                                                            await updateDoc(docRef, {
                                                                isVerified: true,
                                                                verificationStatus: 'verified'
                                                            });
                                                            onUpdate();
                                                        } catch (err: any) {
                                                            alert('ভেরিফিকেশন অনুমোদন ব্যর্থ হয়েছে: ' + err.message);
                                                        }
                                                    }}
                                                    className="bg-amber-500 hover:bg-amber-600 active:scale-95 text-white text-[11px] font-black px-3 py-2 rounded-xl shadow-md transition-all shrink-0 flex items-center gap-1 cursor-pointer"
                                                >
                                                    <ShieldCheck size={14} /> ভেরিফাই করুন
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })()}
                    
                    <div className="flex justify-start items-center gap-2">
                        <button 
                            onClick={() => setShowAddDonorForm(!showAddDonorForm)}
                            className="text-xs bg-red-600 hover:bg-red-700 text-white font-black py-2.5 px-4 rounded-xl flex items-center gap-1.5 transition-all shadow-md shadow-red-50"
                        >
                            <UserPlus size={14} />
                            {showAddDonorForm ? 'নতুন রক্তদাতা ফর্ম বন্ধ করুন' : 'নতুন রক্তদাতা যোগ করুন'}
                        </button>
                        <button 
                            onClick={handleExportDonorsPDF}
                            className="text-xs bg-indigo-600 hover:bg-indigo-700 text-white font-black py-2.5 px-4 rounded-xl flex items-center gap-1.5 transition-all shadow-md shadow-indigo-50"
                        >
                            <Download size={14} />
                            পিডিএফ ডাউনলোড
                        </button>
                    </div>

                    {/* Admin Data Cleaning & Account Merging Control Panel */}
                    <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm flex flex-col gap-4">
                        <div className="flex items-center justify-between border-b border-gray-50 pb-3">
                            <div>
                                <h3 className="font-black text-gray-900 text-sm">ডাটা ক্লিনিং ও অ্যাকাউন্ট মার্জ প্যানেল</h3>
                                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mt-0.5">অসম্পূর্ণ ডাটা অপসারণ এবং দুটি অ্যাকাউন্ট একীভূতকরণ</p>
                            </div>
                            <button
                                onClick={() => setShowAdminMergeModal(true)}
                                className="bg-red-600 hover:bg-red-700 text-white font-black text-xs py-2.5 px-4 rounded-xl shadow-md shadow-red-100 transition-all flex items-center gap-1.5 cursor-pointer"
                            >
                                <History size={14} /> দুটি অ্যাকাউন্ট মার্জ করুন
                            </button>
                        </div>

                        {(() => {
                            const incompleteCount = donors.filter(d => {
                                const phone = d.phone ? d.phone.trim() : '';
                                const hasPhone = phone !== '' && !phone.includes('XXXXXXXXX');
                                const hasFb = d.facebookURL && d.facebookURL.trim() !== '';
                                const hasWa = d.whatsapp && d.whatsapp.trim() !== '';
                                const hasEmail = d.email && d.email.trim() !== '';
                                return !hasPhone && !hasFb && !hasWa && !hasEmail;
                            }).length;

                            if (incompleteCount === 0) return null;

                            return (
                                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm">
                                    <div className="flex items-center gap-3 text-amber-900">
                                        <AlertTriangle size={24} className="text-amber-600 shrink-0" />
                                        <div>
                                            <h4 className="font-black text-sm">সতর্কতা: {incompleteCount} জন রক্তদাতার কন্টাক্ট ইনফরমেশন অসম্পূর্ণ!</h4>
                                            <p className="text-xs text-amber-700 mt-0.5">যাদের ফোন, ফেসবুক, হোয়াটসঅ্যাপ বা ইমেইল নেই (শুধুমাত্র QR কোড বা তথ্য অসম্পূর্ণ), তাদেরকে তালিকা থেকে সরানোর আগে বা ডাটা ক্লিনিং করার আগে পর্যালোচনা করুন।</p>
                                        </div>
                                    </div>
                                    <button 
                                        onClick={handleCleanIncompleteContacts}
                                        disabled={loading}
                                        className="bg-amber-600 hover:bg-amber-700 text-white font-black px-4 py-2 rounded-xl text-xs whitespace-nowrap shadow-md active:scale-95 transition-all cursor-pointer"
                                    >
                                        কন্টাক্ট অসম্পূর্ণ রক্তদাতাদের রিমুভ করুন (ডাটা ক্লিনিং)
                                    </button>
                                </div>
                            );
                        })()}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="bg-red-50/50 p-4 rounded-2xl border border-red-100 flex flex-col justify-between gap-3">
                                <div>
                                    <p className="font-black text-red-800 text-xs">অসম্পূর্ণ কন্টাক্ট ইনফরমেশন ক্লিনিং</p>
                                    <p className="text-[10px] font-bold text-gray-500 mt-1">যাদের ফোন, ফেসবুক, হোয়াটসঅ্যাপ বা ইমেইল—এর কোনোটিই নেই (শুধুমাত্র QR বা ফাঁকা তথ্য), তাদেরকে তালিকা থেকে রিমুভ করুন।</p>
                                </div>
                                <button
                                    onClick={handleCleanIncompleteContacts}
                                    disabled={loading}
                                    className="bg-red-600 hover:bg-red-700 active:scale-95 text-white font-black text-[11px] py-2 px-3 rounded-xl transition-all shadow-sm self-start cursor-pointer"
                                >
                                    {loading ? 'প্রসেসিং...' : 'অসম্পূর্ণ কন্টাক্ট ডিলিট করুন'}
                                </button>
                            </div>

                            <div className="bg-amber-50/50 p-4 rounded-2xl border border-amber-100 flex flex-col justify-between gap-3">
                                <div>
                                    <p className="font-black text-amber-900 text-xs">ডুপ্লিকেট রেকর্ড ক্লিনিং</p>
                                    <p className="text-[10px] font-bold text-gray-500 mt-1">একই ফোন নম্বর বা একাধিক ডুপ্লিকেট এন্ট্রি শনাক্ত করে ডুপ্লিকেট রেকর্ডগুলো স্বয়ংক্রিয়ভাবে ক্লিন করুন।</p>
                                </div>
                                <button
                                    onClick={handleCleanDuplicateRecords}
                                    disabled={loading}
                                    className="bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-black text-[11px] py-2 px-3 rounded-xl transition-all shadow-sm self-start cursor-pointer"
                                >
                                    {loading ? 'প্রসেসিং...' : 'ডুপ্লিকেট রিমুভ করুন'}
                                </button>
                            </div>
                        </div>
                    </div>

                    {showAddDonorForm && (
                        <div className="bg-white p-5 rounded-3xl border-2 border-red-100 shadow-lg flex flex-col gap-3 animate-in fade-in slide-in-from-top-4 duration-300">
                            <div>
                                <h4 className="font-bold text-red-600 text-sm">নতুন রক্তদাতার তথ্য যোগ করুন</h4>
                                <p className="text-[10px] text-gray-500 font-bold mt-0.5">কোন তথ্য দেওয়ার আবশ্যকতা নেই, আপনি যে কোনো তথ্য ফাঁকা রাখতে পারেন।</p>
                                <button 
                                    onClick={async () => {
                                        const contacts = await selectMultipleContacts();
                                        if (contacts && contacts.length > 0) {
                                            if (contacts.length === 1) {
                                                setNewDonorData(prev => ({
                                                    ...prev,
                                                    name: contacts[0].name,
                                                    phone: contacts[0].phone,
                                                    photoURL: contacts[0].icon || prev.photoURL
                                                }));
                                            } else {
                                                setPickedContacts(contacts);
                                                setShowContactPicker(true);
                                            }
                                        }
                                    }}
                                    className="mt-2 text-[10px] bg-emerald-50 text-emerald-600 border border-emerald-100 py-1.5 px-3 rounded-xl font-black flex items-center gap-1.5 transition-all hover:bg-emerald-100"
                                >
                                    <Contact size={12} /> ফোন বুক থেকে তথ্য নিন
                                </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <input 
                                    value={newDonorData.name || ''} 
                                    onChange={e => setNewDonorData({...newDonorData, name: e.target.value})}
                                    className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                    placeholder="রক্তদাতার নাম (ঐচ্ছিক)"
                                />
                                <input 
                                    value={newDonorData.phone || ''} 
                                    onChange={e => setNewDonorData({...newDonorData, phone: e.target.value})}
                                    className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                    placeholder="ফোন নম্বর (ঐচ্ছিক)"
                                />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <input 
                                    value={newDonorData.email || ''} 
                                    onChange={e => setNewDonorData({...newDonorData, email: e.target.value})}
                                    className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                    placeholder="ইমেইল (ঐচ্ছিক)"
                                />
                                <input 
                                    value={newDonorData.secondaryPhone || ''} 
                                    onChange={e => setNewDonorData({...newDonorData, secondaryPhone: e.target.value})}
                                    className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                    placeholder="বিকল্প ফোন (ঐচ্ছিক)"
                                />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <input 
                                    value={newDonorData.whatsapp || ''} 
                                    onChange={e => setNewDonorData({...newDonorData, whatsapp: e.target.value})}
                                    className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                    placeholder="হোয়াটসঅ্যাপ (ঐচ্ছিক)"
                                />
                                <input 
                                    value={newDonorData.imo || ''} 
                                    onChange={e => setNewDonorData({...newDonorData, imo: e.target.value})}
                                    className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                    placeholder="ইমু (ঐচ্ছিক)"
                                />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-1 gap-2">
                                <input 
                                    value={newDonorData.facebookURL || ''} 
                                    onChange={e => setNewDonorData({...newDonorData, facebookURL: e.target.value})}
                                    className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                    placeholder="ফেসবুক প্রোফাইল লিংক (ঐচ্ছিক)"
                                />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-1 gap-2">
                                <input 
                                    value={newDonorData.photoURL || ''} 
                                    onChange={e => setNewDonorData({...newDonorData, photoURL: e.target.value})}
                                    className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                    placeholder="প্রোফাইল ছবির লিংক (ঐচ্ছিক)"
                                />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <div className="flex flex-col gap-1">
                                    <label className="text-[10px] font-bold text-gray-400 ml-1 uppercase tracking-tighter">অথবা ছবি আপলোড করুন</label>
                                    <input 
                                        type="file" 
                                        accept="image/*" 
                                        onChange={(e) => {
                                            const file = e.target.files?.[0];
                                            if (file) {
                                                const reader = new FileReader();
                                                reader.onloadend = async () => {
                                                    try {
                                                        const compressed = await compressImage(reader.result as string);
                                                        setNewDonorData({...newDonorData, photoURL: compressed});
                                                    } catch (err) {
                                                        console.error('Image compression failed', err);
                                                        setNewDonorData({...newDonorData, photoURL: reader.result as string});
                                                    }
                                                };
                                                reader.readAsDataURL(file);
                                            }
                                        }}
                                        className="p-2 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                    />
                                </div>
                                {(() => {
                                    const adminNewDonorPreviewURL = newDonorData.photoURL?.trim() || getFacebookPhotoURL(newDonorData.facebookURL);
                                    return (
                                        <div className="flex items-center gap-3 bg-red-50/40 p-2.5 rounded-xl border border-red-100/50">
                                            <div className="w-12 h-12 rounded-full border border-red-200 p-0.5 bg-white overflow-hidden shrink-0 shadow-sm">
                                                {!!adminNewDonorPreviewURL ? (
                                                    <img src={adminNewDonorPreviewURL} alt="Preview" className="w-full h-full rounded-full object-cover" referrerPolicy="no-referrer" />
                                                ) : (
                                                    <div className="w-full h-full rounded-full bg-red-50 flex items-center justify-center text-red-500 font-bold text-base">
                                                        {(newDonorData.name || '?').charAt(0)}
                                                    </div>
                                                )}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-[11px] font-bold text-gray-700 leading-tight">ছবি প্রিভিউ</p>
                                                <p className="text-[9px] text-gray-500 truncate font-medium">
                                                    {adminNewDonorPreviewURL ? 'সফল' : 'নেই'}
                                                </p>
                                            </div>
                                        </div>
                                    );
                                })()}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-1 gap-2">
                                <input 
                                    value={newDonorData.coverURL || ''} 
                                    onChange={e => setNewDonorData({...newDonorData, coverURL: e.target.value})}
                                    className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                    placeholder="কভার ফটোর লিংক (ঐচ্ছিক)"
                                />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <div className="flex flex-col gap-1">
                                    <label className="text-[10px] font-bold text-gray-400 ml-1 uppercase tracking-tighter">অথবা কভার ফটো আপলোড করুন</label>
                                    <input 
                                        type="file" 
                                        accept="image/*" 
                                        onChange={(e) => {
                                            const file = e.target.files?.[0];
                                            if (file) {
                                                const reader = new FileReader();
                                                reader.onloadend = async () => {
                                                    try {
                                                        const compressed = await compressImage(reader.result as string);
                                                        setNewDonorData({...newDonorData, coverURL: compressed});
                                                    } catch (err) {
                                                        console.error('Image compression failed', err);
                                                        setNewDonorData({...newDonorData, coverURL: reader.result as string});
                                                    }
                                                };
                                                reader.readAsDataURL(file);
                                            }
                                        }}
                                        className="p-2 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                    />
                                </div>
                                {(() => {
                                    const adminNewCoverPreviewURL = newDonorData.coverURL?.trim();
                                    return (
                                        <div className="flex items-center gap-3 bg-red-50/40 p-2.5 rounded-xl border border-red-100/50">
                                            <div className="w-12 h-12 rounded-lg border border-red-200 p-0.5 bg-white overflow-hidden shrink-0 shadow-sm">
                                                {!!adminNewCoverPreviewURL ? (
                                                    <img src={adminNewCoverPreviewURL} alt="Cover Preview" className="w-full h-full rounded-lg object-cover" referrerPolicy="no-referrer" />
                                                ) : (
                                                    <div className="w-full h-full rounded-lg bg-red-50 flex items-center justify-center text-red-500 font-bold text-base">
                                                        C
                                                    </div>
                                                )}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-[11px] font-bold text-gray-700 leading-tight">কভার ফটো প্রিভিউ</p>
                                                <p className="text-[9px] text-gray-500 truncate font-medium">
                                                    {adminNewCoverPreviewURL ? 'সফল' : 'নেই'}
                                                </p>
                                            </div>
                                        </div>
                                    );
                                })()}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <div className="flex flex-col gap-1">
                                    <label className="text-[10px] font-bold text-gray-400 ml-1 uppercase tracking-tighter">রক্তের গ্রুপ</label>
                                    <CustomSelect 
                                        label="রক্তের গ্রুপ"
                                        value={newDonorData.bloodGroup || ''}
                                        options={BLOOD_GROUPS}
                                        onChange={val => setNewDonorData({...newDonorData, bloodGroup: val})}
                                        placeholder="রক্তের গ্রুপ"
                                    />
                                </div>
                                <div className="flex flex-col gap-1">
                                    <label className="text-[10px] font-bold text-gray-400 ml-1 uppercase tracking-tighter">সর্বশেষ রক্তদান</label>
                                    <input 
                                        type="date"
                                        value={newDonorData.lastDonationDate || ''} 
                                        onChange={e => setNewDonorData({...newDonorData, lastDonationDate: e.target.value})}
                                        className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                    />
                                </div>
                            </div>
                            <div className="flex flex-col gap-1.5 mt-1 border border-gray-100 p-3 rounded-2xl bg-gray-50/50">
                                <label className="text-[11px] font-bold text-gray-700 ml-1">ম্যাপ থেকে লোকেশন নির্বাচন করুন (অটো-সিলেক্ট)</label>
                                <div className="h-56 w-full rounded-xl overflow-hidden border border-gray-200">
                                    <LocationPickerMap 
                                        value={newDonorData.location || null} 
                                        onChange={(loc) => {
                                            if (loc) {
                                                const autoLoc = getClosestMuktagachaLocation(loc.lat, loc.lng);
                                                setNewDonorData({
                                                    ...newDonorData,
                                                    location: { lat: loc.lat, lng: loc.lng },
                                                    ...autoLoc
                                                });
                                            } else {
                                                setNewDonorData({
                                                    ...newDonorData,
                                                    location: undefined,
                                                    division: '',
                                                    district: '',
                                                    upazila: '',
                                                    union: '',
                                                    area: ''
                                                });
                                            }
                                        }} 
                                    />
                                </div>
                                <span className="text-[10px] text-gray-400 font-medium ml-1">ম্যাপে ক্লিক করলে ময়মনসিংহ, মুক্তাগাছার বিভাগ, জেলা, উপজেলা, ইউনিয়ন এবং গ্রাম স্বয়ংক্রিয়ভাবে নিচে সিলেক্ট হয়ে যাবে।</span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <CustomSelect 
                                    label="বিভাগ"
                                    value={newDonorData.division || ''}
                                    options={Object.keys(LOCATIONS)}
                                    onChange={val => setNewDonorData({...newDonorData, division: val, district: '', upazila: '', union: '', area: ''})}
                                    placeholder="বিভাগ"
                                />
                                <CustomSelect 
                                    label="জেলা"
                                    value={newDonorData.district || ''}
                                    options={newDonorData.division ? LOCATIONS[newDonorData.division as keyof typeof LOCATIONS] : []}
                                    onChange={val => setNewDonorData({...newDonorData, district: val, upazila: '', union: '', area: ''})}
                                    placeholder="জেলা"
                                />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <CustomSelect 
                                     label="উপজেলা"
                                     value={newDonorData.upazila || ''} 
                                     options={newDonorData.district ? (UPAZILAS[newDonorData.district] || []) : []}
                                     onChange={val => setNewDonorData({...newDonorData, upazila: val, union: '', area: ''})}
                                     placeholder="উপজেলা"
                                />
                                {newDonorData.upazila && UNIONS[newDonorData.upazila] ? (
                                    <CustomSelect 
                                         label="ইউনিয়ন/এলাকা"
                                         value={newDonorData.union || ''} 
                                         options={UNIONS[newDonorData.upazila]}
                                         onChange={val => setNewDonorData({...newDonorData, union: val, area: ''})}
                                         placeholder="ইউনিয়ন নির্বাচন করুন"
                                    />
                                ) : (
                                    <input 
                                         value={newDonorData.union || ''} 
                                         onChange={e => setNewDonorData({...newDonorData, union: e.target.value})}
                                         className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                         placeholder="ইউনিয়ন"
                                    />
                                )}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-1 gap-2">
                                {newDonorData.upazila === "মুক্তাগাছা" && newDonorData.union && MUKTAGACHA_DATA[newDonorData.union as keyof typeof MUKTAGACHA_DATA] ? (
                                    <CustomSelect 
                                        label="এলাকা"
                                        value={newDonorData.area || ''}
                                        options={MUKTAGACHA_DATA[newDonorData.union as keyof typeof MUKTAGACHA_DATA]}
                                        onChange={val => setNewDonorData({...newDonorData, area: val})}
                                        placeholder="এলাকা"
                                    />
                                ) : (
                                    <input 
                                        value={newDonorData.area || ''} 
                                        onChange={e => setNewDonorData({...newDonorData, area: e.target.value})}
                                        className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                        placeholder="এলাকা/গ্রাম" 
                                    />
                                )}
                            </div>

                            {/* Permanent Address for Admin Add Donor */}
                            <div className="border-t border-gray-200 pt-3 mt-2">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-xs font-bold text-gray-700 uppercase">স্থায়ী ঠিকানা</span>
                                    <button 
                                        type="button" 
                                        onClick={() => setNewDonorData({
                                            ...newDonorData, 
                                            permDivision: newDonorData.division, 
                                            permDistrict: newDonorData.district, 
                                            permUpazila: newDonorData.upazila, 
                                            permUnion: newDonorData.union, 
                                            permArea: newDonorData.area 
                                        })}
                                        className="text-[10px] font-bold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 px-2 py-0.5 rounded-md"
                                    >
                                        বর্তমান ঠিকানার মতোই
                                    </button>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
                                    <CustomSelect 
                                        label="স্থায়ী বিভাগ"
                                        value={newDonorData.permDivision || ''}
                                        options={Object.keys(LOCATIONS)}
                                        onChange={val => setNewDonorData({...newDonorData, permDivision: val, permDistrict: '', permUpazila: '', permUnion: '', permArea: ''})}
                                        placeholder="স্থায়ী বিভাগ"
                                    />
                                    <CustomSelect 
                                        label="স্থায়ী জেলা"
                                        value={newDonorData.permDistrict || ''}
                                        options={newDonorData.permDivision ? LOCATIONS[newDonorData.permDivision as keyof typeof LOCATIONS] : []}
                                        onChange={val => setNewDonorData({...newDonorData, permDistrict: val, permUpazila: '', permUnion: '', permArea: ''})}
                                        placeholder="স্থায়ী জেলা"
                                    />
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
                                    <CustomSelect 
                                        label="স্থায়ী উপজেলা"
                                        value={newDonorData.permUpazila || ''} 
                                        options={newDonorData.permDistrict ? (UPAZILAS[newDonorData.permDistrict] || []) : []}
                                        onChange={val => setNewDonorData({...newDonorData, permUpazila: val, permUnion: '', permArea: ''})}
                                        placeholder="স্থায়ী উপজেলা"
                                    />
                                    {newDonorData.permUpazila && UNIONS[newDonorData.permUpazila] ? (
                                        <CustomSelect 
                                            label="স্থায়ী ইউনিয়ন"
                                            value={newDonorData.permUnion || ''} 
                                            options={UNIONS[newDonorData.permUpazila]}
                                            onChange={val => setNewDonorData({...newDonorData, permUnion: val, permArea: ''})}
                                            placeholder="স্থায়ী ইউনিয়ন"
                                        />
                                    ) : (
                                        <input 
                                            value={newDonorData.permUnion || ''} 
                                            onChange={e => setNewDonorData({...newDonorData, permUnion: e.target.value})}
                                            className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                            placeholder="স্থায়ী ইউনিয়ন"
                                        />
                                    )}
                                </div>
                                <div className="grid grid-cols-1 gap-2">
                                    <input 
                                        value={newDonorData.permArea || ''} 
                                        onChange={e => setNewDonorData({...newDonorData, permArea: e.target.value})}
                                        className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                        placeholder="স্থায়ী এলাকা/গ্রাম" 
                                    />
                                </div>
                            </div>
                            <div className="flex gap-2 mt-2">
                                {saveSuccess ? (
                                    <div className="flex-1 bg-emerald-50 border border-emerald-200 text-emerald-600 py-3 rounded-2xl font-black text-sm flex items-center justify-center gap-2 animate-in zoom-in-95 duration-300">
                                        <CheckCircle2 size={16} /> সফলভাবে সেভ করা হয়েছে!
                                    </div>
                                ) : (
                                    <>
                                        <button 
                                            onClick={handleAddDonorByAdmin}
                                            disabled={loading}
                                            className="flex-1 bg-red-600 text-white py-3 rounded-2xl font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-red-100 active:scale-95 transition-all"
                                        >
                                            <Save size={16} /> {loading ? 'যোগ হচ্ছে...' : 'রক্তদাতা হিসেবে সংরক্ষণ করুন'}
                                        </button>
                                        <button 
                                            onClick={() => {
                                                setShowAddDonorForm(false);
                                                setNewDonorData({
                                                    name: '',
                                                    phone: '',
                                                    email: '',
                                                    facebookURL: '',
                                                    photoURL: '',
                                                    bloodGroup: '',
                                                    division: '',
                                                    district: '',
                                                    upazila: '',
                                                    union: '',
                                                    area: '',
                                                    lastDonationDate: '',
                                                });
                                            }}
                                            className="px-6 bg-gray-100 text-gray-500 py-3 rounded-2xl font-black text-sm flex items-center justify-center gap-2 active:scale-95 transition-all"
                                        >
                                            <X size={16} /> বাতিল
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                <div className="grid grid-cols-1 gap-3">
                    {filteredDonors.map(donor => (
                        <div key={donor.uid} className={`bg-white p-4 rounded-3xl shadow-sm border transition-all ${editingDonorId === donor.uid ? 'border-red-200 ring-2 ring-red-50' : 'border-gray-100'}`}>
                            {editingDonorId === donor.uid ? (
                                <div className="flex flex-col gap-3">
                                    <h4 className="font-bold text-red-600 text-xs uppercase px-1">মেম্বার তথ্য এডিট করুন</h4>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <input 
                                            value={editDonorData.name || ''} 
                                            onChange={e => setEditDonorData({...editDonorData, name: e.target.value})}
                                            className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                            placeholder="নাম"
                                        />
                                        <input 
                                            value={editDonorData.phone || ''} 
                                            onChange={e => setEditDonorData({...editDonorData, phone: e.target.value})}
                                            className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                            placeholder="ফোন"
                                        />
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <input 
                                            value={editDonorData.email || ''} 
                                            onChange={e => setEditDonorData({...editDonorData, email: e.target.value})}
                                            className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                            placeholder="ইমেইল"
                                        />
                                        <input 
                                            value={editDonorData.secondaryPhone || ''} 
                                            onChange={e => setEditDonorData({...editDonorData, secondaryPhone: e.target.value})}
                                            className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                            placeholder="বিকল্প ফোন"
                                        />
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <input 
                                            value={editDonorData.whatsapp || ''} 
                                            onChange={e => setEditDonorData({...editDonorData, whatsapp: e.target.value})}
                                            className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                            placeholder="হোয়াটসঅ্যাপ"
                                        />
                                        <input 
                                            value={editDonorData.imo || ''} 
                                            onChange={e => setEditDonorData({...editDonorData, imo: e.target.value})}
                                            className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                            placeholder="ইমু"
                                        />
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-1 gap-2">
                                        <input 
                                            value={editDonorData.facebookURL || ''} 
                                            onChange={e => setEditDonorData({...editDonorData, facebookURL: e.target.value})}
                                            className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                            placeholder="ফেসবুক প্রোফাইল লিংক"
                                        />
                                    </div>
                                    <input 
                                        value={editDonorData.photoURL || ''} 
                                        onChange={e => setEditDonorData({...editDonorData, photoURL: e.target.value})}
                                        className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                        placeholder="প্রোফাইল ছবির লিংক"
                                    />
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <div className="flex flex-col gap-1">
                                            <label className="text-[10px] font-bold text-gray-400 ml-1 uppercase tracking-tighter">অথবা ছবি আপলোড করুন</label>
                                            <input 
                                                type="file" 
                                                accept="image/*" 
                                                onChange={(e) => {
                                                    const file = e.target.files?.[0];
                                                    if (file) {
                                                        const reader = new FileReader();
                                                        reader.onloadend = async () => {
                                                            try {
                                                                const compressed = await compressImage(reader.result as string);
                                                                setEditDonorData({...editDonorData, photoURL: compressed});
                                                            } catch (err) {
                                                                console.error('Image compression failed', err);
                                                                setEditDonorData({...editDonorData, photoURL: reader.result as string});
                                                            }
                                                        };
                                                        reader.readAsDataURL(file);
                                                    }
                                                }}
                                                className="p-2 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                            />
                                        </div>
                                        {(() => {
                                            const adminEditDonorPreviewURL = editDonorData.photoURL?.trim() || getFacebookPhotoURL(editDonorData.facebookURL);
                                            return (
                                                <div className="flex items-center gap-3 bg-red-50/40 p-2.5 rounded-xl border border-red-100/50">
                                                    <div className="w-12 h-12 rounded-full border border-red-200 p-0.5 bg-white overflow-hidden shrink-0 shadow-sm">
                                                        {!!adminEditDonorPreviewURL ? (
                                                            <img src={adminEditDonorPreviewURL} alt="Preview" className="w-full h-full rounded-full object-cover" referrerPolicy="no-referrer" />
                                                        ) : (
                                                            <div className="w-full h-full rounded-full bg-red-50 flex items-center justify-center text-red-500 font-bold text-base">
                                                                {(editDonorData.name || '?').charAt(0)}
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="text-[11px] font-bold text-gray-700 leading-tight">ছবি প্রিভিউ</p>
                                                        <p className="text-[9px] text-gray-500 truncate font-medium">
                                                            {adminEditDonorPreviewURL ? 'সফল' : 'নেই'}
                                                        </p>
                                                    </div>
                                                </div>
                                            );
                                        })()}
                                    </div>
                                    <input 
                                        value={editDonorData.coverURL || ''} 
                                        onChange={e => setEditDonorData({...editDonorData, coverURL: e.target.value})}
                                        className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                        placeholder="কভার ফটোর লিংক"
                                    />
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <div className="flex flex-col gap-1">
                                            <label className="text-[10px] font-bold text-gray-400 ml-1 uppercase tracking-tighter">অথবা কভার ফটো আপলোড করুন</label>
                                            <input 
                                                type="file" 
                                                accept="image/*" 
                                                onChange={(e) => {
                                                    const file = e.target.files?.[0];
                                                    if (file) {
                                                        const reader = new FileReader();
                                                        reader.onloadend = async () => {
                                                            try {
                                                                const compressed = await compressImage(reader.result as string);
                                                                setEditDonorData({...editDonorData, coverURL: compressed});
                                                            } catch (err) {
                                                                console.error('Image compression failed', err);
                                                                setEditDonorData({...editDonorData, coverURL: reader.result as string});
                                                            }
                                                        };
                                                        reader.readAsDataURL(file);
                                                    }
                                                }}
                                                className="p-2 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                            />
                                        </div>
                                        {(() => {
                                            const adminEditCoverPreviewURL = editDonorData.coverURL?.trim();
                                            return (
                                                <div className="flex items-center gap-3 bg-red-50/40 p-2.5 rounded-xl border border-red-100/50">
                                                    <div className="w-12 h-12 rounded-lg border border-red-200 p-0.5 bg-white overflow-hidden shrink-0 shadow-sm">
                                                        {!!adminEditCoverPreviewURL ? (
                                                            <img src={adminEditCoverPreviewURL} alt="Cover Preview" className="w-full h-full rounded-lg object-cover" referrerPolicy="no-referrer" />
                                                        ) : (
                                                            <div className="w-full h-full rounded-lg bg-red-50 flex items-center justify-center text-red-500 font-bold text-base">
                                                                C
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="text-[11px] font-bold text-gray-700 leading-tight">কভার ফটো প্রিভিউ</p>
                                                        <p className="text-[9px] text-gray-500 truncate font-medium">
                                                            {adminEditCoverPreviewURL ? 'সফল' : 'নেই'}
                                                        </p>
                                                    </div>
                                                </div>
                                            );
                                        })()}
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <div className="flex flex-col gap-1">
                                            <label className="text-[10px] font-bold text-gray-400 ml-1 uppercase tracking-tighter">রক্তের গ্রুপ</label>
                                            <CustomSelect 
                                                label="রক্তের গ্রুপ"
                                                value={editDonorData.bloodGroup || ''}
                                                options={BLOOD_GROUPS}
                                                onChange={val => setEditDonorData({...editDonorData, bloodGroup: val})}
                                                placeholder="রক্তের গ্রুপ"
                                            />
                                        </div>
                                        <div className="flex flex-col gap-1">
                                            <label className="text-[10px] font-bold text-gray-400 ml-1 uppercase tracking-tighter">সর্বশেষ রক্তদান</label>
                                            <input 
                                                type="date"
                                                value={editDonorData.lastDonationDate || ''} 
                                                onChange={e => setEditDonorData({...editDonorData, lastDonationDate: e.target.value})}
                                                className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                            />
                                        </div>
                                    </div>
                                    <div className="flex flex-col gap-1.5 mt-1 border border-gray-100 p-3 rounded-2xl bg-gray-50/50">
                                        <label className="text-[11px] font-bold text-gray-700 ml-1">ম্যাপ থেকে লোকেশন নির্বাচন করুন (অটো-সিলেক্ট)</label>
                                        <div className="h-56 w-full rounded-xl overflow-hidden border border-gray-200">
                                            <LocationPickerMap 
                                                value={editDonorData.location || null} 
                                                onChange={(loc) => {
                                                    if (loc) {
                                                        const autoLoc = getClosestMuktagachaLocation(loc.lat, loc.lng);
                                                        setEditDonorData({
                                                            ...editDonorData,
                                                            location: { lat: loc.lat, lng: loc.lng },
                                                            ...autoLoc
                                                        });
                                                    } else {
                                                        setEditDonorData({
                                                            ...editDonorData,
                                                            location: undefined,
                                                            division: '',
                                                            district: '',
                                                            upazila: '',
                                                            union: '',
                                                            area: ''
                                                        });
                                                    }
                                                }} 
                                            />
                                        </div>
                                        <span className="text-[10px] text-gray-400 font-medium ml-1">ম্যাপে ক্লিক করলে ময়মনসিংহ, মুক্তাগাছার বিভাগ, জেলা, উপজেলা, ইউনিয়ন এবং গ্রাম স্বয়ংক্রিয়ভাবে নিচে সিলেক্ট হয়ে যাবে।</span>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <CustomSelect 
                                            label="বিভাগ"
                                            value={editDonorData.division || ''}
                                            options={Object.keys(LOCATIONS)}
                                            onChange={val => setEditDonorData({...editDonorData, division: val, district: '', upazila: '', union: '', area: ''})}
                                            placeholder="বিভাগ"
                                        />
                                        <CustomSelect 
                                            label="জেলা"
                                            value={editDonorData.district || ''}
                                            options={editDonorData.division ? LOCATIONS[editDonorData.division as keyof typeof LOCATIONS] : []}
                                            onChange={val => setEditDonorData({...editDonorData, district: val, upazila: '', union: '', area: ''})}
                                            placeholder="জেলা"
                                        />
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <CustomSelect 
                                             label="উপজেলা"
                                             value={editDonorData.upazila || ''} 
                                             options={editDonorData.district ? (UPAZILAS[editDonorData.district] || []) : []}
                                             onChange={val => setEditDonorData({...editDonorData, upazila: val, union: '', area: ''})}
                                             placeholder="উপজেলা"
                                        />
                                        {editDonorData.upazila && UNIONS[editDonorData.upazila] ? (
                                            <CustomSelect 
                                                 label="ইউনিয়ন/এলাকা"
                                                 value={editDonorData.union || ''} 
                                                 options={UNIONS[editDonorData.upazila]}
                                                 onChange={val => setEditDonorData({...editDonorData, union: val, area: ''})}
                                                 placeholder="ইউনিয়ন নির্বাচন করুন"
                                            />
                                        ) : (
                                            <input 
                                                 value={editDonorData.union || ''} 
                                                 onChange={e => setEditDonorData({...editDonorData, union: e.target.value})}
                                                 className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                                 placeholder="ইউনিয়ন"
                                            />
                                        )}
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-1 gap-2">
                                        {editDonorData.upazila === "মুক্তাগাছা" && editDonorData.union && MUKTAGACHA_DATA[editDonorData.union as keyof typeof MUKTAGACHA_DATA] ? (
                                            <CustomSelect 
                                                label="এলাকা"
                                                value={editDonorData.area || ''}
                                                options={MUKTAGACHA_DATA[editDonorData.union as keyof typeof MUKTAGACHA_DATA]}
                                                onChange={val => setEditDonorData({...editDonorData, area: val})}
                                                placeholder="এলাকা"
                                            />
                                        ) : (
                                            <input 
                                                value={editDonorData.area || ''} 
                                                onChange={e => setEditDonorData({...editDonorData, area: e.target.value})}
                                                className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                                placeholder="এলাকা/গ্রাম" 
                                            />
                                        )}
                                    </div>

                                    {/* Permanent Address for Admin Edit Donor */}
                                    <div className="border-t border-gray-200 pt-3 mt-2">
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="text-xs font-bold text-gray-700 uppercase">স্থায়ী ঠিকানা</span>
                                            <button 
                                                type="button" 
                                                onClick={() => setEditDonorData({
                                                    ...editDonorData, 
                                                    permDivision: editDonorData.division, 
                                                    permDistrict: editDonorData.district, 
                                                    permUpazila: editDonorData.upazila, 
                                                    permUnion: editDonorData.union, 
                                                    permArea: editDonorData.area 
                                                })}
                                                className="text-[10px] font-bold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 px-2 py-0.5 rounded-md"
                                            >
                                                বর্তমান ঠিকানার মতোই
                                            </button>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
                                            <CustomSelect 
                                                label="স্থায়ী বিভাগ"
                                                value={editDonorData.permDivision || ''}
                                                options={Object.keys(LOCATIONS)}
                                                onChange={val => setEditDonorData({...editDonorData, permDivision: val, permDistrict: '', permUpazila: '', permUnion: '', permArea: ''})}
                                                placeholder="স্থায়ী বিভাগ"
                                            />
                                            <CustomSelect 
                                                label="স্থায়ী জেলা"
                                                value={editDonorData.permDistrict || ''}
                                                options={editDonorData.permDivision ? LOCATIONS[editDonorData.permDivision as keyof typeof LOCATIONS] : []}
                                                onChange={val => setEditDonorData({...editDonorData, permDistrict: val, permUpazila: '', permUnion: '', permArea: ''})}
                                                placeholder="স্থায়ী জেলা"
                                            />
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
                                            <CustomSelect 
                                                label="স্থায়ী উপজেলা"
                                                value={editDonorData.permUpazila || ''} 
                                                options={editDonorData.permDistrict ? (UPAZILAS[editDonorData.permDistrict] || []) : []}
                                                onChange={val => setEditDonorData({...editDonorData, permUpazila: val, permUnion: '', permArea: ''})}
                                                placeholder="স্থায়ী উপজেলা"
                                            />
                                            {editDonorData.permUpazila && UNIONS[editDonorData.permUpazila] ? (
                                                <CustomSelect 
                                                    label="স্থায়ী ইউনিয়ন"
                                                    value={editDonorData.permUnion || ''} 
                                                    options={UNIONS[editDonorData.permUpazila]}
                                                    onChange={val => setEditDonorData({...editDonorData, permUnion: val, permArea: ''})}
                                                    placeholder="স্থায়ী ইউনিয়ন"
                                                />
                                            ) : (
                                                <input 
                                                    value={editDonorData.permUnion || ''} 
                                                    onChange={e => setEditDonorData({...editDonorData, permUnion: e.target.value})}
                                                    className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                                    placeholder="স্থায়ী ইউনিয়ন"
                                                />
                                            )}
                                        </div>
                                        <div className="grid grid-cols-1 gap-2">
                                            <input 
                                                value={editDonorData.permArea || ''} 
                                                onChange={e => setEditDonorData({...editDonorData, permArea: e.target.value})}
                                                className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                                placeholder="স্থায়ী এলাকা/গ্রাম" 
                                            />
                                        </div>
                                    </div>
                                    <div className="flex gap-2 mt-1">
                                        <button 
                                            onClick={handleUpdateDonor}
                                            disabled={loading}
                                            className="flex-1 bg-red-600 text-white py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-red-100 active:scale-95 transition-all"
                                        >
                                            <Save size={14} /> {loading ? 'আপডেট হচ্ছে...' : 'সেভ করুন'}
                                        </button>
                                        <button 
                                            onClick={() => setEditingDonorId(null)}
                                            className="px-4 bg-gray-100 text-gray-500 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 active:scale-95 transition-all"
                                        >
                                            <X size={14} /> বাতিল
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="relative flex items-center group gap-4 w-full pr-16 min-h-[72px]">
                                    {/* Left: Avatar/Photo centered vertically */}
                                    <div className="shrink-0 relative">
                                        <div className="w-14 h-14 rounded-full border-2 border-red-600 p-0.5 bg-white overflow-hidden shadow-sm flex items-center justify-center">
                                            {(() => {
                                                const donorPhoto = donor.photoURL || getFacebookPhotoURL(donor.facebookURL);
                                                return !!donorPhoto ? (
                                                    <img src={donorPhoto} alt={donor.name} className="w-full h-full rounded-full object-cover" referrerPolicy="no-referrer" />
                                                ) : (
                                                    <div className="w-full h-full rounded-full bg-red-50 flex items-center justify-center text-red-600 font-black text-xl">
                                                        {(donor.name || '?').charAt(0)}
                                                    </div>
                                                );
                                            })()}
                                        </div>
                                        <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-white px-2 py-0.5 rounded-full shadow-md border border-red-50 flex items-center justify-center z-10 min-w-[32px]">
                                            <span className="text-[10px] sm:text-[11px] font-black text-red-600 leading-none">{donor.bloodGroup || '?'}</span>
                                        </div>
                                    </div>

                                    {/* Right: Details (Name, Phone, Address) */}
                                    <div className="min-w-0 flex-1 py-1">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            <h4 className="font-bold text-gray-900 text-sm sm:text-base leading-tight truncate">{donor.name || 'অজ্ঞাত সদস্য'}</h4>
                                            {donor.isVerified ? (
                                                <span className="inline-flex items-center gap-0.5 text-[10px] bg-blue-50 text-blue-600 font-extrabold px-2 py-0.5 rounded-full border border-blue-200 shrink-0">
                                                    <ShieldCheck size={11} className="fill-blue-500 text-blue-500" /> এডমিন ভেরিফাইড
                                                </span>
                                            ) : is100PercentProfileComplete(donor) ? (
                                                <span className="inline-flex items-center gap-0.5 text-[10px] bg-blue-50 text-blue-600 font-extrabold px-2 py-0.5 rounded-full border border-blue-200 shrink-0">
                                                    <ShieldCheck size={11} className="fill-blue-500 text-blue-500" /> ১০০% প্রোফাইল ব্যাজ
                                                </span>
                                            ) : ((donor.donationCount || 0) >= 3 || (donor.donationHistory && donor.donationHistory.length >= 3)) ? (
                                                <span className="inline-flex items-center gap-0.5 text-[10px] bg-amber-100 text-amber-800 font-extrabold px-2 py-0.5 rounded-full border border-amber-300 shrink-0">
                                                    🏆 ৩+ ডোনেশন
                                                </span>
                                            ) : null}
                                        </div>
                                        <p className="text-[11px] sm:text-xs text-gray-500 font-semibold truncate mt-1 flex items-center gap-1">
                                            <span>📞</span> <a href={`tel:${donor.phone}`} className="hover:underline text-gray-700">{donor.phone || 'নম্বর নেই'}</a>
                                        </p>
                                        <p className="text-[10px] sm:text-[11px] text-red-600 font-bold uppercase tracking-tighter truncate mt-1 flex items-center gap-1">
                                            <span>📍</span> {donor.area || 'এলাকা নেই'}, {donor.union || 'ইউনিয়ন নেই'}
                                            {(donor.upazila || donor.district) && (
                                              <>
                                                {donor.upazila && `, ${donor.upazila}`}
                                                {donor.district && `, ${donor.district}`}
                                              </>
                                            )}
                                        </p>
                                    </div>

                                    {/* Top Right: Action Buttons */}
                                    <div className="absolute top-0 right-0 flex gap-1 bg-white/80 backdrop-blur-xs rounded-bl-xl pl-1 pb-1">
                                        <button 
                                            onClick={async () => {
                                                try {
                                                    const isNowVerified = !donor.isVerified;
                                                    const docRef = doc(db, 'donors', donor.uid);
                                                    await updateDoc(docRef, {
                                                        isVerified: isNowVerified,
                                                        verificationStatus: isNowVerified ? 'verified' : 'none'
                                                    });
                                                    onUpdate();
                                                } catch (err: any) {
                                                    alert('ভেরিফিকেশন পরিবর্তন ব্যর্থ হয়েছে: ' + err.message);
                                                }
                                            }}
                                            className={`p-1.5 sm:p-2 rounded-xl transition-all ${donor.isVerified ? 'text-blue-500 hover:bg-blue-50' : 'text-gray-400 hover:text-blue-500'}`}
                                            title={donor.isVerified ? "ভেরিফিকেশন বাতিল করুন" : "ভেরিফাই করুন (Verify)"}
                                        >
                                            <ShieldCheck size={18} className={donor.isVerified ? "fill-blue-500 text-blue-500" : ""} />
                                        </button>
                                        <button 
                                            onClick={() => {
                                                setEditingDonorId(donor.uid);
                                                setEditDonorData(donor);
                                            }}                                                 className="p-1.5 sm:p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                                            title="এডিট করুন"
                                        >
                                            <Edit2 size={18} />
                                        </button>
                                        <button 
                                            onClick={() => handleDeleteDonor(donor.id || donor.uid)}
                                            className="p-1.5 sm:p-2 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-xl transition-all"
                                            title="মুছে ফেলুন"
                                        >
                                            <Trash2 size={18} />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                    {filteredDonors.length === 0 && (
                        <div className="text-center py-10 text-gray-400 italic text-sm">কোনো রক্তদাতা পাওয়া যায়নি</div>
                    )}
                </div>
            </div>
        )}

        {activeTab === 'requests' && (
            <div className="flex flex-col gap-6">
                <div className="flex justify-between items-end px-1">
                    <h2 className="text-xl font-black text-gray-800">রক্তের রিকোয়েস্ট</h2>
                    {bloodRequests.some(r => r.status === 'Completed') && (
                        <button 
                            onClick={async () => {
                                if (confirm('সব সম্পন্ন হওয়া রিকোয়েস্ট মুছে ফেলতে চান?')) {
                                    const completed = bloodRequests.filter(r => r.status === 'Completed');
                                    for (const r of completed) {
                                        await deleteDoc(doc(db, 'requests', r.id!));
                                    }
                                    onUpdate();
                                }
                            }}
                            className="text-[10px] text-red-600 font-black px-3 py-1.5 rounded-xl border border-red-100 bg-red-50 hover:bg-red-100 transition-colors"
                        >
                            সব সম্পন্ন মুছুন
                        </button>
                    )}
                </div>

                <div className="flex flex-col gap-4">
                    {bloodRequests.map(req => (
                        <div key={req.id} className={`bg-white p-5 rounded-3xl shadow-sm border transition-all ${
                            req.status === 'Completed' ? 'border-emerald-100 bg-emerald-50/10' : 'border-gray-100'
                        } ${editingRequestId === req.id ? 'border-red-200 ring-2 ring-red-50' : ''}`}>
                            
                            {editingRequestId === req.id ? (
                                <div className="flex flex-col gap-3">
                                    <h4 className="font-bold text-red-600 text-xs uppercase px-1">রিকোয়েস্ট তথ্য এডিট করুন</h4>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <div className="flex flex-col gap-1">
                                            <label className="text-[10px] text-gray-400 ml-1 font-bold">রোগীর সমস্যা</label>
                                            <CustomSelect 
                                                label="সমস্যা নির্বাচন করুন"
                                                value={editRequestData.patientProblem || ''}
                                                options={PATIENT_PROBLEMS}
                                                onChange={val => setEditRequestData({...editRequestData, patientProblem: val})}
                                                placeholder="রোগীর সমস্যা"
                                            />
                                        </div>
                                        <div className="flex flex-col gap-1">
                                            <label className="text-[10px] text-gray-400 ml-1 font-bold">রক্তের গ্রুপ</label>
                                            <CustomSelect 
                                                label="রক্তের গ্রুপ"
                                                value={editRequestData.bloodGroup || ''}
                                                options={BLOOD_GROUPS}
                                                onChange={val => setEditRequestData({...editRequestData, bloodGroup: val})}
                                                placeholder="রক্তের গ্রুপ"
                                            />
                                        </div>
                                    </div>

                                    {/* Patient Address Edit */}
                                    <div className="bg-gray-50 p-3 rounded-2xl border border-gray-100 flex flex-col gap-2">
                                        <p className="text-[10px] font-black text-gray-400 uppercase px-1">রোগীর ঠিকানা</p>
                                        <div className="grid grid-cols-2 gap-2">
                                            <CustomSelect 
                                                label="বিভাগ"
                                                value={editRequestData.patientDivision || ''}
                                                options={Object.keys(LOCATIONS)}
                                                onChange={val => setEditRequestData({...editRequestData, patientDivision: val, patientDistrict: '', patientUpazila: '', patientUnion: '', patientArea: ''})}
                                                placeholder="বিভাগ"
                                            />
                                            <CustomSelect 
                                                label="জেলা"
                                                value={editRequestData.patientDistrict || ''}
                                                options={editRequestData.patientDivision ? LOCATIONS[editRequestData.patientDivision as keyof typeof LOCATIONS] : []}
                                                onChange={val => setEditRequestData({...editRequestData, patientDistrict: val, patientUpazila: '', patientUnion: '', patientArea: ''})}
                                                placeholder="জেলা"
                                            />
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            <CustomSelect 
                                                label="উপজেলা"
                                                value={editRequestData.patientUpazila || ''}
                                                options={editRequestData.patientDistrict ? UPAZILAS[editRequestData.patientDistrict] || [] : []}
                                                onChange={val => setEditRequestData({...editRequestData, patientUpazila: val, patientUnion: '', patientArea: ''})}
                                                placeholder="উপজেলা"
                                            />
                                            <CustomSelect 
                                                label="ইউনিয়ন"
                                                value={editRequestData.patientUnion || ''}
                                                options={editRequestData.patientUpazila ? UNIONS[editRequestData.patientUpazila] || [] : []}
                                                onChange={val => setEditRequestData({...editRequestData, patientUnion: val, patientArea: ''})}
                                                placeholder="ইউনিয়ন"
                                            />
                                        </div>
                                        {editRequestData.patientUnion && MUKTAGACHA_DATA[editRequestData.patientUnion as keyof typeof MUKTAGACHA_DATA] ? (
                                            <CustomSelect 
                                                label="এলাকা"
                                                value={editRequestData.patientArea || ''}
                                                options={MUKTAGACHA_DATA[editRequestData.patientUnion as keyof typeof MUKTAGACHA_DATA]}
                                                onChange={val => setEditRequestData({...editRequestData, patientArea: val})}
                                                placeholder="এলাকা"
                                            />
                                        ) : (
                                            <input 
                                                value={editRequestData.patientArea || ''} 
                                                onChange={e => setEditRequestData({...editRequestData, patientArea: e.target.value})}
                                                className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                                placeholder="এলাকার নাম"
                                            />
                                        )}
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <input 
                                            value={editRequestData.contactPhone} 
                                            onChange={e => setEditRequestData({...editRequestData, contactPhone: e.target.value})}
                                            className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500 font-bold"
                                            placeholder="ফোন"
                                        />
                                        <input 
                                            value={editRequestData.hospital} 
                                            onChange={e => setEditRequestData({...editRequestData, hospital: e.target.value})}
                                            className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                                            placeholder="হাসপাতাল/ঠিকানা"
                                        />
                                    </div>
                                    <div className="flex gap-2 mt-1">
                                        <button 
                                            onClick={handleUpdateRequest}
                                            disabled={loading}
                                            className="flex-1 bg-red-600 text-white py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-red-100 active:scale-95 transition-all"
                                        >
                                            <Save size={14} /> {loading ? 'আপডেট হচ্ছে...' : 'সেভ করুন'}
                                        </button>
                                        <button 
                                            onClick={() => setEditingRequestId(null)}
                                            className="px-4 bg-gray-100 text-gray-500 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 active:scale-95 transition-all"
                                        >
                                            <X size={14} /> বাতিল
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <div className="flex flex-col-reverse sm:flex-row justify-between items-end sm:items-start mb-3 gap-3 w-full">
                                        <div className="flex flex-col gap-0.5 self-start sm:self-auto w-full">
                                            <div className="flex items-center gap-2">
                                                <h4 className="font-black text-gray-900">{req.patientProblem}</h4>
                                                <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded-lg text-[10px] font-black">{req.bloodGroup}</span>
                                            </div>
                                            {req.patientArea || req.patientUnion || req.patientUpazila || req.patientDistrict || req.patientDivision ? (
                                                <p className="text-[10px] text-gray-400 font-bold truncate max-w-[180px]">
                                                    ঠিকানা: {[req.patientArea, req.patientUnion, req.patientUpazila, req.patientDistrict].filter(Boolean).join(', ')}
                                                </p>
                                            ) : req.patientAddress && (
                                                <p className="text-[10px] text-gray-400 font-bold">ঠিকানা: {req.patientAddress}</p>
                                            )}
                                            <p className="text-[11px] text-gray-500 font-medium">হাসপাতাল: {req.hospital}</p>
                                        </div>
                                        <div className="flex gap-1">
                                            <button 
                                                onClick={() => {
                                                    setEditingRequestId(req.id!);
                                                    setEditRequestData(req);
                                                }} 
                                                className="p-2.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                                            >
                                                <Edit2 size={16} />
                                            </button>
                                            <button 
                                                onClick={() => handleDeleteRequest(req.id!)} 
                                                className="p-2.5 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-xl transition-all"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </div>
                                    
                                    <div className="bg-gray-50/50 p-2.5 rounded-2xl flex justify-between items-center mb-4">
                                        <div className="flex flex-col">
                                            <span className="text-[9px] text-gray-400 font-bold uppercase">যোগাযোগ</span>
                                            <span className="text-xs font-bold text-gray-700">
                                                <a href={`tel:${req.contactPhone}`} className="hover:underline">{req.contactPhone}</a>
                                            </span>
                                        </div>
                                        {req.status === 'Completed' ? (
                                            <div className="flex items-center gap-1.5 text-emerald-600">
                                                <CheckCircle2 size={14} />
                                                <span className="text-[10px] font-black">সম্পন্ন</span>
                                            </div>
                                        ) : (
                                            <button 
                                                onClick={() => handleUpdateStatus(req.id!, 'Completed')} 
                                                className="bg-emerald-600 text-white px-4 py-1.5 rounded-xl text-[10px] font-black shadow-lg shadow-emerald-100 active:scale-95 transition-all"
                                            >
                                                সম্পন্ন করুন
                                            </button>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    ))}
                    {bloodRequests.length === 0 && (
                        <div className="text-center py-10 text-gray-400 italic text-sm">কোনো রিকোয়েস্ট নেই</div>
                    )}
                </div>
            </div>
        )}

        {activeTab === 'admins' && isSuperAdmin && (
            <div className="flex flex-col gap-6">
                <div className="bg-white p-6 rounded-3xl border border-red-100 shadow-sm flex flex-col gap-4">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="bg-red-50 p-2 rounded-xl">
                            <ShieldCheck className="text-red-600" size={20} />
                        </div>
                        <h3 className="text-lg font-black text-gray-800">নতুন এডমিন যোগ করুন</h3>
                    </div>
                    
                    <div className="space-y-3">
                        <div className="relative">
                            <input 
                                type="email"
                                placeholder="এডমিন ইমেইল"
                                value={newAdminEmail}
                                onChange={(e) => setNewAdminEmail(e.target.value)}
                                className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-red-100"
                            />
                            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                        </div>
                        <div className="relative">
                            <input 
                                type="text"
                                placeholder="পাসওয়ার্ড সেট করুন"
                                value={newAdminPassword}
                                onChange={(e) => setNewAdminPassword(e.target.value)}
                                className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-red-100"
                            />
                            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                        </div>
                        <button 
                            onClick={handleAddAdmin}
                            disabled={loading}
                            className="w-full bg-red-600 hover:bg-red-700 text-white font-black py-4 rounded-2xl shadow-lg shadow-red-100 active:scale-95 transition-all text-sm mt-2"
                        >
                            {loading ? 'প্রসেসিং...' : 'এডমিন হিসেবে সেভ করুন'}
                        </button>
                    </div>
                </div>

                <div className="flex flex-col gap-3">
                    <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest px-1">এডমিন তালিকা</h3>
                    <div className="space-y-3">
                        {admins.map(admin => (
                            <div key={admin.id} className="bg-white p-4 rounded-3xl border border-gray-100 shadow-sm flex items-center justify-between group">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center text-red-600">
                                        <Mail size={18} />
                                    </div>
                                    <div>
                                        <p className="font-bold text-gray-900 text-sm">{admin.email}</p>
                                        <p className="text-[10px] text-gray-400 font-bold uppercase">পাসওয়ার্ড: {admin.password}</p>
                                    </div>
                                </div>
                                <button 
                                    onClick={() => handleDeleteAdmin(admin.id!)}
                                    className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                                >
                                    <Trash2 size={18} />
                                </button>
                            </div>
                        ))}
                        {admins.length === 0 && (
                            <div className="text-center py-8 text-gray-400 italic text-sm">কোনো সাব-এডমিন যোগ করা হয়নি</div>
                        )}
                    </div>
                </div>
            </div>
        )}

        {activeTab === 'logs' && (
            <div className="flex flex-col gap-5">
                <div className="px-1 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-xl font-black text-gray-800">মার্জ হিস্ট্রি (লগ)</h2>
                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-1">সফলভাবে মার্জ হওয়া প্রোফাইলগুলোর তালিকা</p>
                    </div>
                    <div className="flex flex-col md:flex-row gap-2 flex-1 md:max-w-xl md:justify-end">
                        <select 
                            value={logFilterAdminEmail}
                            onChange={(e) => setLogFilterAdminEmail(e.target.value)}
                            className="bg-white border border-gray-100 rounded-2xl px-4 py-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-red-100 font-bold text-gray-700"
                        >
                            <option value="All">সকল এডমিন</option>
                            {Array.from(new Set(mergeLogs.map(l => l.adminEmail).filter(Boolean))).map(email => (
                                <option key={email} value={email}>{email}</option>
                            ))}
                        </select>
                        <div className="relative flex-1 max-w-sm">
                            <input 
                                type="text"
                                placeholder="রক্তদাতার নাম বা ইমেইল দিয়ে খুঁজুন..."
                                value={logSearch}
                                onChange={(e) => setLogSearch(e.target.value)}
                                className="w-full pl-10 pr-4 py-3 bg-white border border-gray-100 rounded-2xl text-sm shadow-sm focus:ring-2 focus:ring-red-100 outline-none"
                            />
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                        </div>
                    </div>
                </div>
                
                <div className="grid grid-cols-1 gap-3">
                    {mergeLogs.filter(log => {
                        const searchLower = logSearch.toLowerCase();
                        const matchesSearch = log.oldDonorName?.toLowerCase().includes(searchLower) ||
                            log.newUserName?.toLowerCase().includes(searchLower) ||
                            log.adminName?.toLowerCase().includes(searchLower) ||
                            log.adminEmail?.toLowerCase().includes(searchLower);
                        const matchesAdmin = logFilterAdminEmail === 'All' || log.adminEmail === logFilterAdminEmail;
                        return matchesSearch && matchesAdmin;
                    }).length === 0 ? (
                        <div className="bg-white p-12 rounded-3xl border border-gray-100 flex flex-col items-center justify-center text-center">
                            <History size={48} className="text-gray-100 mb-4" />
                            <p className="text-sm font-bold text-gray-400">কোনো হিস্ট্রি পাওয়া যায়নি</p>
                        </div>
                    ) : mergeLogs.filter(log => {
                        const searchLower = logSearch.toLowerCase();
                        const matchesSearch = log.oldDonorName?.toLowerCase().includes(searchLower) ||
                            log.newUserName?.toLowerCase().includes(searchLower) ||
                            log.adminName?.toLowerCase().includes(searchLower) ||
                            log.adminEmail?.toLowerCase().includes(searchLower);
                        const matchesAdmin = logFilterAdminEmail === 'All' || log.adminEmail === logFilterAdminEmail;
                        return matchesSearch && matchesAdmin;
                    }).map(log => (
                        <div key={log.id} className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm flex flex-col gap-3">
                            <div className="flex items-center justify-between border-b border-gray-50 pb-3">
                                <div className="flex items-center gap-2">
                                    <ShieldCheck size={16} className="text-emerald-500" />
                                    <div className="flex flex-col">
                                        <p className="text-[10px] font-black text-gray-700 uppercase tracking-widest">{log.adminName}</p>
                                        <p className="text-[8px] font-bold text-gray-400">{log.adminEmail}</p>
                                    </div>
                                </div>
                                <p className="text-[10px] font-bold text-gray-400">
                                    {log.timestamp?.toDate ? log.timestamp.toDate().toLocaleString('bn-BD') : 'N/A'}
                                </p>
                            </div>
                            <div className="flex items-center justify-between gap-4">
                                <div className="flex-1 text-center p-3 bg-red-50/50 rounded-2xl">
                                    <p className="text-[8px] font-black text-red-300 uppercase mb-1">পুরাতন প্রোফাইল</p>
                                    <p className="text-xs font-black text-gray-700">{log.oldDonorName}</p>
                                </div>
                                <div className="shrink-0 text-gray-300">
                                    <ArrowRight size={16} />
                                </div>
                                <div className="flex-1 text-center p-3 bg-emerald-50/50 rounded-2xl">
                                    <p className="text-[8px] font-black text-emerald-300 uppercase mb-1">নতুন ইউজার</p>
                                    <p className="text-xs font-black text-gray-700">{log.newUserName}</p>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        )}
        
        {/* Render ProfileMergeModal if a claim is selected */}
        {selectedClaim && (
            <ProfileMergeModal 
                claim={selectedClaim}
                donors={donors}
                onClose={() => setSelectedClaim(null)}
                onMerge={handleMergeProfileFinal}
                onReject={async () => {
                  if (selectedClaim.id) {
                    await handleDeleteClaim(selectedClaim.id);
                  }
                }}
                loading={loading}
            />
        )}

        {/* Render AdminAccountMergeModal if admin merge is triggered */}
        {showAdminMergeModal && (
            <AdminAccountMergeModal 
                donors={donors}
                onClose={() => setShowAdminMergeModal(false)}
                onComplete={onUpdate}
                currentAdmin={currentAdmin}
            />
        )}
        <AnimatePresence>
            {showContactPicker && (
                <ContactPickerModal 
                    contacts={pickedContacts}
                    onClose={() => setShowContactPicker(false)}
                    onSelect={(contact) => {
                        setNewDonorData(prev => ({
                            ...prev,
                            name: contact.name,
                            phone: contact.phone,
                            photoURL: contact.icon || prev.photoURL
                        }));
                        setShowContactPicker(false);
                    }}
                />
            )}
        </AnimatePresence>
    </div>
  );
}

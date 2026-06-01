/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import React from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { collection, getDocs, doc, setDoc, getDoc, getDocFromServer, onSnapshot, updateDoc, deleteDoc, increment, serverTimestamp, query, where } from 'firebase/firestore'; 
import { Pencil, Droplet, X, Phone, MapPin, Mail, Facebook, History, Trash2, Users, Eye, LogOut, Menu, ShieldCheck, Home, Plus, PlusCircle, User, MessageSquare } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import CustomSelect from '@/src/components/ui/CustomSelect';
import { auth, db, provider } from '@/src/lib/firebase';
import { Donor, BloodRequest, Admin } from '@/src/types';
import { MUKTAGACHA_DATA, LOCATIONS, UPAZILAS, UNIONS } from '@/src/constants';
import AdminDashboard from '@/src/components/AdminDashboard';
import RequestForm from '@/src/components/RequestForm';
import DonorForm from '@/src/components/DonorForm';
import BottomNav from '@/src/components/BottomNav';
import HomeView from '@/src/components/HomeView';
import SideMenu from '@/src/components/SideMenu';

// --- Firebase Error Handling ---
enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}
function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: { userId: auth.currentUser?.uid },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  
  // Don't throw for network-related errors which are common in preview environments
  const isNetworkError = error instanceof Error && (
    error.message.includes('the client is offline') || 
    error.message.includes('unavailable') ||
    error.message.includes('Could not reach Cloud Firestore backend')
  );

  if (!isNetworkError) {
     throw new Error(JSON.stringify(errInfo));
  }
}

const ordinalSuffix = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

const DonorCard: React.FC<{ donor: Donor, showDetails: boolean, isMe?: boolean }> = ({ donor, showDetails, isMe }) => {
  const donationCount = donor.donationHistory?.length || 0;
  const lastDonationDate = donor.donationHistory?.length > 0 ? donor.donationHistory[donor.donationHistory.length - 1] : donor.lastDonationDate;
  
  let isAvailable = true;
  if (lastDonationDate) {
    const lastDate = new Date(lastDonationDate);
    const nextDate = new Date(lastDate);
    nextDate.setMonth(nextDate.getMonth() + 3);
    isAvailable = new Date() >= nextDate;
  }

  return (
    <div className="bg-white p-3.5 sm:p-6 rounded-[24px] border border-gray-100 shadow-sm transition-all hover:shadow-md w-full overflow-hidden">
      <div className="flex flex-row items-center gap-3 sm:gap-6">
        {/* Left: Avatar with Badge */}
        <div className="shrink-0">
          <div className="relative">
            <div className="w-16 h-16 sm:w-24 sm:h-24 rounded-full border-2 border-red-600 p-0.5 bg-white overflow-hidden shadow-sm">
              {donor.photoURL ? (
                <img src={donor.photoURL} alt={donor.name} className="w-full h-full rounded-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <div className="w-full h-full rounded-full bg-red-50 flex items-center justify-center text-red-600 font-black text-xl sm:text-3xl">
                  {donor.name?.charAt(0)}
                </div>
              )}
            </div>
            <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-white px-2 sm:px-4 py-0.5 sm:py-1 rounded-full border border-red-100 shadow-lg flex items-center justify-center z-10 min-w-[36px] sm:min-w-[44px]">
               <span className="text-[10px] sm:text-[14px] font-black text-red-600 leading-none">{donor.bloodGroup}</span>
            </div>
          </div>
        </div>

        {/* Right: Info Section */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="mb-2 sm:mb-3">
            <h2 className="text-base sm:text-xl font-bold text-gray-900 truncate">
              {donor.name} {isMe && <span className="text-gray-400 font-bold text-[9px] sm:text-xs ml-1">(আপনি)</span>}
            </h2>
            <div className="mt-0.5 sm:mt-1">
              <span className={`text-[10px] sm:text-xs font-bold px-2 py-0.5 rounded-full inline-block ${isAvailable ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'}`}>
                {isAvailable ? 'বর্তমানে রক্ত দিতে পারবেন' : 'বর্তমানে রক্ত দিতে পারবেন না'}
              </span>
            </div>
          </div>

          {/* Donation Info Section (Green) */}
          <div className="mb-2 sm:mb-3 space-y-0.5">
            {lastDonationDate && (
              <p className="text-[10px] sm:text-[13px] font-bold text-emerald-600 flex items-start sm:items-center gap-1.5 transition-colors">
                <History size={11} className="shrink-0 mt-0.5 sm:mt-0 sm:w-[14px]" />
                <span className="break-words">সর্বশেষ রক্ত দিয়েছেন: {new Date(lastDonationDate).toLocaleDateString('bn-BD', { day: '2-digit', month: 'long', year: 'numeric' })}</span>
              </p>
            )}
            <p className="text-[10px] sm:text-[13px] font-bold text-emerald-600 flex items-start sm:items-center gap-1.5">
              <Droplet size={11} className="shrink-0 mt-0.5 sm:mt-0 sm:w-[14px]" />
              <span className="break-words truncate">মোট রক্ত দিয়েছেন: {donationCount || 0} বার</span>
            </p>
          </div>

          {/* Contact and Location Section */}
          <div className="space-y-1 sm:space-y-2">
            {/* Phone & Facebook Row */}
            <div className="flex flex-wrap items-center gap-x-2 sm:gap-x-3 gap-y-1 text-[10px] sm:text-[13px]">
              <div className="flex items-center gap-1 text-gray-700 font-bold shrink-0">
                <Phone size={11} className="text-gray-400 sm:w-[14px]" />
                {showDetails ? (
                  <a href={`tel:${donor.phone}`} className="hover:underline">{donor.phone}</a>
                ) : (
                  '017XXXXXXXX'
                )}
              </div>
              <div className="flex items-center gap-1 min-w-0">
                <Facebook size={11} className="text-blue-500 shrink-0 sm:w-[14px]" />
                <a 
                  href={donor.facebookURL || '#'} 
                  target={donor.facebookURL ? "_blank" : "_self"} 
                  rel="noopener noreferrer" 
                  className="text-blue-600 font-bold hover:underline truncate"
                >
                  ফেসবুক প্রোফাইল
                </a>
              </div>
            </div>

            {/* Email Row */}
            {donor.email && (
              <div className="flex items-center gap-1 text-[10px] sm:text-[13px] text-gray-500 font-medium overflow-hidden">
                <Mail size={11} className="text-gray-400 shrink-0 sm:w-[14px]" />
                <span className="truncate">
                  {showDetails ? (
                    <a href={`mailto:${donor.email}`} className="hover:underline">{donor.email}</a>
                  ) : (
                    '********@****.com'
                  )}
                </span>
              </div>
            )}

            {/* Address Row */}
            <div className="flex items-start gap-1 text-[10px] sm:text-[13px] text-gray-500 font-medium overflow-hidden">
              <MapPin size={11} className="text-gray-400 shrink-0 mt-0.5 sm:w-[14px]" />
              <span className="break-words line-clamp-1">
                {donor.area}, {donor.union}
                {(donor.upazila || donor.district) && (
                  <span className="opacity-70">, {donor.upazila}, {donor.district}</span>
                )}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const BloodRequestCard: React.FC<{ 
  req: BloodRequest; 
  requesterName?: string; 
  onViewRequester?: (uid: string) => void;
  onEdit?: (req: BloodRequest) => void;
  onDelete?: (id: string) => void;
  currentUserId?: string;
}> = ({ req, requesterName, onViewRequester, onEdit, onDelete, currentUserId }) => {
  const isCompleted = req.status === 'Completed';
  const isOwner = currentUserId === req.requesterUid;
  
  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      return date.toLocaleString('bn-BD', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className={`bg-white p-5 rounded-[32px] border border-gray-100 shadow-sm relative overflow-hidden transition-all ${isCompleted ? 'opacity-60 grayscale-[0.3]' : 'hover:shadow-md'}`}>
      {!isCompleted && (
        <div className="absolute top-0 right-0 w-24 h-24 bg-red-50/50 rounded-full -mr-12 -mt-12"></div>
      )}
      
      <div className="flex gap-4 mb-4 relative z-10">
        {/* Blood Group Icon */}
        <div className="shrink-0 relative flex flex-col items-center">
          <div className={`w-16 h-16 rounded-full flex items-center justify-center border-[3px] shadow-sm bg-white overflow-hidden ${isCompleted ? 'border-gray-300' : 'border-red-600'}`}>
            <div className={`w-full h-full flex items-center justify-center ${isCompleted ? 'bg-gray-50' : 'bg-red-50/30'}`}>
               <Droplet size={24} className={isCompleted ? 'text-gray-300' : 'text-red-500'} />
            </div>
          </div>
          <div className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-lg border shadow-sm z-10 flex items-center justify-center min-w-[32px] ${isCompleted ? 'bg-gray-100 border-gray-200' : 'bg-white border-red-100'}`}>
            <span className={`font-black text-[11px] leading-none ${isCompleted ? 'text-gray-400' : 'text-red-600'}`}>{req.bloodGroup}</span>
          </div>
        </div>

        {/* Header Info */}
        <div className="flex-1 min-w-0">
          <h4 className="text-lg font-black text-gray-900 leading-tight truncate">
            {req.patientName || 'অজ্ঞাত রোগী'}
          </h4>
          <p className="text-red-600 font-bold text-sm mt-0.5">{req.patientProblem}</p>
          {req.patientArea || req.patientUnion || req.patientUpazila || req.patientDistrict || req.patientDivision ? (
            <p className="text-[10px] text-gray-400 font-bold mt-1 truncate">
              ঠিকানা: {[req.patientArea, req.patientUnion, req.patientUpazila, req.patientDistrict].filter(Boolean).join(', ')}
            </p>
          ) : req.patientAddress && (
            <p className="text-[10px] text-gray-400 font-bold mt-1">ঠিকানা: {req.patientAddress}</p>
          )}
          <div className="flex items-center gap-1.5 text-gray-500 mt-1.5">
            <MapPin size={14} className="shrink-0" />
            <span className="text-[13px] font-medium truncate">{req.hospital}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4 relative z-10">
        <div className="bg-gray-50 p-3 rounded-2xl border border-gray-100">
          <p className="text-[10px] text-gray-400 font-bold uppercase tracking-tight mb-0.5">রক্তের পরিমাণ</p>
          <p className="text-sm font-black text-gray-800">{req.amount} ব্যাগ/ইউনিট</p>
        </div>
        <div className="bg-gray-50 p-3 rounded-2xl border border-gray-100">
          <p className="text-[10px] text-gray-400 font-bold uppercase tracking-tight mb-0.5">হিমোগ্লোবিন</p>
          <p className="text-sm font-black text-gray-800">{req.hemoglobin} HGB</p>
        </div>
      </div>

      <div className="space-y-2 mb-4 relative z-10">
        <div className="flex items-start gap-3">
          <div className="bg-red-50 p-1.5 rounded-lg shrink-0">
            <X size={14} className="text-red-500 rotate-45" />
          </div>
          <div>
            <p className="text-[10px] text-gray-400 font-bold leading-none mb-1">রক্তদানের সময়</p>
            <p className="text-sm font-black text-gray-800">{formatDate(req.donationTime)}</p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <div className="bg-emerald-50 p-1.5 rounded-lg shrink-0">
            <Phone size={14} className="text-emerald-600" />
          </div>
          <div>
            <p className="text-[10px] text-gray-400 font-bold leading-none mb-1">
              যোগাযোগ: {req.contactName ? `${req.contactName} (${req.contactRelation})` : req.contactRelation}
            </p>
            <p className="text-sm font-black text-gray-800">
              <a href={`tel:${req.contactPhone}`} className="hover:underline">{req.contactPhone}</a>
            </p>
          </div>
        </div>

        {req.referenceName && (
          <div className="flex items-start gap-3 pt-2 border-t border-gray-50">
            <div className="bg-blue-50 p-1.5 rounded-lg shrink-0">
              <Facebook size={14} className="text-blue-600" />
            </div>
            <div>
              <p className="text-[10px] text-gray-400 font-bold leading-none mb-1">রেফারেন্স: {req.referenceName}</p>
              {req.referencePhone && <p className="text-[12px] font-bold text-gray-700">{req.referencePhone}</p>}
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between pt-3 border-t border-gray-50 relative z-10">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-[10px] font-bold text-gray-400 shrink-0">
            {requesterName?.charAt(0) || '?'}
          </div>
          <p className="text-[11px] text-gray-400">
            রিকোয়েস্টকারী: {' '}
            <button 
              onClick={() => onViewRequester && onViewRequester(req.requesterUid)}
              className="text-gray-900 font-bold hover:text-red-600 transition-colors"
            >
              {requesterName || 'অজানা'}
            </button>
          </p>
        </div>
        
        {isCompleted && (
          <span className="text-[10px] font-black uppercase text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full">
            রক্ত ম্যানেজ হয়েছে
          </span>
        )}

        {isOwner && !isCompleted && (
          <div className="flex gap-2">
            <button 
              onClick={() => onEdit && onEdit(req)}
              className="p-2 text-blue-600 bg-blue-50 rounded-xl hover:bg-blue-100 transition-colors"
              title="এডিট করুন"
            >
              <Pencil size={14} />
            </button>
            <button 
              onClick={() => {
                if(window.confirm('আপনি কি নিশ্চিত যে এই রিকোয়েস্টটি ডিলিট করতে চান?')) {
                  onDelete && onDelete(req.id!);
                }
              }}
              className="p-2 text-red-600 bg-red-50 rounded-xl hover:bg-red-100 transition-colors"
              title="ডিলিট করুন"
            >
              <Trash2 size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const handleGoogleSignIn = async () => {
    try {
      const result = await signInWithPopup(auth, provider);
      return !!result.user;
    } catch (error: any) {
      console.error('Sign-in error:', error);
      if (error.code === 'auth/popup-blocked') {
        alert('আপনার ব্রাউজারে পপআপ ব্লক করা আছে। অনুগ্রহ করে পপআপ এলাউ করুন অথবা ক্রোম ব্রাউজার দিয়ে সরাসরি ওপেন করুন।');
      } else if (error.code === 'auth/unauthorized-domain') {
        alert('এই ডোমেইনটি (Domain) ফায়ারবেস অথেন্টিকেশন সেকশনে (Authorized Domains) যুক্ত করা নেই। অনুগ্রহ করে অ্যাডমিনকে জানান।');
      } else {
        alert('সাইন ইন করতে সমস্যা হচ্ছে। সরাসরি ব্রাউজার দিয়ে amarbloodbank.netlify.app ওপেন করে ট্রাই করুন।');
      }
      return false;
    }
  };

const LoginView: React.FC = () => {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-6 bg-[radial-gradient(#fee2e2_1px,transparent_1px)] [background-size:20px_20px]">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-[90vw] sm:max-w-sm bg-white p-6 sm:p-10 rounded-[32px] sm:rounded-[48px] shadow-2xl shadow-red-100 border border-red-50 flex flex-col items-center gap-8 relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-32 h-32 bg-red-50/50 rounded-full -mr-16 -mt-16"></div>
        <div className="absolute bottom-0 left-0 w-24 h-24 bg-red-50/30 rounded-full -ml-12 -mb-12"></div>

        <div className="relative">
          <div className="w-24 h-24 bg-red-600 rounded-[32px] flex items-center justify-center shadow-xl shadow-red-200 rotate-3">
             <Droplet size={48} className="text-white fill-white -rotate-3" />
          </div>
          <div className="absolute -bottom-2 -right-2 w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-md border border-red-50">
             <span className="text-xl">❤️</span>
          </div>
        </div>

        <div className="text-center space-y-2">
          <h1 className="text-2xl font-black text-gray-900 leading-tight">আমার ব্লাড ব্যাংক</h1>
          <p className="text-sm font-medium text-gray-500">জীবন বাঁচাতে এগিয়ে আসুন, স্বেচ্ছায় রক্তদান করুন</p>
        </div>

        <button 
          onClick={() => handleGoogleSignIn()}
          className="w-full bg-white border-2 border-gray-100 hover:border-red-100 p-4 rounded-2xl flex items-center justify-center gap-4 transition-all hover:shadow-lg active:scale-95 group"
        >
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-6 h-6" alt="Google" />
          <span className="font-bold text-gray-700">Google দিয়ে সাইন ইন করুন</span>
        </button>

        <div className="flex flex-col items-center gap-6 -mt-2">

          <div className="flex items-center gap-2 text-[10px] font-black text-gray-200 uppercase tracking-widest">
            <span className="w-8 h-[1px] bg-gray-100"></span>
            নিরাপদ লগইন
            <span className="w-8 h-[1px] bg-gray-100"></span>
          </div>
        </div>
      </motion.div>

      <div className="mt-8 flex flex-col items-center">
        <p className="text-[10px] font-bold text-gray-400">
          সহযোগিতায়: {' '}
          <a 
            href="https://www.facebook.com/abdullah.al.mashur.bd" 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-red-500 hover:text-red-600 transition-colors"
          >
            Abdullah Al Mashur (Ashik)
          </a>
        </p>
      </div>
    </div>
  )
}

export default function App() {
  const [user, setUser] = useState(auth.currentUser);
  const [view, setView] = useState<'home' | 'list' | 'requests' | 'profile' | 'admin'>('home');
  const [donors, setDonors] = useState<Donor[]>([]);
  const [bloodRequests, setBloodRequests] = useState<BloodRequest[]>([]);
  const [myProfile, setMyProfile] = useState<Donor | null>(null);
  const [filterBloodGroup, setFilterBloodGroup] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDonorUid, setSelectedDonorUid] = useState<string | null>(null);
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [editingRequest, setEditingRequest] = useState<BloodRequest | null>(null);
  const [showAddDonorForm, setShowAddDonorForm] = useState(false);
  const [showAddOtherDonorForm, setShowAddOtherDonorForm] = useState(false);
  const [showAddChoice, setShowAddChoice] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [visitorCount, setVisitorCount] = useState(0);
  const [showAdminPasswordPrompt, setShowAdminPasswordPrompt] = useState(false);
  const [adminEmailValue, setAdminEmailValue] = useState('');
  const [adminPasswordValue, setAdminPasswordValue] = useState('');
  const [isAdminAuth, setIsAdminAuth] = useState(false);
  const [currentAdmin, setCurrentAdmin] = useState<Admin | null>(null);

  const handleAdminLogin = async () => {
    if (!adminEmailValue || !adminPasswordValue) {
        alert('ইমেইল এবং পাসওয়ার্ড উভয়ই প্রদান করুন!');
        return;
    }

    // Check if Firebase Auth is already signed in and matches
    const isGoogleAuthCorrect = auth.currentUser?.email?.toLowerCase() === adminEmailValue.toLowerCase();

    // Super admin hardcoded check
    if (adminEmailValue.toLowerCase() === 'abdullahalmashurashik@gmail.com' && adminPasswordValue === '55555555') {
       if (!isGoogleAuthCorrect && !auth.currentUser) {
          const confirmLogin = confirm('সুপার অ্যাডমিন হিসেবে ফায়ারবেস অথেন্টিকেশন প্রয়োজন। গুগল দিয়ে সাইন ইন করতে চান?');
          if (confirmLogin) {
              const success = await handleGoogleSignIn();
              if (!success) return;
          } else {
             return;
          }
       } else if (auth.currentUser && auth.currentUser.email !== 'abdullahalmashurashik@gmail.com') {
          alert('আপনি বর্তমানে অন্য একটি ইমেইল দিয়ে লগইন করা আছেন। অনুগ্রহ করে লগ আউট করে সুপার অ্যাডমিন ইমেইল দিয়ে ট্রাই করুন।');
          return;
       }

       const superAdmin: Admin = { email: adminEmailValue, role: 'super_admin' };
       setCurrentAdmin(superAdmin);
       setIsAdminAuth(true);
       setShowAdminPasswordPrompt(false);
       setAdminEmailValue('');
       setAdminPasswordValue('');
       setView('admin');
       setIsMenuOpen(false);
       return;
    }

    // Check Firestore for other admins
    try {
      if (!auth.currentUser) {
         alert('অনুগ্রহ করে প্রথমে গুগল দিয়ে সাইন ইন করুন (Donors Login)।');
         return;
      }

      const q = query(collection(db, 'admins'), where('email', '==', adminEmailValue.toLowerCase().trim()), where('password', '==', adminPasswordValue));
      const querySnapshot = await getDocs(q);
      if (!querySnapshot.empty) {
        const adminData = querySnapshot.docs[0].data() as Admin;
        // Verify current google user email matches the admin record email
        if (auth.currentUser.email?.toLowerCase() !== adminData.email.toLowerCase()) {
           alert('আপনার গুগল ইমেইল এবং অ্যাডমিন ইমেইল মিলছে না।');
           return;
        }

        setCurrentAdmin({ ...adminData, id: querySnapshot.docs[0].id });
        setIsAdminAuth(true);
        setShowAdminPasswordPrompt(false);
        setAdminEmailValue('');
        setAdminPasswordValue('');
        setView('admin');
        setIsMenuOpen(false);
      } else {
        alert('ভুল ইমেইল অথবা পাসওয়ার্ড!');
      }
    } catch (error) {
      console.error("Admin login error", error);
      alert('লগইন করতে সমস্যা হচ্ছে। সেশন চেক করুন।');
    }
  };

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (currUser) => {
      setUser(currUser);
    });
    return unsubAuth;
  }, []);

  useEffect(() => {
    // Visitor tracking logic (runs for everyone)
    const trackVisitor = async () => {
        const statsRef = doc(db, 'siteStats', 'main');
        try {
            // Using setDoc with merge and increment for atomic creation/increment
            await setDoc(statsRef, {
                visitorCount: increment(1),
                updatedAt: serverTimestamp()
            }, { merge: true });
        } catch (err) {
            console.error("Error tracking visitor", err);
        }
    };
    trackVisitor();

    // Subscribe to stats (runs for everyone)
    const unsubStats = onSnapshot(doc(db, 'siteStats', 'main'), (docSnap) => {
        if (docSnap.exists()) {
            setVisitorCount(docSnap.data().visitorCount || 0);
        } else {
            // Handle case where document doesn't exist yet
            setVisitorCount(0);
        }
    }, (error) => handleFirestoreError(error, OperationType.GET, 'siteStats/main'));

    return () => unsubStats();
  }, []);

  useEffect(() => {
    if (!user) {
      setDonors([]);
      setBloodRequests([]);
      setMyProfile(null);
      return;
    }

    // Real-time listener for current user profile
    const unsubProfile = onSnapshot(doc(db, 'donors', user.uid), (docSnap) => {
      if (docSnap.exists()) {
        setMyProfile(docSnap.data() as Donor);
      } else {
        setMyProfile(null);
      }
    }, (error) => handleFirestoreError(error, OperationType.GET, 'donors/' + user.uid));

    const unsubDonors = onSnapshot(collection(db, 'donors'), (snapshot) => {
      setDonors(snapshot.docs.map(doc => {
        const data = doc.data();
        return { 
          ...data,
          id: doc.id, 
          uid: data.uid || doc.id
        } as Donor;
      }));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'donors'));

    // Real-time listener for blood requests
    const unsubRequests = onSnapshot(collection(db, 'requests'), (snapshot) => {
      setBloodRequests(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as BloodRequest)));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'requests'));

    return () => {
      unsubProfile();
      unsubDonors();
      unsubRequests();
    };
  }, [user]);

  const filteredDonors = donors.filter(d => {
    if (selectedDonorUid) return d.uid === selectedDonorUid;
    const matchesGroup = filterBloodGroup === 'All' || d.bloodGroup === filterBloodGroup;
    const matchesSearch = searchTerm === '' || 
      d.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
      d.area.toLowerCase().includes(searchTerm.toLowerCase()) || 
      d.union?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (d.upazila && d.upazila.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (d.district && d.district.toLowerCase().includes(searchTerm.toLowerCase()));
    return matchesGroup && matchesSearch;
  });
  const isProfileComplete = !!(
    myProfile && 
    myProfile.name?.trim() && 
    myProfile.phone?.trim() && 
    myProfile.facebookURL?.trim() && 
    myProfile.bloodGroup && 
    myProfile.division && 
    myProfile.district && 
    myProfile.upazila && 
    myProfile.union && 
    myProfile.area?.trim()
  );
  
  const scrollToProfile = () => {
    setView('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const viewDonor = (uid: string) => {
    setSelectedDonorUid(uid);
    setView('list');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteRequest = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'requests', id));
    } catch (error) {
      console.error("Error deleting request:", error);
    }
  };

  const handleEditRequest = (req: BloodRequest) => {
    setEditingRequest(req);
    setShowRequestForm(true);
    setView('requests');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const refreshData = async () => {
    if (!user) return;
    try {
        const dSnap = await getDocs(collection(db, 'donors'));
        setDonors(dSnap.docs.map(doc => {
           const data = doc.data();
           return { ...data, id: doc.id, uid: data.uid || doc.id } as Donor;
        }));
        const rSnap = await getDocs(collection(db, 'requests'));
        setBloodRequests(rSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as BloodRequest)));
    } catch (error) {
        console.error('Error refreshing data', error);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans overflow-x-hidden">
      {/* Admin Password Overlay */}
      <AnimatePresence>
        {showAdminPasswordPrompt && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
                <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setShowAdminPasswordPrompt(false)}
                    className="absolute inset-0 bg-black/50 backdrop-blur-sm"
                />
                <motion.div 
                    initial={{ scale: 0.9, opacity: 0, y: 20 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ scale: 0.9, opacity: 0, y: 20 }}
                    className="relative w-full max-w-[340px] bg-white rounded-[40px] shadow-2xl p-10 flex flex-col items-center gap-8"
                >
                    <button 
                        onClick={() => setShowAdminPasswordPrompt(false)}
                        className="absolute top-6 right-8 text-gray-300 hover:text-gray-400 transition-colors"
                    >
                        <X size={24} />
                    </button>

                    <h2 className="text-xl font-bold text-gray-800 mt-2">অ্যাডমিন লগইন</h2>

                    <div className="w-full flex flex-col gap-4">
                        <div className="w-full border-2 border-red-50 rounded-2xl p-1 shadow-sm">
                            <input 
                                type="email" 
                                value={adminEmailValue} 
                                onChange={(e) => setAdminEmailValue(e.target.value)} 
                                placeholder="ইমেইল এড্রেস" 
                                className="w-full px-4 py-3 rounded-[14px] outline-none bg-white text-gray-800 font-medium placeholder:text-gray-300 focus:ring-1 focus:ring-red-200"
                                autoFocus
                            />
                        </div>
                        <div className="w-full border-2 border-red-50 rounded-2xl p-1 shadow-sm">
                            <input 
                                type="password" 
                                value={adminPasswordValue} 
                                onChange={(e) => setAdminPasswordValue(e.target.value)} 
                                placeholder="পাসওয়ার্ড" 
                                className="w-full px-4 py-3 rounded-[14px] outline-none bg-white text-gray-800 font-medium placeholder:text-gray-300 focus:ring-1 focus:ring-red-200"
                                onKeyDown={(e) => e.key === 'Enter' && handleAdminLogin()}
                            />
                        </div>

                        <button 
                            onClick={handleAdminLogin}
                            className="w-full bg-red-600 hover:bg-red-700 text-white font-black py-4 rounded-[20px] shadow-lg shadow-red-100 active:scale-95 transition-all text-lg mt-2"
                        >
                            লগ ইন
                        </button>
                    </div>

                    <p className="text-[10px] text-gray-300 font-medium tracking-wide uppercase">অ্যাক্সেস সংরক্ষিত</p>
                </motion.div>
            </div>
        )}
      </AnimatePresence>

      {!user ? (
        <LoginView />
      ) : view === 'admin' ? (
        <div className="p-4 bg-gray-50 min-h-screen">
          <div className="flex items-center justify-between mb-6 bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
            <div className="flex items-center gap-3">
              <button onClick={() => setView('list')} className="p-2.5 bg-gray-50 border border-gray-100 rounded-xl text-gray-400 hover:text-red-500 transition-all">←</button>
              <h2 className="text-xl font-black text-gray-800">এডমিন প্যানেল</h2>
            </div>
            <button 
              onClick={() => {
                  setView('list');
                  setIsAdminAuth(false);
                  setCurrentAdmin(null);
              }} 
              className="bg-red-50 text-red-600 px-4 py-2 rounded-xl font-black text-xs border border-red-100 shadow-sm transition-all active:scale-95 hover:bg-red-600 hover:text-white"
            >
              লগ আউট
            </button>
          </div>
          <div className="max-w-md mx-auto">
            <AdminDashboard donors={donors} bloodRequests={bloodRequests} onUpdate={refreshData} currentAdmin={currentAdmin!} />
          </div>
        </div>
      ) : (
        <>
          <header className="bg-white shadow sticky top-0 z-50">

            <div className="max-w-md mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
              {/* Left: Menu */}
              <div className="flex items-center gap-1.5 cursor-pointer shrink-0" onClick={() => setView('home')}>
                <div className="bg-red-50 p-1.5 rounded-lg hover:bg-red-100 transition-colors">
                  <Droplet className="text-red-600" size={18} />
                </div>
                <h1 className="text-xs font-black text-red-600 whitespace-nowrap uppercase tracking-wider">আমার ব্লাড ব্যাংক</h1>
              </div>

              {/* Middle: Optional Search/Filter (Visible only in List view) */}
              {user && view === 'list' && (
                <div className="flex-1 flex gap-1.5 items-center min-w-0 max-w-[150px]">
                  <div className="relative flex-1 min-w-[50px]">
                    <input 
                        type="text" 
                        placeholder="খুঁজুন..." 
                        className="w-full pl-6 pr-1 py-1.5 bg-gray-50 border border-gray-100 rounded-xl text-[10px] focus:bg-white focus:ring-1 focus:ring-red-200 focus:outline-none transition-all placeholder:text-gray-300"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[9px] text-gray-400">🔍</span>
                  </div>
                  <select 
                    className="bg-gray-50 border border-gray-100 rounded-xl text-[10px] font-bold px-1 py-1.5 text-red-600 focus:outline-none shrink-0 appearance-none text-center min-w-[32px]"
                    value={filterBloodGroup} 
                    onChange={e => setFilterBloodGroup(e.target.value)}
                  >
                    <option value="All">সব</option>
                    {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(bg => <option key={bg} value={bg}>{bg}</option>)}
                  </select>
                </div>
              )}
              
              {user && view === 'requests' && (
                 <div className="flex-1 flex justify-center">
                    <span className="text-[10px] font-black text-red-600 bg-red-50 px-3 py-1.5 rounded-full uppercase tracking-widest">রক্তের রিকোয়েস্ট</span>
                 </div>
              )}

              {user && view === 'profile' && (
                 <div className="flex-1 flex justify-center">
                    <span className="text-[10px] font-black text-red-600 bg-red-50 px-3 py-1.5 rounded-full uppercase tracking-widest">প্রোফাইল</span>
                 </div>
              )}

              {user && view === 'home' && <div className="flex-1" />}
              {!user && <div className="flex-1" />}

              {/* Right: Profile Toggle */}
              <div className="flex items-center shrink-0">
                 {user ? (
                   <div className="cursor-pointer transform active:scale-90 transition-transform" onClick={() => setView(view === 'profile' ? 'home' : 'profile')}>
                     <img src={myProfile?.photoURL || user?.photoURL || ''} className="w-9 h-9 rounded-full border-2 border-red-100 object-cover shadow-sm bg-white" />
                   </div>
                 ) : (
                   <button onClick={handleGoogleSignIn} className="text-[10px] bg-red-600 text-white px-3 py-2 rounded-xl font-bold shadow-sm shrink-0 transform active:scale-95 transition-transform">লগইন</button>
                 )}
              </div>
            </div>
          </header>

          <main className="w-full max-w-md mx-auto px-4 sm:px-6 pb-24 box-border">
            {view === 'home' && (
              <HomeView 
                donorCount={donors.length}
                requestCount={bloodRequests.length}
                visitorCount={visitorCount}
                onViewList={() => setView('list')}
                onViewRequests={() => setView('requests')}
                onAddDonor={() => {
                   setView('profile');
                   setShowAddDonorForm(true);
                }}
                onAddRequest={() => {
                  setEditingRequest(null);
                  setShowRequestForm(true);
                  setView('requests');
                }}
              />
            )}
            {view === 'profile' && user ? <ProfileView user={user} profile={myProfile} onUpdate={setMyProfile} onViewChange={setView} donors={donors} bloodRequests={bloodRequests} refreshData={refreshData} onOpenAdmin={() => setView('admin')} onEditRequest={handleEditRequest} onDeleteRequest={handleDeleteRequest} /> : 
            !isProfileComplete ? (
              <div className="flex flex-col items-center justify-center pt-20 text-center space-y-6">
                <div className="w-24 h-24 bg-red-50 rounded-full flex items-center justify-center shadow-inner">
                    <Droplet size={48} className="text-red-500 animate-pulse" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-xl font-black text-gray-900">প্রোফাইল অসম্পূর্ণ!</h3>
                  <p className="text-sm text-gray-500 px-6">রক্তদাতা তালিকা দেখতে এবং রিকোয়েস্ট পাঠাতে আগে আপনার প্রোফাইল সম্পূর্ণ করুন</p>
                </div>
                <button 
                  onClick={scrollToProfile}
                  className="bg-red-600 text-white px-8 py-3.5 rounded-2xl text-base font-black shadow-xl shadow-red-100 flex items-center gap-2 transform active:scale-95 transition-all"
                >
                  <Pencil size={20} /> প্রোফাইল ফিলাপ করুন
                </button>
              </div>
            ) :
            view === 'requests' ? (
                <div className="flex flex-col gap-6">
                    {/* Primary Action Button */}
                    {!showRequestForm ? (
                        <button 
                            onClick={() => setShowRequestForm(true)}
                            className="w-full bg-red-600 text-white font-black py-3 rounded-2xl shadow-xl shadow-red-100 flex items-center justify-center gap-2 transform active:scale-[0.98] transition-all border-b-4 border-red-800"
                        >
                            <span className="text-xl">+</span> নতুন রক্তের রিকোয়েস্ট
                        </button>
                    ) : (
                        <div className="bg-white p-5 rounded-2xl border-2 border-red-100 shadow-xl animate-in fade-in slide-in-from-top-4 duration-300">
                             <div className="mb-4">
                                <h3 className="font-bold text-red-600">নতুন রক্ত রিকোয়েস্ট ফরম</h3>
                             </div>
                             {isProfileComplete ? (
                                <div className="flex flex-col gap-3">
                                    <RequestForm 
                                        key={editingRequest?.id || 'new'}
                                        editData={editingRequest || undefined}
                                        onCreated={() => {
                                            refreshData();
                                            setShowRequestForm(false);
                                            setEditingRequest(null);
                                        }} 
                                    />
                                    <button 
                                        onClick={() => {
                                            setShowRequestForm(false);
                                            setEditingRequest(null);
                                        }} 
                                        className="w-full py-2 text-sm font-bold text-gray-400 hover:text-gray-600 transition-colors"
                                    >
                                        বাতিল করুন
                                    </button>
                                </div>
                             ) : (
                                <div className="flex flex-col gap-4">
                                    <div className="p-4 bg-amber-50 text-amber-800 rounded-xl text-sm border border-amber-100 italic text-center">
                                        রক্তের রিকোয়েস্ট দিতে আপনার প্রোফাইল সম্পূর্ণ করুন। <button onClick={() => setView('profile')} className="font-bold underline">এখানে ক্লিক করুন</button>
                                    </div>
                                    <button 
                                        onClick={() => setShowRequestForm(false)} 
                                        className="w-full py-2 text-sm font-bold text-gray-400 hover:text-gray-600 transition-colors"
                                    >
                                        বাতিল করুন
                                    </button>
                                </div>
                             )}
                        </div>
                    )}

                    <div className="flex justify-between items-center">
                        <h2 className="text-xl font-bold text-gray-800">রক্তের রিকোয়েস্ট</h2>
                    </div>
                    
                    {/* Active Requests prominently at top */}
                    {bloodRequests.filter(r => r.status !== 'Completed').length > 0 ? (
                        <div className="flex flex-col gap-3">
                            <h3 className="text-sm font-bold text-red-600 flex items-center gap-2 px-1">
                                <span className="w-2 h-2 bg-red-600 rounded-full animate-pulse"></span>
                                সক্রিয় রিকোয়েস্ট ({bloodRequests.filter(r => r.status !== 'Completed').length})
                            </h3>
                            {bloodRequests.filter(r => r.status !== 'Completed').map(req => (
                                <BloodRequestCard 
                                    key={req.id} 
                                    req={req} 
                                    requesterName={donors.find(d => d.uid === req.requesterUid)?.name} 
                                    onViewRequester={viewDonor}
                                    onEdit={handleEditRequest}
                                    onDelete={handleDeleteRequest}
                                    currentUserId={user?.uid}
                                />
                            ))}
                        </div>
                    ) : !showRequestForm && (
                        <div className="p-8 bg-gray-50 rounded-2xl border border-dashed border-gray-200 text-center italic text-gray-400 text-sm">
                            এই মুহূর্তে কোনো সক্রিয় রিকোয়েস্ট নেই
                        </div>
                    )}

                    <div className="h-px bg-gray-100 my-2"></div>
                    
                    {/* All Requests (History) */}
                    <div className="space-y-3">
                        <h3 className="text-sm font-bold text-gray-500 px-1 mt-4">রিকোয়েস্ট হিস্ট্রি</h3>
                        {bloodRequests.filter(r => r.status === 'Completed').length > 0 ? bloodRequests.filter(r => r.status === 'Completed').map(req => (
                            <BloodRequestCard 
                                key={req.id} 
                                req={req} 
                                requesterName={donors.find(d => d.uid === req.requesterUid)?.name} 
                                onViewRequester={viewDonor}
                                onEdit={handleEditRequest}
                                onDelete={handleDeleteRequest}
                                currentUserId={user?.uid}
                            />
                        )) : <div className="text-center text-gray-300 py-6 text-xs italic">কোনো সম্পন্ন রিকোয়েস্ট নেই</div>}
                    </div>
                </div>
            ) :
            <div className="flex flex-col gap-6">
                {/* Add Donor Button & Form */}
                {user && (
                    !showAddDonorForm ? (
                        <button 
                            onClick={() => setShowAddDonorForm(true)}
                            className="w-full bg-emerald-600 text-white font-black py-3 rounded-2xl shadow-xl shadow-emerald-100 flex items-center justify-center gap-2 transform active:scale-[0.98] transition-all border-b-4 border-emerald-800"
                        >
                            <span className="text-xl">+</span> নতুন রক্তদাতা যুক্ত করুন
                        </button>
                    ) : (
                        <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                            <DonorForm 
                                onCreated={() => {
                                    setShowAddDonorForm(false);
                                    refreshData();
                                }} 
                                onCancel={() => setShowAddDonorForm(false)} 
                            />
                        </div>
                    )
                )}

                {/* Donors List Section */}
                <section>
                    <div className="flex flex-col gap-8">
                        {selectedDonorUid ? (
                            <div className="flex items-center justify-between px-1 border-b border-gray-100 pb-2">
                                <h2 className="text-lg font-bold text-gray-900">পছন্দকৃত রক্তদাতার প্রোফাইল</h2>
                                <button 
                                    onClick={() => setSelectedDonorUid(null)}
                                    className="text-xs font-bold text-red-600 bg-red-50 px-3 py-1.5 rounded-full"
                                >
                                    সকলের তালিকা দেখুন
                                </button>
                            </div>
                        ) : (
                            <h2 className="text-lg font-bold text-gray-900 px-1 border-b border-gray-100 pb-2">রক্তদাতার তালিকা</h2>
                        )}
                        
                        {/* available grouping */}
                        {(() => {
                            const available = filteredDonors.filter(d => {
                                const lastDate = d.donationHistory?.length > 0 ? d.donationHistory[d.donationHistory.length - 1] : d.lastDonationDate;
                                if (!lastDate) return true;
                                const diff = new Date().getTime() - new Date(lastDate).getTime();
                                return (diff / (1000 * 3600 * 24)) >= 90;
                            });

                            if (available.length === 0) return null;

                            return (
                                <div className="space-y-4">
                                    <h3 className="text-sm font-black text-emerald-600 flex items-center gap-2 px-1">
                                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                                        রক্ত দিতে পারবে ({available.length})
                                    </h3>
                                    <div className="grid gap-4">
                                        {available.map(donor => <DonorCard key={donor.uid} donor={donor} showDetails={!!isProfileComplete} isMe={donor.uid === user?.uid} />)}
                                    </div>
                                </div>
                            );
                        })()}

                        {/* unavailable grouping */}
                        {(() => {
                            const unavailable = filteredDonors.filter(d => {
                                const lastDate = d.donationHistory?.length > 0 ? d.donationHistory[d.donationHistory.length - 1] : d.lastDonationDate;
                                if (!lastDate) return false;
                                const diff = new Date().getTime() - new Date(lastDate).getTime();
                                return (diff / (1000 * 3600 * 24)) < 90;
                            });

                            if (unavailable.length === 0) return null;

                            return (
                                <div className="space-y-4">
                                    <h3 className="text-sm font-black text-amber-600 flex items-center gap-2 px-1">
                                        <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                                        রক্ত দিতে পারবে না ({unavailable.length})
                                    </h3>
                                    <div className="grid gap-4 opacity-70">
                                        {unavailable.map(donor => <DonorCard key={donor.uid} donor={donor} showDetails={!!isProfileComplete} isMe={donor.uid === user?.uid} />)}
                                    </div>
                                </div>
                            );
                        })()}

                        {filteredDonors.length === 0 && (
                            <div className="text-center py-12 text-gray-400 bg-white rounded-2xl border border-gray-100 italic">
                                কোনো দাতা পাওয়া যায়নি
                            </div>
                        )}
                    </div>
                </section>
            </div>
            }
          </main>

          {/* User Specific Modals */}
          <AnimatePresence>
            {showAddOtherDonorForm && (
              <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setShowAddOtherDonorForm(false)}
                  className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                />
                <motion.div 
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.9, opacity: 0 }}
                  className="relative w-full max-w-lg z-10"
                >
                  <DonorForm 
                    onCreated={() => { setShowAddOtherDonorForm(false); refreshData(); }} 
                    onCancel={() => setShowAddOtherDonorForm(false)} 
                  />
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          {/* Bottom Navigation */}
          <BottomNav 
            activeView={view as any} 
            onViewChange={setView} 
            onAddClick={() => setShowAddChoice(true)} 
            onMenuClick={() => setIsMenuOpen(true)}
          />

          {/* Side Menu */}
          <SideMenu 
            isOpen={isMenuOpen}
            onClose={() => setIsMenuOpen(false)}
            onLogout={() => signOut(auth)}
            onAdminPanel={() => {
                if (isAdminAuth) {
                    setView('admin');
                } else {
                    setShowAdminPasswordPrompt(true);
                }
            }}
            onProfile={() => setView('profile')}
            userEmail={user?.email}
            userName={myProfile?.name || user?.displayName}
            userPhoto={myProfile?.photoURL || user?.photoURL}
          />

          {/* Add Choice Modal */}
          <AnimatePresence>
            {showAddChoice && (
              <div className="fixed inset-0 z-[100] flex items-end justify-center p-6">
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setShowAddChoice(false)}
                  className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
                />
                <motion.div 
                  initial={{ y: '100%' }}
                  animate={{ y: 0 }}
                  exit={{ y: '100%' }}
                  transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                  className="relative w-full max-w-md bg-white rounded-t-[40px] shadow-2xl p-8 flex flex-col gap-4 overflow-hidden"
                >
                  <div className="w-12 h-1.5 bg-gray-100 rounded-full mx-auto mb-2" />
                  <h3 className="text-lg font-black text-gray-900 text-center mb-2">আপনি কি করতে চান?</h3>
                  
                  <button 
                    onClick={() => {
                        setShowAddChoice(false);
                        setView('profile');
                        setShowAddDonorForm(true);
                    }}
                    className="w-full bg-red-50 hover:bg-red-100 p-5 rounded-3xl flex items-center gap-4 transition-all"
                  >
                    <div className="bg-white p-3 rounded-2xl shadow-sm text-red-600">
                      <User size={24} />
                    </div>
                    <div className="text-left">
                      <p className="font-black text-red-600">রক্তদাতা হিসেবে নিবন্ধন</p>
                      <p className="text-xs text-red-400 font-bold">নিজেও রক্তদাতা হোন ও জীবন বাঁচান</p>
                    </div>
                  </button>

                  <button 
                    onClick={() => {
                        setShowAddChoice(false);
                        setShowAddOtherDonorForm(true);
                    }}
                    className="w-full bg-blue-50 hover:bg-blue-100 p-5 rounded-3xl flex items-center gap-4 transition-all"
                  >
                    <div className="bg-white p-3 rounded-2xl shadow-sm text-blue-600">
                      <PlusCircle size={24} />
                    </div>
                    <div className="text-left">
                      <p className="font-black text-blue-600">অন্য রক্তদাতা যুক্ত করুন</p>
                      <p className="text-xs text-blue-400 font-bold">অন্যান্যদের তথ্য ইনপুট দেওয়ার জন্য</p>
                    </div>
                  </button>

                  <button 
                    onClick={() => {
                        setShowAddChoice(false);
                        setEditingRequest(null);
                        setShowRequestForm(true);
                        setView('requests');
                    }}
                    className="w-full bg-emerald-50 hover:bg-emerald-100 p-5 rounded-3xl flex items-center gap-4 transition-all"
                  >
                    <div className="bg-white p-3 rounded-2xl shadow-sm text-emerald-600">
                      <Droplet size={24} />
                    </div>
                    <div className="text-left">
                      <p className="font-black text-emerald-600">রক্তের রিকোয়েস্ট তৈরি করুন</p>
                      <p className="text-xs text-emerald-400 font-bold">জরুরি রক্তের প্রয়োজনে পোস্ট করুন</p>
                    </div>
                  </button>

                  <button 
                    onClick={() => setShowAddChoice(false)}
                    className="w-full py-4 text-gray-400 font-bold text-sm"
                  >
                    বন্ধ করুন
                  </button>
                </motion.div>
              </div>
            )}
          </AnimatePresence>
        </>
      )}

    </div>
  );
}

function ProfileView({ 
  user, 
  profile, 
  onUpdate, 
  onViewChange, 
  donors, 
  bloodRequests, 
  refreshData, 
  onOpenAdmin,
  onEditRequest,
  onDeleteRequest
}: { 
  user: any; 
  profile: Donor | null; 
  onUpdate: (p: Donor) => void; 
  onViewChange: (v: 'list' | 'requests' | 'profile') => void; 
  donors: Donor[]; 
  bloodRequests: BloodRequest[]; 
  refreshData: () => Promise<void>; 
  onOpenAdmin: () => void;
  onEditRequest: (req: BloodRequest) => void;
  onDeleteRequest: (id: string) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<Donor>(profile || {
    name: user?.displayName || '',
    phone: '',
    email: user?.email || '',
    bloodGroup: 'O+',
    division: '',
    district: '',
    upazila: '',
    union: '',
    lastDonationDate: '',
    donationHistory: [],
    area: '',
    facebookURL: '',
    uid: user.uid,
    photoURL: user?.photoURL || null
  });

  const [historyInput, setHistoryInput] = useState('');

  useEffect(() => {
    if (profile && !isEditing) {
      setFormData(profile);
    }
  }, [profile, isEditing]);

  const handleSave = async () => {
    if (loading) return;
    
    // Validation
    if (!formData.name?.trim()) { alert('নাম আবশ্যিক'); return; }
    if (!formData.phone?.trim()) { alert('ফোন নম্বর আবশ্যিক'); return; }
    if (!formData.facebookURL?.trim()) { alert('ফেসবুক প্রোফাইল লিংক আবশ্যিক'); return; }
    if (!formData.division) { alert('বিভাগ নির্বাচন করুন'); return; }
    if (!formData.district) { alert('জেলা নির্বাচন করুন'); return; }
    if (!formData.upazila) { alert('উপজেলা নির্বাচন করুন'); return; }
    if (!formData.union) { alert('ইউনিয়ন/এলাকা নির্বাচন করুন'); return; }
    if (!formData.area?.trim()) { alert('এলাকা/গ্রাম আবশ্যিক'); return; }
    if (!formData.bloodGroup) { alert('রক্তের গ্রুপ নির্বাচন করুন'); return; }

    setLoading(true);
    try {
        let locationType: 'city_corporation' | 'union' | undefined;
        if (formData.upazila === "ময়মনসিংহ সদর" && formData.union === "ময়মনসিংহ সিটি কর্পোরেশন") {
            locationType = 'city_corporation';
        } else if (formData.upazila === "ময়মনসিংহ সদর") {
            locationType = 'union';
        }

        const updatedData: Donor = { ...formData, locationType: locationType || null, isProfileComplete: true };
        await setDoc(doc(db, 'donors', user.uid), updatedData, { merge: true });
        onUpdate(updatedData);
        setIsEditing(false);
        await refreshData();
    } catch(error) {
        handleFirestoreError(error, OperationType.WRITE, 'donors/' + user.uid);
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto p-4">
      <div className="flex items-center gap-2 mb-6">
        <button onClick={() => onViewChange('list')} className="p-2 bg-gray-100 rounded-full">←</button>
        <h2 className="text-xl font-bold">ইউজার প্রোফাইল</h2>
      </div>
      <div className="flex flex-col items-center mb-6 relative">
        <div className="relative">
          <img src={formData.photoURL || 'https://via.placeholder.com/150'} className="w-24 h-24 rounded-full border-4 border-emerald-100 object-cover shadow-sm" />
          {isEditing && (
            <label className="absolute bottom-0 right-0 bg-emerald-600 text-white p-2 rounded-full cursor-pointer shadow-lg hover:bg-emerald-700 transition-colors border-2 border-white">
              <Pencil size={14} />
              <input 
                type="file" 
                accept="image/*" 
                className="hidden" 
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onloadend = () => {
                      setFormData({...formData, photoURL: reader.result as string});
                    };
                    reader.readAsDataURL(file);
                  }
                }} 
              />
            </label>
          )}
        </div>
        <h3 className="text-xl font-bold mt-4">{formData.name}</h3>
      </div>

      <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
        <div className="flex justify-between items-center mb-4 border-b border-gray-50 pb-3">
            <h4 className="font-bold text-lg">রক্তদাতার তথ্য</h4>
        </div>
        
        {isEditing ? (
            <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold">পুরো নাম <span className="text-red-500">*</span></label>
                    <input value={formData.name || ''} onChange={e => setFormData({...formData, name: e.target.value})} className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-red-500 outline-none" placeholder="পুরো নাম" />
                </div>
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold">ফোন নম্বর <span className="text-red-500">*</span></label>
                    <input value={formData.phone || ''} onChange={e => setFormData({...formData, phone: e.target.value})} className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-red-500 outline-none" placeholder="ফোন নম্বর" />
                </div>
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold">ইমেইল অ্যাড্রেস</label>
                    <input value={formData.email || ''} onChange={e => setFormData({...formData, email: e.target.value})} className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-red-500 outline-none" placeholder="ইমেইল অ্যাড্রেস" />
                </div>
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold">ফেসবুক প্রোফাইল লিংক <span className="text-red-500">*</span></label>
                    <input value={formData.facebookURL || ''} onChange={e => setFormData({...formData, facebookURL: e.target.value})} className="p-2.5 border border-gray-200 rounded-xl text-sm focus:ring-1 focus:ring-red-500 outline-none" placeholder="ফেসবুক প্রোফাইল লিংক" />
                </div>
                
                <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100">
                    <label className="text-xs font-black text-gray-400 uppercase tracking-tighter mb-2 block">রক্তদানের ইতিহাস</label>
                    <div className="flex gap-2 mb-3">
                        <input 
                            type="date" 
                            value={historyInput} 
                            onChange={e => setHistoryInput(e.target.value)}
                            className="flex-1 p-2 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500"
                        />
                        <button 
                            type="button"
                            onClick={() => {
                                if(historyInput && !(formData.donationHistory || []).includes(historyInput)) {
                                    setFormData({...formData, donationHistory: [...(formData.donationHistory || []), historyInput].sort()});
                                    setHistoryInput('');
                                }
                            }}
                            className="bg-gray-900 text-white px-4 py-2 rounded-xl text-xs font-bold"
                        >
                            যোগ করুন
                        </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {(formData.donationHistory || []).map((date, idx) => (
                            <div key={idx} className="bg-white border border-gray-200 px-3 py-1.5 rounded-full flex items-center gap-2 shadow-sm">
                                <span className="text-[11px] font-bold text-gray-700">{idx + 1}তম: {new Date(date).toLocaleDateString('bn-BD')}</span>
                                <button 
                                    type="button"
                                    onClick={() => setFormData({...formData, donationHistory: (formData.donationHistory || []).filter((_, i) => i !== idx)})}
                                    className="text-red-500 hover:bg-red-50 rounded-full p-0.5"
                                >
                                    <X size={12} />
                                </button>
                            </div>
                        ))}
                        {(!formData.donationHistory || formData.donationHistory.length === 0) && (
                            <p className="text-[10px] text-gray-400 italic">এখনো কোনো তারিখ যোগ করা হয়নি</p>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="flex flex-col gap-1">
                        <label className="text-[10px] text-gray-400 ml-1 font-bold">বিভাগ <span className="text-red-500">*</span></label>
                        <CustomSelect 
                            label="বিভাগ"
                            value={formData.division || ''}
                            options={Object.keys(LOCATIONS)}
                            onChange={val => setFormData({...formData, division: val, district: ''})}
                            placeholder="বিভাগ"
                        />
                    </div>
                    <div className="flex flex-col gap-1">
                        <label className="text-[10px] text-gray-400 ml-1 font-bold">জেলা <span className="text-red-500">*</span></label>
                        <CustomSelect 
                            label="জেলা"
                            value={formData.district || ''}
                            options={formData.division ? LOCATIONS[formData.division as keyof typeof LOCATIONS] : []}
                            onChange={val => setFormData({...formData, district: val})}
                            placeholder="জেলা"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="flex flex-col gap-1">
                        <label className="text-[10px] text-gray-400 ml-1 font-bold">উপজেলা <span className="text-red-500">*</span></label>
                        <CustomSelect 
                            label="উপজেলা"
                            value={formData.upazila || ''}
                            options={formData.district ? (UPAZILAS[formData.district] || []) : []}
                            onChange={val => setFormData({...formData, upazila: val, union: '', area: ''})}
                            placeholder="উপজেলা"
                        />
                    </div>
                    <div className="flex flex-col gap-1">
                        <label className="text-[10px] text-gray-400 ml-1 font-bold">ইউনিয়ন/এলাকা <span className="text-red-500">*</span></label>
                        {formData.upazila && UNIONS[formData.upazila] ? (
                            <CustomSelect 
                                label="ইউনিয়ন/এলাকা"
                                value={formData.union || ''}
                                options={UNIONS[formData.upazila]}
                                onChange={val => setFormData({...formData, union: val, area: ''})}
                                placeholder="ইউনিয়ন নির্বাচন করুন"
                            />
                        ) : (
                            <input 
                                value={formData.union || ''} 
                                onChange={e => setFormData({...formData, union: e.target.value})} 
                                className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500" 
                                placeholder="ইউনিয়ন" 
                            />
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-1 gap-2">
                    <div className="flex flex-col gap-1">
                        <label className="text-[10px] text-gray-400 ml-1 font-bold">এলাকা/গ্রাম <span className="text-red-500">*</span></label>
                        {formData.upazila === "মুক্তাগাছা" && formData.union && MUKTAGACHA_DATA[formData.union as keyof typeof MUKTAGACHA_DATA] ? (
                            <CustomSelect 
                                label="এলাকা"
                                value={formData.area || ''}
                                options={MUKTAGACHA_DATA[formData.union as keyof typeof MUKTAGACHA_DATA]}
                                onChange={val => setFormData({...formData, area: val})}
                                placeholder="এলাকা"
                            />
                        ) : (
                            <input 
                                value={formData.area || ''} 
                                onChange={e => setFormData({...formData, area: e.target.value})} 
                                className="p-2.5 border rounded-xl text-sm outline-none focus:ring-1 focus:ring-red-500" 
                                placeholder="এলাকা/গ্রাম" 
                            />
                        )}
                    </div>
                </div>
                <div className="flex flex-col gap-1">
                    <label className="text-[10px] text-gray-400 ml-1 font-bold">রক্তের গ্রুপ</label>
                    <CustomSelect 
                        label="রক্তের গ্রুপ নির্বাচন করুন"
                        value={formData.bloodGroup || 'O+'}
                        options={['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']}
                        onChange={val => setFormData({...formData, bloodGroup: val})}
                        placeholder="রক্তের গ্রুপ"
                    />
                </div>
                <div className="flex gap-2 mt-4 text-sm font-bold">
                    <button 
                        onClick={handleSave} 
                        disabled={loading}
                        className={`flex-1 ${loading ? 'bg-emerald-400' : 'bg-emerald-600'} text-white py-3 rounded-xl`}
                    >
                        {loading ? 'সেভ হচ্ছে...' : 'সেভ করুন'}
                    </button>
                    <button onClick={() => setIsEditing(false)} disabled={loading} className="bg-gray-100 text-gray-600 px-4 rounded-xl">বাতিল</button>
                </div>
            </div>
        ) : (
            <div className="flex flex-col gap-4 text-sm">
                <div>
                   <p className="text-gray-500 text-xs mb-1">পুরো নাম</p>
                   <p className="font-bold text-gray-900 text-base">{formData.name}</p>
                </div>
                <div>
                   <p className="text-gray-500 text-xs mb-1">ফোন নম্বর</p>
                   <p className="font-bold text-gray-900 text-base">
                     <a href={`tel:${formData.phone}`} className="hover:underline">{formData.phone}</a>
                   </p>
                </div>
                {formData.email && (
                  <div>
                    <p className="text-gray-500 text-xs mb-1">ইমেইল অ্যাড্রেস</p>
                    <p className="font-bold text-gray-900 text-base">
                      <a href={`mailto:${formData.email}`} className="hover:underline">{formData.email}</a>
                    </p>
                  </div>
                )}
                {formData.facebookURL && (
                  <div>
                    <p className="text-gray-500 text-xs mb-1">ফেসবুক প্রোফাইল</p>
                    <p className="font-bold text-blue-600 text-base break-all">{formData.facebookURL}</p>
                  </div>
                )}
                <div>
                   <p className="text-gray-500 text-xs mb-1">ঠিকানা</p>
                   <p className="font-bold text-gray-900 text-base">
                     {formData.area}, {formData.union}
                     {(formData.upazila || formData.district || formData.division) && (
                       <span className="text-gray-500 font-medium">
                         {formData.upazila && `, ${formData.upazila}`}
                         {formData.district && `, ${formData.district}`}
                       </span>
                     )}
                   </p>
                </div>
                <div>
                   <p className="text-gray-500 text-xs mb-1">রক্তের গ্রুপ</p>
                   <p className="font-bold text-gray-900 text-base">{formData.bloodGroup}</p>
                </div>
                <div>
                   <p className="text-gray-500 text-xs mb-1">রক্তদানের ইতিহাস ({formData.donationHistory?.length || 0} বার)</p>
                   <div className="flex flex-wrap gap-2 mt-1">
                       {formData.donationHistory?.length > 0 ? formData.donationHistory.sort().map((date, i) => (
                           <span key={i} className="bg-gray-100 px-2 py-1 rounded text-xs font-bold text-gray-600 shadow-sm">
                               {new Date(date).toLocaleDateString('bn-BD')}
                           </span>
                       )) : <span className="text-gray-400 italic">কোনো ইতিহাস নেই</span>}
                   </div>
                </div>

                <div className="mt-6 pt-6 border-t border-gray-100">
                    <h5 className="font-bold text-gray-800 mb-4 flex items-center gap-2">
                        <Droplet size={16} className="text-red-500" /> আমার রিকোয়েস্টসমূহ
                    </h5>
                    <div className="flex flex-col gap-3">
                        {bloodRequests.filter(r => r.requesterUid === user.uid).length > 0 ? (
                            bloodRequests.filter(r => r.requesterUid === user.uid).map(req => (
                                <BloodRequestCard 
                                    key={req.id} 
                                    req={req} 
                                    requesterName={profile?.name} 
                                    onEdit={onEditRequest}
                                    onDelete={onDeleteRequest}
                                    currentUserId={user.uid}
                                />
                            ))
                        ) : (
                            <p className="text-xs text-gray-400 italic text-center py-4 bg-gray-50 rounded-xl">আপনি এখনো কোনো রিকোয়েস্ট করেননি</p>
                        )}
                    </div>
                </div>
                {!isEditing && (
                  <button 
                    onClick={() => setIsEditing(true)} 
                    className="mt-6 w-full py-3.5 bg-emerald-50 text-emerald-700 rounded-2xl font-black text-sm flex items-center justify-center gap-2 border border-emerald-100 transform active:scale-[0.98] transition-all shadow-sm shadow-emerald-100/50"
                  >
                    <Pencil size={16} /> প্রোফাইল এডিট করুন
                  </button>
                )}
            </div>
        )}
      </div>

      <footer className="mt-8 text-center pb-8">
         <p className="text-xs font-bold text-gray-400">
           সহযোগিতায়: {' '}
           <a 
             href="https://www.facebook.com/abdullah.al.mashur.bd" 
             target="_blank" 
             rel="noopener noreferrer"
             className="text-red-500 hover:text-red-600 transition-colors"
           >
             Abdullah Al Mashur (Ashik)
           </a>
         </p>
      </footer>
    </div>
  );
}

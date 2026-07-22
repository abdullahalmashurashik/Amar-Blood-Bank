import React, { useState, useEffect } from 'react';
import { db, auth } from '@/src/lib/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { sendEmailVerification } from 'firebase/auth';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Droplet, User, Phone, MapPin, Check, ArrowRight, ArrowLeft, 
  Sparkles, Shield, Compass, Camera, CheckCircle2, UserCheck, Mail
} from 'lucide-react';
import { LOCATIONS, UPAZILAS, UNIONS, MUKTAGACHA_DATA } from '@/src/constants';
import confetti from 'canvas-confetti';
import { Donor } from '@/src/types';
import LocationPickerMap from './LocationPickerMap';

interface SequentialProfileSetupProps {
  user: any;
  profile: Donor | null;
  donors: Donor[];
  onComplete: (updatedProfile: Donor) => void;
  isOpen: boolean;
  onClose: () => void;
}

// Fun predefined avatars for users to choose from
const PRESETS_AVATARS = [
  { id: 'avatar1', label: 'রক্তের ফোঁটা হিরো', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=bloodhero&backgroundColor=fee2e2' },
  { id: 'avatar2', label: 'জীবন রক্ষাকারী', url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=lifesaver&backgroundColor=fecaca' },
  { id: 'avatar3', label: 'উদ্যমী রক্তদাতা', url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=active&backgroundColor=fcd34d' },
  { id: 'avatar4', label: 'সেবা পরায়ণ', url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=helper&backgroundColor=bfdbfe' },
  { id: 'avatar5', label: 'মানবতাবাদী', url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=humanity&backgroundColor=bbf7d0' },
  { id: 'avatar6', label: 'স্মার্ট ডোনার', url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=smart&backgroundColor=f5d0fe' }
];

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export default function SequentialProfileSetup({ 
  user, 
  profile, 
  donors, 
  onComplete,
  isOpen,
  onClose
}: SequentialProfileSetupProps) {
  // Determine starting step based on what is missing
  const getStartingStep = () => {
    if (!profile) return 0; // Start at step 0 (Blood Group)
    if (!profile.bloodGroup) return 0;
    if (!profile.name?.trim()) return 1;
    if (!profile.phone?.trim()) return 2;
    if (!profile.photoURL?.trim()) return 3;
    if (!profile.division || !profile.district || !profile.upazila || !profile.union) return 4;
    if (!profile.area?.trim()) return 5;
    if (!profile.username?.trim()) return 6;
    return 7; // Completed or final confirmation
  };

  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Email verification state
  const [emailVerified, setEmailVerified] = useState(user?.emailVerified || false);
  const [sendingVerification, setSendingVerification] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);

  // Auto-check on load if user is already verified
  useEffect(() => {
    if (user) {
      setEmailVerified(user.emailVerified);
    }
  }, [user]);

  const handleReloadUser = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      await user.reload();
      if (auth.currentUser?.emailVerified) {
        setEmailVerified(true);
        setError(null);
      } else {
        setError('আপনার ইমেইল এখনও ভেরিফাই করা হয়নি। দয়া করে আপনার ইনবক্স অথবা স্প্যাম ফোল্ডার চেক করুন।');
      }
    } catch (err: any) {
      console.error('Error reloading user:', err);
      setError('ইমেইল স্ট্যাটাস রিফ্রেশ করতে সমস্যা হয়েছে।');
    } finally {
      setLoading(false);
    }
  };

  const handleSendVerification = async () => {
    if (!user) return;
    setSendingVerification(true);
    setError(null);
    try {
      await sendEmailVerification(user);
      setVerificationSent(true);
      setError('ভেরিফিকেশন লিংক পাঠানো হয়েছে! দয়া করে আপনার ইনবক্স চেক করুন।');
    } catch (err: any) {
      console.error('Error sending email verification:', err);
      setError('ভেরিফিকেশন লিংক পাঠাতে সমস্যা হয়েছে। কিছু সময় পর আবার চেষ্টা করুন।');
    } finally {
      setSendingVerification(false);
    }
  };

  // Form Fields State
  const [bloodGroup, setBloodGroup] = useState(profile?.bloodGroup || '');
  const [name, setName] = useState(profile?.name || user?.displayName || '');
  const [phone, setPhone] = useState(() => {
    if (profile?.phone) return profile.phone;
    if (user?.email && user.email.endsWith('@bloodbank.internal')) {
      return user.email.split('@')[0];
    }
    return '';
  });
  const [photoURL, setPhotoURL] = useState(profile?.photoURL || '');
  const [customPhotoUrl, setCustomPhotoUrl] = useState('');
  const [useCustomPhoto, setUseCustomPhoto] = useState(false);

  // Address
  const [division, setDivision] = useState(profile?.division || '');
  const [district, setDistrict] = useState(profile?.district || '');
  const [upazila, setUpazila] = useState(profile?.upazila || '');
  const [union, setUnion] = useState(profile?.union || '');
  const [area, setArea] = useState(profile?.area || '');
  const [location, setLocation] = useState<{lat: number, lng: number} | null>(profile?.location || null);

  // Username & Referral
  const [username, setUsername] = useState(profile?.username || '');

  // Initialize values when profile loads
  useEffect(() => {
    if (profile) {
      if (profile.bloodGroup) setBloodGroup(profile.bloodGroup);
      if (profile.name) setName(profile.name);
      if (profile.phone) {
        setPhone(profile.phone);
      } else if (user?.email && user.email.endsWith('@bloodbank.internal')) {
        setPhone(user.email.split('@')[0]);
      }
      if (profile.photoURL) {
        setPhotoURL(profile.photoURL);
        const isPreset = PRESETS_AVATARS.some(a => a.url === profile.photoURL);
        if (!isPreset && profile.photoURL) {
          setCustomPhotoUrl(profile.photoURL);
          setUseCustomPhoto(true);
        }
      }
      if (profile.division) setDivision(profile.division);
      if (profile.district) setDistrict(profile.district);
      if (profile.upazila) setUpazila(profile.upazila);
      if (profile.union) setUnion(profile.union);
      if (profile.area) setArea(profile.area);
      if (profile.username) setUsername(profile.username);
      
      const start = getStartingStep();
      setCurrentStep(start);
    }
  }, [profile, user]);

  // Handle cascaded Address resets
  const handleDivisionChange = (val: string) => {
    setDivision(val);
    setDistrict('');
    setUpazila('');
    setUnion('');
    setArea('');
  };

  const handleDistrictChange = (val: string) => {
    setDistrict(val);
    setUpazila('');
    setUnion('');
    setArea('');
  };

  const handleUpazilaChange = (val: string) => {
    setUpazila(val);
    setUnion('');
    setArea('');
  };

  const handleUnionChange = (val: string) => {
    setUnion(val);
    setArea('');
  };

  // Validations & Firebase Updates
  const handleNextStep = async () => {
    setError(null);
    if (!user?.uid) return;

    // Validate current step
    if (currentStep === 0) {
      if (!bloodGroup) {
        setError('দয়া করে আপনার রক্তের গ্রুপ সিলেক্ট করুন।');
        return;
      }
    } else if (currentStep === 1) {
      if (!name.trim()) {
        setError('দয়া করে আপনার নাম লিখুন।');
        return;
      }
    } else if (currentStep === 2) {
      const cleanPhone = phone.trim();
      if (!cleanPhone) {
        setError('দয়া করে মোবাইল নাম্বার লিখুন।');
        return;
      }
      if (!/^01[3-9]\d{8}$/.test(cleanPhone)) {
        setError('সঠিক ১১ ডিজিটের বাংলাদেশী মোবাইল নাম্বার দিন (যেমন: 017xxxxxxxx)।');
        return;
      }
    } else if (currentStep === 3) {
      const selectedPhoto = useCustomPhoto ? customPhotoUrl.trim() : photoURL;
      if (!selectedPhoto) {
        setError('দয়া করে একটি প্রোফাইল ছবি পছন্দ করুন অথবা ছবির লিংক দিন।');
        return;
      }
    } else if (currentStep === 4) {
      if (!division || !district || !upazila || !union) {
        setError('বিভাগ, জেলা, উপজেলা এবং ইউনিয়ন সবগুলো নির্বাচন করা আবশ্যক।');
        return;
      }
    } else if (currentStep === 5) {
      if (!area.trim()) {
        setError('আপনার গ্রাম, পাড়া বা মহল্লার নাম লিখুন।');
        return;
      }
    } else if (currentStep === 6) {
      // Map location is optional, no hard validation needed
    } else if (currentStep === 7) {
      const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
      if (!cleanUsername) {
        setError('ইউজারনেম আবশ্যক।');
        return;
      }
      if (cleanUsername.length < 3) {
        setError('ইউজারনেম কমপক্ষে ৩ অক্ষরের হতে হবে।');
        return;
      }
      // Check uniqueness in donors
      const taken = donors.some(d => d.uid !== user.uid && (d.username === cleanUsername || d.ownReferralCode === cleanUsername));
      if (taken) {
        setError('এই ইউজারনেমটি ইতিমধ্যে অন্য কেউ ব্যবহার করছেন। অন্য একটি দিন।');
        return;
      }
    }

    setLoading(true);
    try {
      const docRef = doc(db, 'donors', user.uid);
      
      // Compute partial profile details to update
      let stepData: Partial<Donor> = {};
      
      if (currentStep === 0) stepData = { bloodGroup };
      else if (currentStep === 1) stepData = { name: name.trim() };
      else if (currentStep === 2) stepData = { phone: phone.trim() };
      else if (currentStep === 3) stepData = { photoURL: useCustomPhoto ? customPhotoUrl.trim() : photoURL };
      else if (currentStep === 4) stepData = { division, district, upazila, union };
      else if (currentStep === 5) stepData = { area: area.trim() };
      else if (currentStep === 6) stepData = location ? { location: { lat: location.lat, lng: location.lng } } : {};
      else if (currentStep === 7) {
        const cleanUser = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
        stepData = { 
          username: cleanUser,
          ownReferralCode: cleanUser
        };
      }

      // If we are saving the final step, mark profile complete
      const finalStep = 7;
      let isAllFinished = false;
      if (currentStep === finalStep) {
        const checkPhoto = useCustomPhoto ? customPhotoUrl.trim() : photoURL;
        const cleanUser = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
        
        const isComplete = !!(
          name.trim() && 
          phone.trim() && 
          bloodGroup && 
          checkPhoto && 
          division && 
          district && 
          upazila && 
          union && 
          area.trim() && 
          cleanUser
        );

        stepData = {
          ...stepData,
          isProfileComplete: isComplete,
          email: (profile?.email && !profile.email.endsWith('@bloodbank.internal')) 
            ? profile.email 
            : (user.email && !user.email.endsWith('@bloodbank.internal') ? user.email : ''),
          lastDonationDate: profile?.lastDonationDate || '',
          donationHistory: profile?.donationHistory || [],
          createdAt: profile?.createdAt || new Date().toISOString()
        };

        isAllFinished = isComplete;
      }

      await setDoc(docRef, stepData, { merge: true });

      // Build complete updated donor object to trigger parent update
      const updatedProfile: Donor = {
        ...profile,
        ...stepData,
        uid: user.uid,
      } as Donor;

      if (isAllFinished) {
        confetti({
          particleCount: 150,
          spread: 80,
          origin: { y: 0.6 },
          colors: ['#dc2626', '#ffffff', '#fb7185']
        });
        onComplete(updatedProfile);
      } else {
        setCurrentStep(prev => prev + 1);
      }
    } catch (err: any) {
      console.error('Error saving profile step:', err);
      setError('তথ্য সংরক্ষণ করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setLoading(false);
    }
  };

  const handlePrevStep = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
      setError(null);
    }
  };

  // If already complete or no user or not open, do not render
  if (!user || !isOpen || (profile && profile.isProfileComplete)) return null;

  const totalSteps = 8;
  const progressPercent = Math.round((currentStep / totalSteps) * 100);

  return (
    <div id="sequential-setup-overlay" className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-md p-4 overflow-y-auto">
      <motion.div 
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white w-full max-w-lg rounded-[32px] shadow-2xl border border-red-50 relative overflow-hidden flex flex-col max-h-[90vh] my-4"
      >
        {/* Progress header */}
        <div className="bg-red-50/50 p-5 border-b border-red-100/50 relative">
          <div className="absolute top-0 right-0 w-24 h-24 bg-red-100/20 rounded-full -mr-8 -mt-8" />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-red-600 rounded-xl flex items-center justify-center text-white shadow-md shadow-red-200">
                <Sparkles size={18} className="animate-spin" />
              </div>
              <div>
                <h3 className="font-black text-gray-900 text-sm sm:text-base leading-tight">রক্তদাতা প্রোফাইল সাজান</h3>
                <p className="text-[10px] sm:text-xs font-bold text-gray-400 mt-0.5">সবগুলো ধাপ পূরণ করে তালিকায় যুক্ত হোন</p>
              </div>
            </div>
            <button 
              onClick={onClose}
              className="px-3 py-1.5 bg-red-100 hover:bg-red-200 text-red-600 font-bold rounded-full text-xs transition-colors z-10"
            >
              পরে করব
            </button>
          </div>
          
          {/* Progress bar */}
          <div className="mt-4">
            <div className="flex justify-between items-center mb-1 text-[10px] font-black text-red-600">
              <span>ধাপ {currentStep + 1} / {totalSteps}</span>
              <span>{progressPercent}% সম্পূর্ণ</span>
            </div>
            <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
              <motion.div 
                className="bg-red-600 h-full rounded-full" 
                initial={{ width: 0 }}
                animate={{ width: `${progressPercent}%` }}
                transition={{ duration: 0.3 }}
              />
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div id="setup-body" className="p-6 sm:p-8 overflow-y-auto flex-1 flex flex-col justify-center">
          <AnimatePresence mode="wait">
            {!emailVerified && user?.email && !user.email.endsWith('@bloodbank.internal') ? (
              <motion.div 
                key="step-email-verification"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-5"
              >
                <div className="text-center mb-2">
                  <div className="w-12 h-12 bg-red-100 rounded-2xl flex items-center justify-center mx-auto mb-3 text-red-600 animate-bounce">
                    <Shield size={24} />
                  </div>
                  <h4 className="font-black text-gray-900 text-base sm:text-lg">ইমেইল ভেরিফিকেশন প্রয়োজন</h4>
                  <p className="text-[11px] sm:text-xs font-bold text-gray-400 mt-1">রক্তদাতা তালিকায় যুক্ত হতে এবং প্রোফাইল সম্পন্ন করতে ইমেইল ভেরিফাই করা আবশ্যক।</p>
                </div>

                <div className="bg-red-50/50 p-4 rounded-2xl border border-red-100 text-center">
                  <span className="text-[10px] font-black text-gray-400 block uppercase tracking-wider">আপনার ইমেইল ঠিকানা</span>
                  <span className="text-sm font-black text-gray-700 block mt-1 break-all">{user.email}</span>
                </div>

                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={handleSendVerification}
                    disabled={sendingVerification}
                    className="w-full py-3.5 bg-red-600 hover:bg-red-700 disabled:bg-gray-100 disabled:text-gray-400 text-white font-black text-xs sm:text-sm rounded-2xl transition-all shadow-md shadow-red-100 flex items-center justify-center gap-2"
                  >
                    {sendingVerification ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <Mail size={16} />
                        <span>{verificationSent ? 'ভেরিফিকেশন লিংক পুনরায় পাঠান' : 'ভেরিফিকেশন লিংক পাঠান'}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleReloadUser}
                    disabled={loading}
                    className="w-full py-3.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 font-black text-xs sm:text-sm rounded-2xl transition-all flex items-center justify-center gap-2 shadow-sm"
                  >
                    {loading ? (
                      <div className="w-4 h-4 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <CheckCircle2 size={16} className="text-emerald-500" />
                        <span>আমি ভেরিফাই করেছি (রিফ্রেশ করুন)</span>
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            ) : (
              <>
                {currentStep === 0 && ( 
                  <motion.div 
                    key="step-blood"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-4"
                  >
                <div className="text-center mb-2">
                  <div className="w-12 h-12 bg-red-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                    <Droplet className="text-red-600 fill-red-500" size={24} />
                  </div>
                  <h4 className="font-black text-gray-900 text-base sm:text-lg">রক্তের গ্রুপ নির্বাচন করুন</h4>
                  <p className="text-[11px] sm:text-xs font-bold text-gray-400 mt-1">তালিকায় এটি সবার আগে প্রদর্শিত হবে</p>
                </div>

                <div className="grid grid-cols-4 gap-2 sm:gap-3">
                  {BLOOD_GROUPS.map((grp) => (
                    <button
                      key={grp}
                      id={`setup-blood-${grp}`}
                      onClick={() => setBloodGroup(grp)}
                      className={`py-3 rounded-2xl font-black text-sm sm:text-base transition-all border ${
                        bloodGroup === grp 
                          ? 'bg-red-600 text-white border-red-600 shadow-md shadow-red-100 scale-105' 
                          : 'bg-white text-gray-700 border-gray-100 hover:border-red-100 hover:bg-red-50/30'
                      }`}
                    >
                      {grp}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}

            {currentStep === 1 && (
              <motion.div 
                key="step-name"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-4"
              >
                <div className="text-center mb-2">
                  <div className="w-12 h-12 bg-red-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                    <User className="text-red-600" size={24} />
                  </div>
                  <h4 className="font-black text-gray-900 text-base sm:text-lg">আপনার পুরো নাম দিন</h4>
                  <p className="text-[11px] sm:text-xs font-bold text-gray-400 mt-1">রক্তদাতা তালিকায় এই নামে আপনাকে দেখা যাবে</p>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] sm:text-xs font-black text-gray-500">সম্পূর্ণ নাম</label>
                  <input
                    id="setup-input-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="যেমন: আব্দুল্লাহ আল মামুন"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl text-xs sm:text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-500 focus:bg-white transition-all shadow-inner"
                  />
                </div>
              </motion.div>
            )}

            {currentStep === 2 && (
              <motion.div 
                key="step-phone"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-4"
              >
                <div className="text-center mb-2">
                  <div className="w-12 h-12 bg-red-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                    <Phone className="text-red-600" size={24} />
                  </div>
                  <h4 className="font-black text-gray-900 text-base sm:text-lg">মোবাইল নাম্বার দিন</h4>
                  <p className="text-[11px] sm:text-xs font-bold text-gray-400 mt-1">রক্তের প্রয়োজনে রোগীরা এই নাম্বারে যোগাযোগ করবে</p>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] sm:text-xs font-black text-gray-500">১১ ডিজিটের মোবাইল নম্বর</label>
                  <input
                    id="setup-input-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="যেমন: 01712345678"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl text-xs sm:text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-500 focus:bg-white transition-all shadow-inner"
                  />
                </div>
              </motion.div>
            )}

            {currentStep === 3 && (
              <motion.div 
                key="step-photo"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-4"
              >
                <div className="text-center mb-2">
                  <div className="w-12 h-12 bg-red-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                    <Camera className="text-red-600" size={24} />
                  </div>
                  <h4 className="font-black text-gray-900 text-base sm:text-lg">প্রোফাইল ছবি সিলেক্ট করুন</h4>
                  <p className="text-[11px] sm:text-xs font-bold text-gray-400 mt-1">একটি প্রি-সেট অবতার বেছে নিন অথবা নিজস্ব লিংক দিন</p>
                </div>

                {/* Avatar Presets Selection */}
                <div className="grid grid-cols-3 gap-2 sm:gap-3">
                  {PRESETS_AVATARS.map((av) => (
                    <button
                      key={av.id}
                      id={`setup-preset-avatar-${av.id}`}
                      onClick={() => {
                        setPhotoURL(av.url);
                        setUseCustomPhoto(false);
                      }}
                      className={`p-2 rounded-2xl border flex flex-col items-center gap-1.5 transition-all ${
                        !useCustomPhoto && photoURL === av.url
                          ? 'border-red-500 bg-red-50/50 shadow-md' 
                          : 'border-gray-100 bg-white hover:border-red-100'
                      }`}
                    >
                      <img src={av.url} alt={av.label} className="w-11 h-11 rounded-full bg-gray-50" />
                      <span className="text-[9px] font-black text-gray-600 truncate max-w-full">{av.label}</span>
                    </button>
                  ))}
                </div>

                <div className="border-t border-gray-100 pt-3 flex items-center justify-between">
                  <span className="text-[11px] font-black text-gray-500">কাস্টম ছবি ব্যবহার করতে চান?</span>
                  <button
                    id="setup-toggle-custom-photo"
                    onClick={() => setUseCustomPhoto(!useCustomPhoto)}
                    className={`px-3 py-1.5 rounded-xl text-[10px] font-black border transition-all ${
                      useCustomPhoto 
                        ? 'bg-red-50 text-red-600 border-red-100' 
                        : 'bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    {useCustomPhoto ? 'অবতার ব্যবহার করুন' : 'ছবির লিংক দিন'}
                  </button>
                </div>

                {useCustomPhoto && (
                  <div className="space-y-1">
                    <label className="text-[11px] sm:text-xs font-black text-gray-500">অনলাইন ইমেজ লিংক (URL)</label>
                    <input
                      id="setup-input-photo-url"
                      type="url"
                      value={customPhotoUrl}
                      onChange={(e) => setCustomPhotoUrl(e.target.value)}
                      placeholder="যেমন: https://example.com/photo.jpg"
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl text-xs sm:text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-500 focus:bg-white transition-all shadow-inner"
                    />
                  </div>
                )}
              </motion.div>
            )}

            {currentStep === 4 && (
              <motion.div 
                key="step-address"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-3"
              >
                <div className="text-center mb-2">
                  <div className="w-12 h-12 bg-red-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                    <MapPin className="text-red-600" size={24} />
                  </div>
                  <h4 className="font-black text-gray-900 text-base sm:text-lg">ঠিকানা সিলেক্ট করুন</h4>
                  <p className="text-[11px] sm:text-xs font-bold text-gray-400 mt-1">রোগীরা যেন সহজে আপনার লোকেশন খুঁজে পায়</p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {/* Division */}
                  <div className="space-y-1">
                    <label className="text-[10px] sm:text-xs font-black text-gray-400">বিভাগ</label>
                    <select
                      id="setup-select-division"
                      value={division}
                      onChange={(e) => handleDivisionChange(e.target.value)}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-100 rounded-xl text-xs font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500"
                    >
                      <option value="">বিভাগ</option>
                      {Object.keys(LOCATIONS).map(div => (
                        <option key={div} value={div}>{div}</option>
                      ))}
                    </select>
                  </div>

                  {/* District */}
                  <div className="space-y-1">
                    <label className="text-[10px] sm:text-xs font-black text-gray-400">জেলা</label>
                    <select
                      id="setup-select-district"
                      value={district}
                      onChange={(e) => handleDistrictChange(e.target.value)}
                      disabled={!division}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-100 rounded-xl text-xs font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50"
                    >
                      <option value="">জেলা</option>
                      {division && (LOCATIONS as any)[division]?.map((dist: string) => (
                        <option key={dist} value={dist}>{dist}</option>
                      ))}
                    </select>
                  </div>

                  {/* Upazila */}
                  <div className="space-y-1">
                    <label className="text-[10px] sm:text-xs font-black text-gray-400">উপজেলা</label>
                    <select
                      id="setup-select-upazila"
                      value={upazila}
                      onChange={(e) => handleUpazilaChange(e.target.value)}
                      disabled={!district}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-100 rounded-xl text-xs font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50"
                    >
                      <option value="">উপজেলা</option>
                      {district && (UPAZILAS as any)[district]?.map((upa: string) => (
                        <option key={upa} value={upa}>{upa}</option>
                      ))}
                    </select>
                  </div>

                  {/* Union */}
                  <div className="space-y-1">
                    <label className="text-[10px] sm:text-xs font-black text-gray-400">ইউনিয়ন</label>
                    <select
                      id="setup-select-union"
                      value={union}
                      onChange={(e) => handleUnionChange(e.target.value)}
                      disabled={!upazila}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-100 rounded-xl text-xs font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50"
                    >
                      <option value="">ইউনিয়ন</option>
                      {upazila && (UNIONS as any)[upazila]?.map((uni: string) => (
                        <option key={uni} value={uni}>{uni}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </motion.div>
            )}

            {currentStep === 5 && (
              <motion.div 
                key="step-area"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-4"
              >
                <div className="text-center mb-2">
                  <div className="w-12 h-12 bg-red-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                    <Compass className="text-red-600" size={24} />
                  </div>
                  <h4 className="font-black text-gray-900 text-base sm:text-lg">গ্রাম/মহল্লা/পাড়া</h4>
                  <p className="text-[11px] sm:text-xs font-bold text-gray-400 mt-1">আপনার সুনির্দিষ্ট এলাকার নাম সিলেক্ট করুন বা লিখুন</p>
                </div>

                {upazila === "মুক্তাগাছা" && union ? (
                  <div className="space-y-1">
                    <label className="text-[11px] sm:text-xs font-black text-gray-500">এলাকা</label>
                    <select
                      id="setup-select-area-muktagacha"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl text-xs sm:text-sm font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:bg-white transition-all shadow-inner"
                    >
                      <option value="">নির্বাচন করুন</option>
                      {Array.from(new Set(MUKTAGACHA_DATA[union as keyof typeof MUKTAGACHA_DATA] || [])).map((vName: any) => (
                        <option key={vName} value={vName}>{vName}</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label className="text-[11px] sm:text-xs font-black text-gray-500">গ্রাম/মহল্লা/রোড নাম্বার</label>
                    <input
                      id="setup-input-area-custom"
                      type="text"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      placeholder="যেমন: হাসপাতাল রোড"
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl text-xs sm:text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-500 focus:bg-white transition-all shadow-inner"
                    />
                  </div>
                )}
              </motion.div>
            )}

            {currentStep === 6 && (
              <motion.div 
                key="step-location"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-4"
              >
                <div className="text-center mb-2">
                  <div className="w-12 h-12 bg-red-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                    <MapPin className="text-red-600" size={24} />
                  </div>
                  <h4 className="font-black text-gray-900 text-base sm:text-lg">লোকেশন ম্যাপে যুক্ত করুন (ঐচ্ছিক)</h4>
                  <p className="text-[11px] sm:text-xs font-bold text-gray-400 mt-1">ম্যাপে আপনার লোকেশন পিন করুন যাতে অন্যরা দেখতে পারে</p>
                </div>
                
                <LocationPickerMap value={location} onChange={setLocation} />
              </motion.div>
            )}

            {currentStep === 7 && (
              <motion.div 
                key="step-username"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-4"
              >
                <div className="text-center mb-2">
                  <div className="w-12 h-12 bg-red-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                    <UserCheck className="text-red-600" size={24} />
                  </div>
                  <h4 className="font-black text-gray-900 text-base sm:text-lg">ইউজারনেম দিন</h4>
                  <p className="text-[11px] sm:text-xs font-bold text-gray-400 mt-1">এটি আপনার রেফারেল কোড এবং প্রোফাইল লিঙ্ক তৈরি করতে ব্যবহার হবে</p>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] sm:text-xs font-black text-gray-500">ইউনিক ইউজারনেম (ইংরেজি ছোট অক্ষর ও সংখ্যা)</label>
                  <input
                    id="setup-input-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                    placeholder="যেমন: mamun99"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl text-xs sm:text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-500 focus:bg-white transition-all shadow-inner"
                  />
                  <p className="text-[10px] font-bold text-gray-400 mt-1">
                    আপনার প্রোফাইল লিংক হবে: https://amarbloodbank.netlify.app/?ref={username || 'username'}
                  </p>
                </div>
              </motion.div>
            )}
            </>
            )}
          </AnimatePresence>

          {error && (
            <div id="setup-error-banner" className="mt-4 p-3 bg-red-50 border border-red-100 rounded-2xl text-xs font-bold text-red-600 animate-pulse">
              {error}
            </div>
          )}
        </div>

        {/* Footer actions */}
        {(emailVerified || !user?.email || user.email.endsWith('@bloodbank.internal')) && (
          <div className="bg-gray-50/50 p-5 border-t border-gray-100 flex items-center justify-between">
            <button
              id="setup-prev-btn"
              onClick={handlePrevStep}
              disabled={currentStep === 0 || loading}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-black text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-xl transition-all disabled:opacity-30 disabled:pointer-events-none"
            >
              <ArrowLeft size={14} />
              <span>পূর্ববর্তী</span>
            </button>

            <button
              id="setup-next-btn"
              onClick={handleNextStep}
              disabled={loading}
              className="flex items-center gap-1.5 px-5 py-2.5 bg-red-600 hover:bg-red-700 active:scale-95 text-xs font-black text-white rounded-xl shadow-md shadow-red-100 transition-all disabled:opacity-50"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span>{currentStep === totalSteps - 1 ? 'সম্পন্ন করুন' : 'পরবর্তী ধাপ'}</span>
                  <ArrowRight size={14} />
                </>
              )}
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
}

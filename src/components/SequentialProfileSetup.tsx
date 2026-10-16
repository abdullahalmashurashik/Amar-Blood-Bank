import React, { useState, useEffect } from 'react';
import { db, auth } from '@/src/lib/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { sendEmailVerification } from 'firebase/auth';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Droplet, User, Phone, MapPin, Check, ArrowRight, ArrowLeft, 
  Sparkles, Shield, Compass, Camera, CheckCircle2, UserCheck, Mail,
  Image as ImageIcon, Share2, Calendar, Lock, AlertCircle, Heart, Star
} from 'lucide-react';
import { LOCATIONS, UPAZILAS, UNIONS, MUKTAGACHA_DATA } from '@/src/constants';
import confetti from 'canvas-confetti';
import { Donor } from '@/src/types';
import LocationPickerMap from './LocationPickerMap';
import { compressImage } from '@/src/lib/imageUtils';
import { isBengaliName } from '@/src/utils/profile';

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
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCongratulations, setShowCongratulations] = useState(false);
  const [savedProfileData, setSavedProfileData] = useState<Donor | null>(null);

  // Email verification state
  const [emailVerified, setEmailVerified] = useState(user?.emailVerified || false);
  const [sendingVerification, setSendingVerification] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);

  // Form Fields State matching Admin Add Donor Form
  const [name, setName] = useState(profile?.name || user?.displayName || '');
  const [phone, setPhone] = useState(() => {
    if (profile?.phone) return profile.phone;
    if (user?.email && user.email.endsWith('@bloodbank.internal')) {
      return user.email.split('@')[0];
    }
    return '';
  });
  const [secondaryPhone, setSecondaryPhone] = useState(profile?.secondaryPhone || '');
  const [bloodGroup, setBloodGroup] = useState(profile?.bloodGroup || '');
  
  // Contact & Social links
  const [email, setEmail] = useState(() => {
    if (profile?.email && !profile.email.endsWith('@bloodbank.internal')) return profile.email;
    if (user?.email && !user.email.endsWith('@bloodbank.internal')) return user.email;
    return '';
  });
  const [whatsapp, setWhatsapp] = useState(profile?.whatsapp || '');
  const [imo, setImo] = useState(profile?.imo || '');
  const [facebookURL, setFacebookURL] = useState(profile?.facebookURL || '');
  const [instagramURL, setInstagramURL] = useState(profile?.instagramURL || '');

  // Photos
  const [photoURL, setPhotoURL] = useState(profile?.photoURL || '');
  const [coverURL, setCoverURL] = useState(profile?.coverURL || '');
  const [useCustomPhoto, setUseCustomPhoto] = useState(false);

  // Address
  const [division, setDivision] = useState(profile?.division || '');
  const [district, setDistrict] = useState(profile?.district || '');
  const [upazila, setUpazila] = useState(profile?.upazila || '');
  const [union, setUnion] = useState(profile?.union || '');
  const [area, setArea] = useState(profile?.area || '');
  const [location, setLocation] = useState<{lat: number, lng: number} | null>(profile?.location || null);

  // Permanent Address
  const [permDivision, setPermDivision] = useState(profile?.permDivision || '');
  const [permDistrict, setPermDistrict] = useState(profile?.permDistrict || '');
  const [permUpazila, setPermUpazila] = useState(profile?.permUpazila || '');
  const [permUnion, setPermUnion] = useState(profile?.permUnion || '');
  const [permArea, setPermArea] = useState(profile?.permArea || '');
  const [sameAsPresentAddress, setSameAsPresentAddress] = useState(false);

  // Donation info & username
  const [lastDonationDate, setLastDonationDate] = useState(profile?.lastDonationDate || '');
  const [username, setUsername] = useState(profile?.username || '');

  // Auto-check on load if user is already verified
  useEffect(() => {
    if (user) {
      setEmailVerified(user.emailVerified);
    }
  }, [user]);

  // Auto-detect first incomplete step when modal opens
  useEffect(() => {
    if (isOpen) {
      if (!name || !name.trim() || !isBengaliName(name.trim())) {
        setCurrentStep(1);
      } else if (!phone || !phone.trim() || !/^01[3-9]\d{8}$/.test(phone.trim())) {
        setCurrentStep(2);
      } else if (!bloodGroup) {
        setCurrentStep(3);
      } else if (!division || !district) {
        setCurrentStep(4);
      } else if (!upazila || !union || !area.trim()) {
        setCurrentStep(5);
      } else {
        setCurrentStep(6);
      }
    }
  }, [isOpen]);

  // Sync state when profile or user updates
  useEffect(() => {
    if (profile) {
      if (profile.name) setName(profile.name);
      if (profile.phone) setPhone(profile.phone);
      if (profile.secondaryPhone) setSecondaryPhone(profile.secondaryPhone);
      if (profile.bloodGroup) setBloodGroup(profile.bloodGroup);
      if (profile.email) setEmail(profile.email);
      if (profile.whatsapp) setWhatsapp(profile.whatsapp);
      if (profile.imo) setImo(profile.imo);
      if (profile.facebookURL) setFacebookURL(profile.facebookURL);
      if (profile.instagramURL) setInstagramURL(profile.instagramURL);
      if (profile.photoURL) setPhotoURL(profile.photoURL);
      if (profile.coverURL) setCoverURL(profile.coverURL);
      if (profile.division) setDivision(profile.division);
      if (profile.district) setDistrict(profile.district);
      if (profile.upazila) setUpazila(profile.upazila);
      if (profile.union) setUnion(profile.union);
      if (profile.area) setArea(profile.area);
      if (profile.location) setLocation(profile.location);
      if (profile.lastDonationDate) setLastDonationDate(profile.lastDonationDate);
      if (profile.username) setUsername(profile.username);
    }
  }, [profile]);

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
        setError('আপনার ইমেইল এখনও ভেরিফাই করা হয়নি। দয়া করে ইনবক্স অথবা স্প্যাম ফোল্ডার চেক করুন।');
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
      setError('ভেরিফিকেশন লিংক পাঠানো হয়েছে! দয়া করে ইনবক্স চেক করুন।');
    } catch (err: any) {
      console.error('Error sending email verification:', err);
      setError('ভেরিফিকেশন লিংক পাঠাতে সমস্যা হয়েছে। কিছু সময় পর চেষ্টা করুন।');
    } finally {
      setSendingVerification(false);
    }
  };

  // Cascaded address selectors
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

  const handleNextStep = () => {
    setError(null);
    if (currentStep === 1) {
      if (!name.trim()) {
        setError('দয়া করে আপনার সম্পূর্ণ নাম লিখুন।');
        return;
      }
      if (!isBengaliName(name.trim())) {
        setError('অনুগ্রহ করে আপনার নাম শুধুমাত্র বাংলায় লিখুন');
        return;
      }
    } else if (currentStep === 2) {
      const cleanPhone = phone.trim();
      if (!cleanPhone || !/^01[3-9]\d{8}$/.test(cleanPhone)) {
        setError('সঠিক ১১ ডিজিটের বাংলাদেশী মোবাইল নাম্বার দিন (যেমন: 017xxxxxxxx)।');
        return;
      }
    } else if (currentStep === 3) {
      if (!bloodGroup) {
        setError('দয়া করে আপনার রক্তের গ্রুপ নির্বাচন করুন (সকলের জন্য বাধ্যতামূলক)।');
        return;
      }
    } else if (currentStep === 4) {
      if (!division || !district) {
        setError('দয়া করে বিভাগ ও জেলা নির্বাচন করুন।');
        return;
      }
    } else if (currentStep === 5) {
      if (!upazila || !union || !area.trim()) {
        setError('দয়া করে উপজেলা, ইউনিয়ন ও এলাকা প্রদান করুন।');
        return;
      }
    }
    setCurrentStep(prev => Math.min(prev + 1, 9));
  };

  const handlePrevStep = () => {
    setError(null);
    setCurrentStep(prev => Math.max(prev - 1, 1));
  };

  // Profile submission handler
  const handleSubmitProfile = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);

    // Final Validation
    if (!name.trim()) {
      setError('দয়া করে আপনার নাম লিখুন।');
      setCurrentStep(1);
      return;
    }
    if (!isBengaliName(name.trim())) {
      setError('অনুগ্রহ করে আপনার নাম শুধুমাত্র বাংলায় লিখুন');
      setCurrentStep(1);
      return;
    }
    const cleanPhone = phone.trim();
    if (!cleanPhone || !/^01[3-9]\d{8}$/.test(cleanPhone)) {
      setError('সঠিক ১১ ডিজিটের বাংলাদেশী মোবাইল নাম্বার দিন।');
      setCurrentStep(2);
      return;
    }
    if (!bloodGroup) {
      setError('দয়া করে আপনার রক্তের গ্রুপ নির্বাচন করুন (বাধ্যতামূলক)।');
      setCurrentStep(3);
      return;
    }
    if (!division || !district || !upazila || !union || !area.trim()) {
      setError('সম্পূর্ণ ঠিকানা প্রদান করা বাধ্যতামূলক।');
      setCurrentStep(4);
      return;
    }

    let cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (!cleanUsername) {
      cleanUsername = `user_${cleanPhone.slice(-6)}_${Math.floor(Math.random() * 100)}`;
    } else {
      const taken = donors.some(d => d.uid !== user?.uid && (d.username === cleanUsername || d.ownReferralCode === cleanUsername));
      if (taken) {
        setError('এই ইউজারনেমটি অন্য কেউ ব্যবহার করছেন। দয়া করে অন্য একটি দিন।');
        setCurrentStep(9);
        return;
      }
    }

    setLoading(true);
    try {
      if (!user?.uid) return;

      const finalPhoto = photoURL || 'https://api.dicebear.com/7.x/bottts/svg?seed=bloodhero&backgroundColor=fee2e2';

      const dataToSave: Partial<Donor> = {
        uid: user.uid,
        name: name.trim(),
        phone: cleanPhone,
        secondaryPhone: secondaryPhone.trim(),
        bloodGroup,
        email: email.trim(),
        whatsapp: whatsapp.trim(),
        imo: imo.trim(),
        facebookURL: facebookURL.trim(),
        instagramURL: instagramURL.trim(),
        photoURL: finalPhoto,
        coverURL: coverURL.trim(),
        division,
        district,
        upazila,
        union,
        area: area.trim(),
        permDivision: sameAsPresentAddress ? division : permDivision,
        permDistrict: sameAsPresentAddress ? district : permDistrict,
        permUpazila: sameAsPresentAddress ? upazila : permUpazila,
        permUnion: sameAsPresentAddress ? union : permUnion,
        permArea: sameAsPresentAddress ? area.trim() : permArea.trim(),
        lastDonationDate,
        username: cleanUsername,
        ownReferralCode: cleanUsername,
        isProfileComplete: true
      };

      if (location) {
        dataToSave.location = { lat: location.lat, lng: location.lng };
      }

      const docRef = doc(db, 'donors', user.uid);
      await setDoc(docRef, dataToSave, { merge: true });

      const updatedDonor: Donor = {
        ...profile,
        ...dataToSave
      } as Donor;

      setSavedProfileData(updatedDonor);
      setShowCongratulations(true);

      confetti({
        particleCount: 180,
        spread: 90,
        origin: { y: 0.5 },
        colors: ['#dc2626', '#10b981', '#fb7185', '#3b82f6', '#f59e0b']
      });

    } catch (err: any) {
      console.error('Error saving donor profile:', err);
      setError('তথ্য সংরক্ষণ করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setLoading(false);
    }
  };

  if (!user || !isOpen) return null;

  return (
    <div id="setup-modal-overlay" className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-md p-3 sm:p-4 overflow-y-auto">
      <motion.div 
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white w-full max-w-xl rounded-[32px] shadow-2xl border border-red-100 relative overflow-hidden flex flex-col max-h-[92vh] my-auto"
      >
        {showCongratulations ? (
          <div className="p-6 sm:p-10 text-center space-y-6 overflow-y-auto my-auto animate-in zoom-in-95 duration-500">
            <div className="relative inline-block">
              <div className="w-24 h-24 bg-gradient-to-tr from-red-500 to-rose-600 rounded-full flex items-center justify-center mx-auto text-5xl shadow-xl shadow-red-200 animate-bounce">
                🎉
              </div>
              <Sparkles className="absolute -top-2 -right-2 text-amber-400 animate-spin" size={28} />
            </div>

            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">অভিনন্দন 🎉</h2>
              <p className="text-xs sm:text-sm font-bold text-emerald-600 bg-emerald-50 px-4 py-1.5 rounded-full inline-block border border-emerald-100 mt-2">
                আপনার রক্তদাতা প্রোফাইল সফলভাবে তৈরি হয়েছে!
              </p>
            </div>

            <p className="text-xs sm:text-sm font-semibold text-gray-500 max-w-md mx-auto leading-relaxed">
              ধন্যবাদ! আপনার দেওয়া তথ্যের মাধ্যমে জরুরী রক্তের প্রয়োজনে মুমূর্ষু রোগীরা সহজে আপনার সাথে যোগাযোগ করতে পারবে।
            </p>

            <div className="bg-gradient-to-br from-red-50/80 via-white to-rose-50/50 p-5 rounded-3xl border border-red-100 text-left space-y-3 max-w-md mx-auto shadow-sm">
              <div className="flex items-center gap-3.5">
                <div className="relative">
                  <img 
                    src={savedProfileData?.photoURL || 'https://api.dicebear.com/7.x/bottts/svg?seed=bloodhero&backgroundColor=fee2e2'} 
                    alt={savedProfileData?.name} 
                    className="w-14 h-14 rounded-full border-2 border-red-500 object-cover bg-white shadow-sm"
                  />
                  <span className="absolute -bottom-1 -right-1 bg-red-600 text-white font-black text-[10px] px-2 py-0.5 rounded-full border border-white shadow-sm">
                    {savedProfileData?.bloodGroup}
                  </span>
                </div>
                <div>
                  <h4 className="font-black text-gray-900 text-base">{savedProfileData?.name}</h4>
                  <p className="text-xs font-bold text-gray-600 mt-0.5">📞 {savedProfileData?.phone}</p>
                </div>
              </div>

              <div className="pt-2 border-t border-red-100 text-xs font-semibold text-gray-600 flex items-center gap-1.5">
                <MapPin size={14} className="text-red-500 shrink-0" />
                <span className="truncate">
                  {[savedProfileData?.area, savedProfileData?.union, savedProfileData?.upazila, savedProfileData?.district].filter(Boolean).join(', ')}
                </span>
              </div>
            </div>

            <button
              onClick={() => {
                if (savedProfileData) onComplete(savedProfileData);
                onClose();
              }}
              className="w-full max-w-md py-4 bg-red-600 hover:bg-red-700 active:scale-95 text-white font-black text-sm rounded-2xl shadow-xl shadow-red-200 transition-all flex items-center justify-center gap-2 mx-auto cursor-pointer"
            >
              <span>ধন্যবাদ! ব্লাড ব্যাংকে প্রবেশ করুন</span>
              <ArrowRight size={18} />
            </button>
          </div>
        ) : (
          <>
            {/* Sequential Step Header & Progress */}
            <div className="bg-gradient-to-r from-red-600 to-rose-600 p-5 text-white">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 bg-white/20 backdrop-blur-md rounded-xl flex items-center justify-center font-black text-xs shadow-inner">
                    {currentStep}/9
                  </div>
                  <div>
                    <h3 className="font-black text-base leading-tight">রক্তদাতা প্রোফাইল সেটআপ</h3>
                    <p className="text-[11px] font-medium text-red-100">প্রতিটি ধাপে আপনার সঠিক তথ্য প্রদান করুন</p>
                  </div>
                </div>
                <button 
                  onClick={onClose}
                  className="px-3 py-1 bg-white/10 hover:bg-white/20 text-white font-bold rounded-full text-xs transition-colors"
                >
                  পরে করব
                </button>
              </div>

              {/* Progress bar */}
              <div className="w-full bg-white/20 h-2 rounded-full overflow-hidden mt-3">
                <div className="bg-white h-full transition-all duration-300" style={{ width: `${(currentStep / 9) * 100}%` }} />
              </div>
            </div>

            {/* Content Body */}
            <div className="p-5 sm:p-7 overflow-y-auto flex-1 space-y-5">
              {!emailVerified && user?.email && !user.email.endsWith('@bloodbank.internal') ? (
                <div className="space-y-4 text-center py-4">
                  <div className="w-12 h-12 bg-red-100 rounded-2xl flex items-center justify-center mx-auto text-red-600 animate-bounce">
                    <Shield size={24} />
                  </div>
                  <h4 className="font-black text-gray-900 text-base">ইমেইল ভেরিফিকেশন প্রয়োজন</h4>
                  <p className="text-xs text-gray-500 font-medium">রক্তদাতা তালিকায় প্রোফাইল সম্পন্ন করতে ইমেইল ভেরিফাই করা আবশ্যক।</p>
                  
                  <div className="bg-red-50 p-3 rounded-2xl border border-red-100">
                    <span className="text-[10px] font-black text-gray-400 uppercase">আপনার ইমেইল</span>
                    <span className="text-xs font-black text-gray-800 block mt-0.5">{user.email}</span>
                  </div>

                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={handleSendVerification}
                      disabled={sendingVerification}
                      className="w-full py-3 bg-red-600 hover:bg-red-700 text-white font-black text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-2"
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
                      className="w-full py-3 bg-white border border-gray-200 text-gray-700 font-black text-xs rounded-xl hover:bg-gray-50 flex items-center justify-center gap-2 shadow-sm"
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
                </div>
              ) : (
                <div className="space-y-5">
                  {/* STEP 1: NAME CARD */}
                  {currentStep === 1 && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-gradient-to-b from-red-50/40 to-white p-5 rounded-3xl border border-red-100 shadow-sm space-y-4">
                      <div className="flex items-center gap-2.5 text-red-600 font-black text-sm">
                        <div className="w-8 h-8 rounded-xl bg-red-100 flex items-center justify-center text-red-600">১</div>
                        <span>আপনার সম্পূর্ণ নাম লিখুন</span>
                      </div>
                      <p className="text-xs text-gray-500 font-medium">রক্তদাতা তালিকায় আপনার নামটি যেভাবে প্রদর্শিত হবে:</p>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="যেমন: আব্দুল্লাহ আল মামুন"
                        className="w-full px-4 py-3 bg-white border border-gray-200 rounded-2xl text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-500 shadow-inner"
                        autoFocus
                      />
                    </motion.div>
                  )}

                  {/* STEP 2: PHONE CARD */}
                  {currentStep === 2 && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-gradient-to-b from-red-50/40 to-white p-5 rounded-3xl border border-red-100 shadow-sm space-y-4">
                      <div className="flex items-center gap-2.5 text-red-600 font-black text-sm">
                        <div className="w-8 h-8 rounded-xl bg-red-100 flex items-center justify-center text-red-600">২</div>
                        <span>মোবাইল নম্বর প্রদান করুন</span>
                      </div>
                      <p className="text-xs text-gray-500 font-medium">জরুরী রক্তের প্রয়োজনে রোগীরা এই নম্বরে যোগাযোগ করবে:</p>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="যেমন: 01712345678"
                        className="w-full px-4 py-3 bg-white border border-gray-200 rounded-2xl text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-500 shadow-inner"
                        autoFocus
                      />
                      <span className="text-[11px] font-bold text-gray-400 block">অবশ্যই ১১ ডিজিটের সক্রিয় মোবাইল নম্বর দিন।</span>
                    </motion.div>
                  )}

                  {/* STEP 3: BLOOD GROUP CARD (MANDATORY FOR EVERYONE) */}
                  {currentStep === 3 && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-gradient-to-b from-red-50/50 to-white p-5 rounded-3xl border-2 border-red-300 shadow-md space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5 text-red-700 font-black text-sm">
                          <div className="w-8 h-8 rounded-xl bg-red-600 text-white flex items-center justify-center shadow">৩</div>
                          <span>রক্তের গ্রুপ নির্বাচন করুন (বাধ্যতামূলক)</span>
                        </div>
                        <span className="bg-red-600 text-white text-[10px] font-black px-2.5 py-0.5 rounded-full animate-pulse">
                          অপরিহার্য
                        </span>
                      </div>
                      <p className="text-xs text-gray-600 font-semibold">সকল ব্যবহারকারীকে অবশ্যই সঠিক রক্তের গ্রুপ সিলেক্ট করতে হবে:</p>
                      <div className="grid grid-cols-4 gap-2.5 pt-1">
                        {BLOOD_GROUPS.map((grp) => (
                          <button
                            type="button"
                            key={grp}
                            onClick={() => setBloodGroup(grp)}
                            className={`py-3.5 rounded-2xl font-black text-base border transition-all shadow-sm ${
                              bloodGroup === grp
                                ? 'bg-red-600 text-white border-red-600 shadow-lg shadow-red-200 scale-105 ring-2 ring-red-400'
                                : 'bg-white text-gray-800 border-gray-200 hover:border-red-300 hover:bg-red-50'
                            }`}
                          >
                            {grp}
                          </button>
                        ))}
                      </div>
                      {bloodGroup && (
                        <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-2xl flex items-center gap-2 text-emerald-800 text-xs font-bold">
                          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                          <span>আপনার রক্তের গ্রুপ <strong className="text-red-600 text-sm">({bloodGroup})</strong> সিলেক্ট করা হয়েছে।</span>
                        </div>
                      )}
                    </motion.div>
                  )}

                  {/* STEP 4: DIVISION & DISTRICT CARD */}
                  {currentStep === 4 && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-gradient-to-b from-red-50/40 to-white p-5 rounded-3xl border border-red-100 shadow-sm space-y-4">
                      <div className="flex items-center gap-2.5 text-red-600 font-black text-sm">
                        <div className="w-8 h-8 rounded-xl bg-red-100 flex items-center justify-center text-red-600">৪</div>
                        <span>বিভাগ ও জেলা নির্বাচন করুন</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-gray-600">বিভাগ নির্বাচন করুন *</label>
                          <select
                            value={division}
                            onChange={(e) => handleDivisionChange(e.target.value)}
                            className="w-full px-3.5 py-3 bg-white border border-gray-200 rounded-2xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-500 shadow-inner"
                          >
                            <option value="">বিভাগ বাছাই করুন</option>
                            {Object.keys(LOCATIONS).map(div => (
                              <option key={div} value={div}>{div}</option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-gray-600">জেলা নির্বাচন করুন *</label>
                          <select
                            value={district}
                            onChange={(e) => handleDistrictChange(e.target.value)}
                            disabled={!division}
                            className="w-full px-3.5 py-3 bg-white border border-gray-200 rounded-2xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-500 shadow-inner disabled:opacity-50"
                          >
                            <option value="">জেলা বাছাই করুন</option>
                            {division && (LOCATIONS as any)[division]?.map((dist: string) => (
                              <option key={dist} value={dist}>{dist}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* STEP 5: UPAZILA, UNION & AREA CARD */}
                  {currentStep === 5 && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-gradient-to-b from-red-50/40 to-white p-5 rounded-3xl border border-red-100 shadow-sm space-y-4">
                      <div className="flex items-center gap-2.5 text-red-600 font-black text-sm">
                        <div className="w-8 h-8 rounded-xl bg-red-100 flex items-center justify-center text-red-600">৫</div>
                        <span>উপজেলা, ইউনিয়ন ও এলাকা নির্বাচন করুন</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-gray-600">উপজেলা নির্বাচন করুন *</label>
                          <select
                            value={upazila}
                            onChange={(e) => handleUpazilaChange(e.target.value)}
                            disabled={!district}
                            className="w-full px-3.5 py-3 bg-white border border-gray-200 rounded-2xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-500 shadow-inner disabled:opacity-50"
                          >
                            <option value="">উপজেলা বাছাই করুন</option>
                            {district && (UPAZILAS as any)[district]?.map((upa: string) => (
                              <option key={upa} value={upa}>{upa}</option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-gray-600">ইউনিয়ন নির্বাচন করুন *</label>
                          <select
                            value={union}
                            onChange={(e) => handleUnionChange(e.target.value)}
                            disabled={!upazila}
                            className="w-full px-3.5 py-3 bg-white border border-gray-200 rounded-2xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-500 shadow-inner disabled:opacity-50"
                          >
                            <option value="">ইউনিয়ন বাছাই করুন</option>
                            {upazila && (UNIONS as any)[upazila]?.map((uni: string) => (
                              <option key={uni} value={uni}>{uni}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div className="space-y-1.5 pt-1">
                        <label className="text-xs font-bold text-gray-600">গ্রাম/মহল্লা/এলাকা *</label>
                        {upazila === "মুক্তাগাছা" && union ? (
                          <select
                            value={area}
                            onChange={(e) => setArea(e.target.value)}
                            className="w-full px-3.5 py-3 bg-white border border-gray-200 rounded-2xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-500 shadow-inner"
                          >
                            <option value="">গ্রাম/মহল্লা নির্বাচন করুন</option>
                            {Array.from(new Set(MUKTAGACHA_DATA[union as keyof typeof MUKTAGACHA_DATA] || [])).map((vName: any) => (
                              <option key={vName} value={vName}>{vName}</option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={area}
                            onChange={(e) => setArea(e.target.value)}
                            placeholder="যেমন: হাসপাতাল রোড বা পাড়ার নাম"
                            className="w-full px-3.5 py-3 bg-white border border-gray-200 rounded-2xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-500 shadow-inner"
                          />
                        )}
                      </div>

                      {/* Permanent Address Toggle & Form */}
                      <div className="border-t border-gray-200 pt-4 mt-2 space-y-3">
                        <label className="flex items-center gap-2 cursor-pointer bg-red-50/70 p-3 rounded-2xl border border-red-100">
                          <input 
                            type="checkbox" 
                            checked={sameAsPresentAddress} 
                            onChange={(e) => {
                              setSameAsPresentAddress(e.target.checked);
                              if (e.target.checked) {
                                setPermDivision(division);
                                setPermDistrict(district);
                                setPermUpazila(upazila);
                                setPermUnion(union);
                                setPermArea(area);
                              }
                            }}
                            className="w-4 h-4 text-red-600 rounded border-gray-300 focus:ring-red-500"
                          />
                          <span className="text-xs font-extrabold text-gray-800">বর্তমান ঠিকানা ও স্থায়ী ঠিকানা একই</span>
                        </label>

                        {!sameAsPresentAddress && (
                          <div className="space-y-3 bg-gray-50/80 p-3.5 rounded-2xl border border-gray-200">
                            <span className="text-xs font-black text-gray-700 block">স্থায়ী ঠিকানা নির্বাচন করুন (ঐচ্ছিক)</span>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="text-[11px] font-bold text-gray-500 block mb-1">স্থায়ী বিভাগ</label>
                                <select
                                  value={permDivision}
                                  onChange={(e) => { setPermDivision(e.target.value); setPermDistrict(''); setPermUpazila(''); setPermUnion(''); setPermArea(''); }}
                                  className="w-full p-2.5 bg-white border rounded-xl text-xs font-bold"
                                >
                                  <option value="">বিভাগ বাছাই করুন</option>
                                  {Object.keys(LOCATIONS).map(div => <option key={div} value={div}>{div}</option>)}
                                </select>
                              </div>
                              <div>
                                <label className="text-[11px] font-bold text-gray-500 block mb-1">স্থায়ী জেলা</label>
                                <select
                                  value={permDistrict}
                                  onChange={(e) => { setPermDistrict(e.target.value); setPermUpazila(''); setPermUnion(''); setPermArea(''); }}
                                  disabled={!permDivision}
                                  className="w-full p-2.5 bg-white border rounded-xl text-xs font-bold disabled:opacity-50"
                                >
                                  <option value="">জেলা বাছাই করুন</option>
                                  {permDivision && (LOCATIONS as any)[permDivision]?.map((dist: string) => <option key={dist} value={dist}>{dist}</option>)}
                                </select>
                              </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="text-[11px] font-bold text-gray-500 block mb-1">স্থায়ী উপজেলা</label>
                                <select
                                  value={permUpazila}
                                  onChange={(e) => { setPermUpazila(e.target.value); setPermUnion(''); setPermArea(''); }}
                                  disabled={!permDistrict}
                                  className="w-full p-2.5 bg-white border rounded-xl text-xs font-bold disabled:opacity-50"
                                >
                                  <option value="">উপজেলা বাছাই করুন</option>
                                  {permDistrict && (UPAZILAS as any)[permDistrict]?.map((upa: string) => <option key={upa} value={upa}>{upa}</option>)}
                                </select>
                              </div>
                              <div>
                                <label className="text-[11px] font-bold text-gray-500 block mb-1">স্থায়ী ইউনিয়ন</label>
                                <select
                                  value={permUnion}
                                  onChange={(e) => { setPermUnion(e.target.value); setPermArea(''); }}
                                  disabled={!permUpazila}
                                  className="w-full p-2.5 bg-white border rounded-xl text-xs font-bold disabled:opacity-50"
                                >
                                  <option value="">ইউনিয়ন বাছাই করুন</option>
                                  {permUpazila && (UNIONS as any)[permUpazila]?.map((uni: string) => <option key={uni} value={uni}>{uni}</option>)}
                                </select>
                              </div>
                            </div>
                            <div>
                              <label className="text-[11px] font-bold text-gray-500 block mb-1">স্থায়ী গ্রাম/এলাকা</label>
                              <input
                                type="text"
                                value={permArea}
                                onChange={(e) => setPermArea(e.target.value)}
                                placeholder="স্থায়ী গ্রাম বা পাড়ার নাম"
                                className="w-full p-2.5 bg-white border rounded-xl text-xs font-bold"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}

                  {/* STEP 6: SECONDARY PHONE & EMAIL CARD */}
                  {currentStep === 6 && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-gradient-to-b from-red-50/40 to-white p-5 rounded-3xl border border-red-100 shadow-sm space-y-4">
                      <div className="flex items-center gap-2.5 text-red-600 font-black text-sm">
                        <div className="w-8 h-8 rounded-xl bg-red-100 flex items-center justify-center text-red-600">৬</div>
                        <span>বিকল্প যোগাযোগ ও ইমেইল (ঐচ্ছিক)</span>
                      </div>
                      <div className="space-y-3">
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-gray-600">বিকল্প মোবাইল নম্বর (ঐচ্ছিক)</label>
                          <input
                            type="tel"
                            value={secondaryPhone}
                            onChange={(e) => setSecondaryPhone(e.target.value)}
                            placeholder="যেমন: 01812345678"
                            className="w-full px-3.5 py-3 bg-white border border-gray-200 rounded-2xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-500 shadow-inner"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-gray-600">ইমেইল ঠিকানা (ঐচ্ছিক)</label>
                          <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="যেমন: example@gmail.com"
                            className="w-full px-3.5 py-3 bg-white border border-gray-200 rounded-2xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-500 shadow-inner"
                          />
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* STEP 7: SOCIAL LINKS CARD */}
                  {currentStep === 7 && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-gradient-to-b from-red-50/40 to-white p-5 rounded-3xl border border-red-100 shadow-sm space-y-4">
                      <div className="flex items-center gap-2.5 text-red-600 font-black text-sm">
                        <div className="w-8 h-8 rounded-xl bg-red-100 flex items-center justify-center text-red-600">৭</div>
                        <span>সামাজিক যোগাযোগ মাধ্যম (ঐচ্ছিক)</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-gray-600">হোয়াটসঅ্যাপ নম্বর</label>
                          <input
                            type="tel"
                            value={whatsapp}
                            onChange={(e) => setWhatsapp(e.target.value)}
                            placeholder="যেমন: 01712345678"
                            className="w-full px-3.5 py-3 bg-white border border-gray-200 rounded-2xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-500 shadow-inner"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-gray-600">ইমু নম্বর</label>
                          <input
                            type="tel"
                            value={imo}
                            onChange={(e) => setImo(e.target.value)}
                            placeholder="যেমন: 01712345678"
                            className="w-full px-3.5 py-3 bg-white border border-gray-200 rounded-2xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-500 shadow-inner"
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-gray-600">ফেসবুক প্রোফাইল লিংক</label>
                        <input
                          type="url"
                          value={facebookURL}
                          onChange={(e) => setFacebookURL(e.target.value)}
                          placeholder="যেমন: https://facebook.com/yourprofile"
                          className="w-full px-3.5 py-3 bg-white border border-gray-200 rounded-2xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-500 shadow-inner"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-gray-600">ইনস্টাগ্রাম প্রোফাইল লিংক</label>
                        <input
                          type="url"
                          value={instagramURL}
                          onChange={(e) => setInstagramURL(e.target.value)}
                          placeholder="যেমন: https://instagram.com/yourprofile"
                          className="w-full px-3.5 py-3 bg-white border border-gray-200 rounded-2xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-500 shadow-inner"
                        />
                      </div>
                    </motion.div>
                  )}

                  {/* STEP 8: PHOTO & COVER CARD */}
                  {currentStep === 8 && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-gradient-to-b from-red-50/40 to-white p-5 rounded-3xl border border-red-100 shadow-sm space-y-4">
                      <div className="flex items-center gap-2.5 text-red-600 font-black text-sm">
                        <div className="w-8 h-8 rounded-xl bg-red-100 flex items-center justify-center text-red-600">৮</div>
                        <span>প্রোফাইল ছবি ও অবতার (ঐচ্ছিক)</span>
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-gray-700 block">প্রি-সেট অবতার বেছে নিন:</label>
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                          {PRESETS_AVATARS.map((av) => (
                            <button
                              type="button"
                              key={av.id}
                              onClick={() => setPhotoURL(av.url)}
                              className={`p-2 rounded-2xl border flex flex-col items-center gap-1 transition-all ${
                                photoURL === av.url ? 'border-red-500 bg-red-50 shadow-sm ring-2 ring-red-300' : 'border-gray-200 hover:border-red-200 bg-white'
                              }`}
                            >
                              <img src={av.url} alt={av.label} className="w-10 h-10 rounded-full bg-gray-50 object-cover" />
                              <span className="text-[9px] font-black text-gray-600 truncate max-w-full">{av.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-2 border-t border-gray-100">
                        <label className="text-xs font-bold text-gray-600">অথবা ছবি আপলোড করুন / লিংক দিন</label>
                        <input
                          type="url"
                          value={photoURL}
                          onChange={(e) => setPhotoURL(e.target.value)}
                          placeholder="https://example.com/photo.jpg"
                          className="w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-2xl text-xs font-bold text-gray-800 shadow-inner"
                        />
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
                                  setPhotoURL(compressed);
                                } catch (err) {
                                  setPhotoURL(reader.result as string);
                                }
                              };
                              reader.readAsDataURL(file);
                            }
                          }}
                          className="w-full p-2 border border-gray-200 rounded-2xl text-xs bg-white mt-1"
                        />
                      </div>
                    </motion.div>
                  )}

                  {/* STEP 9: DONATION DATE, USERNAME & MAP CARD */}
                  {currentStep === 9 && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-gradient-to-b from-red-50/40 to-white p-5 rounded-3xl border border-red-100 shadow-sm space-y-4">
                      <div className="flex items-center gap-2.5 text-red-600 font-black text-sm">
                        <div className="w-8 h-8 rounded-xl bg-red-100 flex items-center justify-center text-red-600">৯</div>
                        <span>সর্বশেষ রক্তদান, ইউজারনেম ও ম্যাপ পিন (ঐচ্ছিক)</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-gray-600">সর্বশেষ রক্তদানের তারিখ</label>
                          <input
                            type="date"
                            value={lastDonationDate}
                            onChange={(e) => setLastDonationDate(e.target.value)}
                            className="w-full px-3.5 py-3 bg-white border border-gray-200 rounded-2xl text-xs font-bold text-gray-800 shadow-inner"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-gray-600">ইউনিক ইউজারনেম</label>
                          <input
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                            placeholder="যেমন: mamun99"
                            className="w-full px-3.5 py-3 bg-white border border-gray-200 rounded-2xl text-xs font-bold text-gray-800 shadow-inner"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-1">
                        <label className="text-xs font-bold text-gray-700">ম্যাপে আপনার লোকেশন পিন করুন</label>
                        <div className="h-44 w-full rounded-2xl overflow-hidden border border-gray-200 shadow-inner">
                          <LocationPickerMap value={location} onChange={setLocation} />
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* Error Notification */}
                  {error && (
                    <div id="setup-error-banner" className="p-3 bg-red-50 border border-red-200 rounded-2xl text-xs font-bold text-red-600 flex items-center gap-2 animate-pulse">
                      <AlertCircle size={16} className="shrink-0 text-red-600" />
                      <span>{error}</span>
                    </div>
                  )}

                  {/* Step Navigation Buttons */}
                  <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
                    {currentStep > 1 ? (
                      <button
                        type="button"
                        onClick={handlePrevStep}
                        className="px-5 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-2xl transition-all flex items-center gap-1.5"
                      >
                        <ArrowLeft size={16} />
                        <span>পূর্ববর্তী</span>
                      </button>
                    ) : (
                      <span className="text-[11px] font-bold text-gray-400">* রক্তের গ্রুপ নির্বাচন বাধ্যতামূলক</span>
                    )}

                    {currentStep < 9 ? (
                      <button
                        type="button"
                        onClick={handleNextStep}
                        className="px-6 py-3 bg-red-600 hover:bg-red-700 active:scale-95 text-white font-black text-xs sm:text-sm rounded-2xl shadow-lg shadow-red-200 transition-all flex items-center gap-1.5 ml-auto"
                      >
                        <span>পরবর্তী ধাপ</span>
                        <ArrowRight size={16} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSubmitProfile}
                        disabled={loading}
                        className="px-7 py-3.5 bg-red-600 hover:bg-red-700 active:scale-95 text-white font-black text-xs sm:text-sm rounded-2xl shadow-xl shadow-red-200 transition-all flex items-center gap-2 ml-auto cursor-pointer disabled:opacity-50"
                      >
                        {loading ? (
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <>
                            <CheckCircle2 size={18} />
                            <span>তথ্য সাবমিট করুন</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </motion.div>
    </div>
  );
}

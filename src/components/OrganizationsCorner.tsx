import React, { useState, useEffect, useMemo } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  limit,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  ArrowLeft,
  Building2,
  Plus,
  Search,
  Phone,
  MapPin,
  Facebook,
  Users,
  X,
  Upload,
  CheckCircle2,
  Clock,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import { db, OperationType, handleFirestoreError } from '@/src/lib/firebase';
import { VolunteerOrganization, Donor } from '@/src/types';
import { compressImage } from '@/src/lib/imageUtils';

interface OrganizationsCornerProps {
  user: any;
  profile: Donor | null;
  isAdmin: boolean;
  onBack: () => void;
  onRequireSignIn: () => void;
}

export function normalizeSafeUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^javascript:/i.test(trimmed) || /^data:/i.test(trimmed)) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed.slice(0, 500);
  return `https://${trimmed}`.slice(0, 500);
}

function makeOrgId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `org_${Date.now()}_${rand}`;
}

export const OrganizationsCorner: React.FC<OrganizationsCornerProps> = ({
  user,
  profile,
  isAdmin,
  onBack,
  onRequireSignIn,
}) => {
  const [approvedOrgs, setApprovedOrgs] = useState<VolunteerOrganization[]>([]);
  const [mySubmissions, setMySubmissions] = useState<VolunteerOrganization[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [logoURL, setLogoURL] = useState('');
  const [facebookPageURL, setFacebookPageURL] = useState('');
  const [facebookGroupURL, setFacebookGroupURL] = useState('');
  const [phone, setPhone] = useState('');
  const [officeAddress, setOfficeAddress] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);

  // Publicly readable approved organizations
  useEffect(() => {
    const q = query(
      collection(db, 'organizations'),
      where('status', '==', 'approved'),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<VolunteerOrganization, 'id'>),
        }));
        list.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'bn'));
        setApprovedOrgs(list);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'organizations');
      }
    );
    return () => unsub();
  }, []);

  // Submitter's own pending/rejected submissions
  useEffect(() => {
    if (!user?.uid) {
      setMySubmissions([]);
      return;
    }
    const q = query(
      collection(db, 'organizations'),
      where('submittedByUid', '==', user.uid),
      limit(25)
    );
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<VolunteerOrganization, 'id'>),
          }))
          .filter((o) => o.status !== 'approved');
        setMySubmissions(list);
      },
      (error) => {
        console.warn('Error fetching own organization submissions:', error);
      }
    );
    return () => unsub();
  }, [user?.uid]);

  const filteredOrgs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return approvedOrgs;
    return approvedOrgs.filter(
      (org) =>
        (org.name || '').toLowerCase().includes(q) ||
        (org.officeAddress || '').toLowerCase().includes(q) ||
        (org.phone || '').toLowerCase().includes(q)
    );
  }, [approvedOrgs, searchTerm]);

  const resetForm = () => {
    setName('');
    setLogoURL('');
    setFacebookPageURL('');
    setFacebookGroupURL('');
    setPhone('');
    setOfficeAddress('');
  };

  const handleOpenAddModal = () => {
    if (!user) {
      onRequireSignIn();
      return;
    }
    setFeedback(null);
    setShowAddModal(true);
  };

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        try {
          const dataUrl = reader.result as string;
          const compressed = await compressImage(dataUrl, 200, 200, 0.65);
          if (compressed.length <= 240000) {
            setLogoURL(compressed);
          } else {
            setFeedback({ type: 'error', text: 'লোগো ফাইলটি অনেক বড়। অনুগ্রহ করে ছোট ছবি বা ইমেজ লিংক দিন।' });
          }
        } catch {
          setFeedback({ type: 'error', text: 'লোগো প্রসেস করা যায়নি। অন্য ছবি চেষ্টা করুন।' });
        } finally {
          setUploadingLogo(false);
        }
      };
      reader.readAsDataURL(file);
    } catch {
      setUploadingLogo(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireSignIn();
      return;
    }

    const cleanName = name.trim().slice(0, 200);
    if (!cleanName) {
      setFeedback({ type: 'error', text: 'অনুগ্রহ করে সংগঠনের নাম লিখুন।' });
      return;
    }

    const cleanLogo = logoURL.trim().slice(0, 250000);
    const cleanFbPage = normalizeSafeUrl(facebookPageURL);
    const cleanFbGroup = normalizeSafeUrl(facebookGroupURL);
    const cleanPhone = phone.trim().slice(0, 50);
    const cleanAddress = officeAddress.trim().slice(0, 400);

    setSubmitting(true);
    setFeedback(null);
    try {
      const orgId = makeOrgId();
      const payload = {
        name: cleanName,
        logoURL: cleanLogo,
        facebookPageURL: cleanFbPage,
        facebookGroupURL: cleanFbGroup,
        phone: cleanPhone,
        officeAddress: cleanAddress,
        status: isAdmin ? 'approved' : 'pending',
        submittedByUid: user.uid,
        submittedByName: (profile?.name || user.displayName || 'ব্যবহারকারী').slice(0, 200),
        createdAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'organizations', orgId), payload);
      resetForm();
      setShowAddModal(false);
      setFeedback({
        type: 'success',
        text: isAdmin
          ? 'সংগঠনটি সরাসরি প্রকাশিত হয়েছে।'
          : 'ধন্যবাদ! আপনার সংগঠনের তথ্য জমা হয়েছে। অ্যাডমিন অ্যাপ্রুভ করলে তালিকায় প্রকাশিত হবে।',
      });
    } catch (error) {
      console.error('Error adding organization:', error);
      setFeedback({
        type: 'error',
        text: 'তথ্য জমা দেওয়া যায়নি। ইন্টারনেট সংযোগ চেক করে আবার চেষ্টা করুন।',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Header Banner */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-xs p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-2xl bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200 transition-colors shrink-0"
              aria-label="ফিরে যান"
            >
              <ArrowLeft size={18} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-black text-gray-900 leading-tight">
                  স্বেচ্ছাসেবী সংগঠন কর্নার
                </h2>
                <span className="text-[10px] font-black text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-full">
                  {approvedOrgs.length} টি
                </span>
              </div>
              <p className="text-xs font-bold text-gray-500 mt-1">
                মুক্তাগাছা উপজেলার স্বেচ্ছাসেবী সংগঠনসমূহের তালিকা। নতুন সংগঠন যোগ করলে অ্যাডমিন অনুমোদনের পর প্রকাশিত হবে।
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="সংগঠনের নাম বা ঠিকানা দিয়ে খুঁজুন..."
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-2xl text-xs sm:text-sm font-bold text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-100 focus:bg-white transition-all"
            />
          </div>
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm active:scale-95 transition-all shrink-0"
          >
            <Plus size={16} />
            <span>সংগঠন যোগ করুন</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border flex items-start gap-2.5 text-xs font-bold ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-emerald-600" />
          ) : (
            <AlertCircle size={16} className="shrink-0 mt-0.5 text-red-600" />
          )}
          <span className="flex-1">{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-current opacity-70 hover:opacity-100"
            aria-label="বন্ধ করুন"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* User's own pending / rejected submissions */}
      {mySubmissions.length > 0 && (
        <div className="bg-amber-50/70 border border-amber-200/80 rounded-3xl p-4 space-y-2.5">
          <p className="text-xs font-black text-amber-900 flex items-center gap-1.5">
            <Clock size={14} className="text-amber-600" />
            আপনার জমা দেওয়া আবেদন ({mySubmissions.length})
          </p>
          <div className="space-y-2">
            {mySubmissions.map((org) => (
              <div
                key={org.id}
                className="bg-white rounded-2xl p-3 border border-amber-100 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-100 overflow-hidden flex items-center justify-center shrink-0">
                    {org.logoURL ? (
                      <img src={org.logoURL} alt={org.name} className="w-full h-full object-cover" />
                    ) : (
                      <Building2 size={18} className="text-amber-600" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-black text-gray-900 truncate">{org.name}</p>
                    {org.officeAddress && (
                      <p className="text-[10px] font-bold text-gray-500 truncate">{org.officeAddress}</p>
                    )}
                  </div>
                </div>
                <span
                  className={`text-[10px] font-black px-2.5 py-1 rounded-full shrink-0 ${
                    org.status === 'pending'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-red-100 text-red-700'
                  }`}
                >
                  {org.status === 'pending' ? 'অপেক্ষমান' : 'বাতিল'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Approved Organizations List */}
      {loading ? (
        <div className="bg-white rounded-3xl border border-gray-100 p-10 text-center space-y-2">
          <div className="w-7 h-7 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold text-gray-400">সংগঠন তালিকা লোড হচ্ছে...</p>
        </div>
      ) : filteredOrgs.length === 0 ? (
        <div className="bg-white rounded-3xl border border-gray-100 p-10 text-center space-y-3">
          <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto">
            <Building2 size={28} />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-black text-gray-800">
              {searchTerm.trim() ? 'খুঁজে পাওয়া যায়নি' : 'এখনো কোনো সংগঠন যুক্ত করা হয়নি'}
            </h3>
            <p className="text-xs font-bold text-gray-400">
              {searchTerm.trim()
                ? 'অন্য নাম বা ঠিকানা লিখে চেষ্টা করুন।'
                : 'প্রথম স্বেচ্ছাসেবী সংগঠন হিসেবে আপনার সংগঠনের তথ্য যোগ করুন!'}
            </p>
          </div>
          {!searchTerm.trim() && (
            <button
              type="button"
              onClick={handleOpenAddModal}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-xs font-black inline-flex items-center gap-1.5"
            >
              <Plus size={14} /> সংগঠন যোগ করুন
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredOrgs.map((org) => (
            <div
              key={org.id}
              className="perf-card bg-white rounded-3xl border border-gray-100 shadow-xs p-4 flex flex-col gap-3"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-emerald-50 border border-emerald-100 overflow-hidden flex items-center justify-center shrink-0">
                  {org.logoURL ? (
                    <img
                      src={org.logoURL}
                      alt={org.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <Building2 size={26} className="text-emerald-600" />
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <h3 className="text-sm sm:text-base font-black text-gray-900 leading-snug break-words">
                    {org.name}
                  </h3>
                  {org.officeAddress && (
                    <p className="text-xs font-bold text-gray-500 flex items-start gap-1.5">
                      <MapPin size={13} className="text-red-500 shrink-0 mt-0.5" />
                      <span className="break-words">{org.officeAddress}</span>
                    </p>
                  )}
                  {org.phone && (
                    <p className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
                      <Phone size={13} className="shrink-0" />
                      <a href={`tel:${org.phone}`} className="hover:underline">
                        {org.phone}
                      </a>
                    </p>
                  )}
                </div>
              </div>

              {(org.phone || org.facebookPageURL || org.facebookGroupURL) && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100">
                  {org.phone && (
                    <a
                      href={`tel:${org.phone}`}
                      className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-100 text-xs font-black inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Phone size={13} /> কল করুন
                    </a>
                  )}
                  {org.facebookPageURL && (
                    <a
                      href={normalizeSafeUrl(org.facebookPageURL)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1877F2] border border-blue-100 text-xs font-black inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Facebook size={13} /> ফেসবুক পেজ
                      <ExternalLink size={11} className="opacity-70" />
                    </a>
                  )}
                  {org.facebookGroupURL && (
                    <a
                      href={normalizeSafeUrl(org.facebookGroupURL)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-100 text-xs font-black inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Users size={13} /> ফেসবুক গ্রুপ
                      <ExternalLink size={11} className="opacity-70" />
                    </a>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add Organization Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-[120] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between bg-emerald-600 text-white shrink-0">
              <div className="flex items-center gap-2">
                <Building2 size={20} />
                <h3 className="text-base font-black">নতুন স্বেচ্ছাসেবী সংগঠন যোগ করুন</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-full hover:bg-white/20 transition-colors"
                aria-label="বন্ধ করুন"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-3.5 overflow-y-auto flex-1">
              {!isAdmin && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 text-[11px] font-bold text-amber-800 flex items-start gap-2">
                  <Clock size={14} className="shrink-0 mt-0.5 text-amber-600" />
                  <span>
                    আপনি তথ্য জমা দেওয়ার পর অ্যাডমিন প্যানেল থেকে যাচাই করে অ্যাপ্রুভ করলে এটি তালিকায় প্রকাশিত হবে।
                  </span>
                </div>
              )}

              <div>
                <label className="text-xs font-black text-gray-700 block mb-1">
                  সংগঠনের নাম <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="যেমন: মুক্তাগাছা স্বেচ্ছাসেবী ফাউন্ডেশন"
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-200 focus:bg-white"
                />
              </div>

              <div>
                <label className="text-xs font-black text-gray-700 block mb-1">
                  লোগো (ছবি আপলোড বা লিংক)
                </label>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-gray-50 border border-gray-200 overflow-hidden flex items-center justify-center shrink-0">
                    {logoURL ? (
                      <img src={logoURL} alt="Logo Preview" className="w-full h-full object-cover" />
                    ) : (
                      <Building2 size={20} className="text-gray-300" />
                    )}
                  </div>
                  <div className="flex-1 flex flex-col gap-1.5">
                    <label className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer w-fit">
                      <Upload size={13} />
                      <span>{uploadingLogo ? 'প্রসেস হচ্ছে...' : 'লোগো আপলোড করুন'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoFileChange}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="text"
                      value={logoURL.startsWith('data:') ? '' : logoURL}
                      onChange={(e) => setLogoURL(e.target.value)}
                      placeholder="অথবা লোগোর ইমেজ লিংক দিন"
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-emerald-200 focus:bg-white"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="text-xs font-black text-gray-700 block mb-1">ফোন নাম্বার</label>
                <input
                  type="tel"
                  maxLength={50}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-200 focus:bg-white"
                />
              </div>

              <div>
                <label className="text-xs font-black text-gray-700 block mb-1">অফিসের ঠিকানা</label>
                <input
                  type="text"
                  maxLength={400}
                  value={officeAddress}
                  onChange={(e) => setOfficeAddress(e.target.value)}
                  placeholder="যেমন: মুক্তাগাছা বাজার, ময়মনসিংহ"
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-200 focus:bg-white"
                />
              </div>

              <div>
                <label className="text-xs font-black text-gray-700 block mb-1">ফেসবুক পেজ লিংক</label>
                <input
                  type="text"
                  maxLength={500}
                  value={facebookPageURL}
                  onChange={(e) => setFacebookPageURL(e.target.value)}
                  placeholder="https://facebook.com/..."
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-200 focus:bg-white"
                />
              </div>

              <div>
                <label className="text-xs font-black text-gray-700 block mb-1">ফেসবুক গ্রুপ লিংক</label>
                <input
                  type="text"
                  maxLength={500}
                  value={facebookGroupURL}
                  onChange={(e) => setFacebookGroupURL(e.target.value)}
                  placeholder="https://facebook.com/groups/..."
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-200 focus:bg-white"
                />
              </div>

              <div className="pt-2 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-2xl text-xs font-black"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={submitting || uploadingLogo}
                  className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white rounded-2xl text-xs font-black shadow-sm active:scale-95 transition-all"
                >
                  {submitting ? 'জমা হচ্ছে...' : isAdmin ? 'প্রকাশ করুন' : 'অনুমোদনের জন্য জমা দিন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrganizationsCorner;

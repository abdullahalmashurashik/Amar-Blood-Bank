import React, { useState, useEffect } from 'react';
import { X, Save, UserPlus, Contact, CheckCircle2 } from 'lucide-react';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '@/src/lib/firebase';
import { Donor } from '@/src/types';
import { LOCATIONS, UPAZILAS, UNIONS, MUKTAGACHA_DATA } from '@/src/constants';
import { isBengaliName } from '@/src/utils/profile';
import { selectMultipleContacts } from '@/src/utils/contactPicker';
import ContactPickerModal, { PhoneContact } from '@/src/components/ContactPickerModal';
import { AnimatePresence } from 'motion/react';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

interface AdminDonorFormModalProps {
  mode: 'add' | 'edit';
  initialDonor?: Partial<Donor> | null;
  onClose: () => void;
  onSaved: (donor: Donor, mode: 'add' | 'edit') => void;
}

const EMPTY_FORM: Partial<Donor> = {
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
};

const AdminDonorFormModal: React.FC<AdminDonorFormModalProps> = ({
  mode,
  initialDonor,
  onClose,
  onSaved,
}) => {
  const [formData, setFormData] = useState<Partial<Donor>>(() =>
    mode === 'edit' && initialDonor ? { ...EMPTY_FORM, ...initialDonor } : { ...EMPTY_FORM }
  );
  const [customUnionMode, setCustomUnionMode] = useState(false);
  const [customAreaMode, setCustomAreaMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [pickedContacts, setPickedContacts] = useState<PhoneContact[]>([]);
  const [showContactPicker, setShowContactPicker] = useState(false);

  useEffect(() => {
    if (mode === 'edit' && initialDonor) {
      setFormData({ ...EMPTY_FORM, ...initialDonor });
      const u = initialDonor.upazila || '';
      const un = initialDonor.union || '';
      const ar = initialDonor.area || '';
      setCustomUnionMode(Boolean(u && UNIONS[u] && un && !UNIONS[u].includes(un)));
      setCustomAreaMode(
        Boolean(
          u === 'মুক্তাগাছা' &&
            un &&
            MUKTAGACHA_DATA[un as keyof typeof MUKTAGACHA_DATA] &&
            ar &&
            !MUKTAGACHA_DATA[un as keyof typeof MUKTAGACHA_DATA].includes(ar)
        )
      );
    } else {
      setFormData({ ...EMPTY_FORM });
      setCustomUnionMode(false);
      setCustomAreaMode(false);
    }
    setErrorMsg('');
    setSavedBanner(false);
  }, [mode, initialDonor]);

  const updateField = <K extends keyof Donor>(key: K, value: Donor[K]) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const handlePickContacts = async () => {
    const contacts = await selectMultipleContacts();
    if (contacts && contacts.length > 0) {
      if (contacts.length === 1) {
        setFormData(prev => ({
          ...prev,
          name: contacts[0].name || prev.name,
          phone: contacts[0].phone || prev.phone,
          photoURL: contacts[0].icon || prev.photoURL,
        }));
      } else {
        setPickedContacts(contacts);
        setShowContactPicker(true);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const trimmedName = formData.name?.trim() || '';
    if (trimmedName !== '' && !isBengaliName(trimmedName)) {
      setErrorMsg('অনুগ্রহ করে রক্তদাতার নাম শুধুমাত্র বাংলায় লিখুন');
      return;
    }

    setErrorMsg('');
    setSaving(true);

    try {
      let locationType: 'city_corporation' | 'union' | undefined;
      if (formData.upazila === 'ময়মনসিংহ সদর' && formData.union === 'ময়মনসিংহ সিটি কর্পোরেশন') {
        locationType = 'city_corporation';
      } else if (formData.upazila === 'ময়মনসিংহ সদর') {
        locationType = 'union';
      }

      if (mode === 'add') {
        const generatedUid = 'admin_' + Date.now().toString();
        const dataToSave: Donor = {
          name: trimmedName || 'অজ্ঞাত সদস্য',
          phone: formData.phone?.trim() || '',
          secondaryPhone: formData.secondaryPhone?.trim() || '',
          whatsapp: formData.whatsapp?.trim() || '',
          imo: formData.imo?.trim() || '',
          email: formData.email?.trim() || '',
          facebookURL: formData.facebookURL?.trim() || '',
          photoURL: formData.photoURL?.trim() || '',
          coverURL: formData.coverURL?.trim() || '',
          bloodGroup: formData.bloodGroup || '',
          division: formData.division || '',
          district: formData.district || '',
          upazila: formData.upazila || '',
          union: formData.union?.trim() || '',
          area: formData.area?.trim() || '',
          lastDonationDate: formData.lastDonationDate || '',
          locationType,
          uid: generatedUid,
          donationHistory: formData.lastDonationDate ? [formData.lastDonationDate] : [],
          isProfileComplete: true,
          createdAt: new Date().toISOString(),
          referralCount: 0,
          verificationStatus: 'none',
          donationCount: formData.lastDonationDate ? 1 : 0,
        };

        await setDoc(doc(db, 'donors', generatedUid), {
          ...dataToSave,
          locationType: locationType || '',
        });

        setSavedBanner(true);
        onSaved({ ...dataToSave, id: generatedUid }, 'add');
        setTimeout(() => {
          onClose();
        }, 400);
      } else if (initialDonor?.uid) {
        const targetUid = initialDonor.uid;
        const patch: Partial<Donor> & { locationType: string | null } = {
          name: trimmedName || initialDonor.name || 'অজ্ঞাত সদস্য',
          phone: formData.phone?.trim() || '',
          secondaryPhone: formData.secondaryPhone?.trim() || '',
          whatsapp: formData.whatsapp?.trim() || '',
          imo: formData.imo?.trim() || '',
          email: formData.email?.trim() || '',
          facebookURL: formData.facebookURL?.trim() || '',
          photoURL: formData.photoURL?.trim() || '',
          coverURL: formData.coverURL?.trim() || '',
          bloodGroup: formData.bloodGroup || '',
          division: formData.division || '',
          district: formData.district || '',
          upazila: formData.upazila || '',
          union: formData.union?.trim() || '',
          area: formData.area?.trim() || '',
          lastDonationDate: formData.lastDonationDate || '',
          locationType: locationType || null,
        };

        await updateDoc(doc(db, 'donors', targetUid), patch);
        setSavedBanner(true);
        onSaved({ ...(initialDonor as Donor), ...patch, locationType, uid: targetUid }, 'edit');
        setTimeout(() => {
          onClose();
        }, 400);
      }
    } catch (err: any) {
      console.error('Error saving donor from admin:', err);
      setErrorMsg('সংরক্ষণ করতে ব্যর্থ: ' + (err?.message || 'Unknown error'));
    } finally {
      setSaving(false);
    }
  };

  const unionOptions = formData.upazila ? UNIONS[formData.upazila] : undefined;
  const areaOptions =
    formData.upazila === 'মুক্তাগাছা' && formData.union
      ? MUKTAGACHA_DATA[formData.union as keyof typeof MUKTAGACHA_DATA]
      : undefined;

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs">
      <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl border border-gray-100 overflow-hidden box-border">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
              <UserPlus size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-gray-900 text-sm sm:text-base truncate">
                {mode === 'add' ? 'নতুন রক্তদাতা যোগ করুন' : 'রক্তদাতার তথ্য এডিট করুন'}
              </h3>
              <p className="text-[10px] font-bold text-gray-400">
                {mode === 'add' ? 'এডমিন প্যানেল থেকে সরাসরি যুক্ত করুন' : formData.name || ''}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {mode === 'add' && (
              <button
                type="button"
                onClick={handlePickContacts}
                className="text-[11px] bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-xl font-black flex items-center gap-1.5 transition-colors"
              >
                <Contact size={14} /> <span className="hidden sm:inline">ফোন বুক</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors"
              aria-label="বন্ধ করুন"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4 flex-1">
          {errorMsg && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-2.5 rounded-2xl text-xs font-bold">
              {errorMsg}
            </div>
          )}
          {savedBanner && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2">
              <CheckCircle2 size={16} />
              {mode === 'add' ? 'নতুন রক্তদাতা সফলভাবে যোগ করা হয়েছে!' : 'তথ্য সফলভাবে আপডেট করা হয়েছে!'}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-black text-gray-600 mb-1">রক্তদাতার নাম (বাংলায়)</label>
              <input
                type="text"
                value={formData.name || ''}
                onChange={e => updateField('name', e.target.value)}
                placeholder="যেমন: মোহাম্মদ আব্দুল্লাহ"
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-gray-600 mb-1">রক্তের গ্রুপ</label>
              <select
                value={formData.bloodGroup || ''}
                onChange={e => updateField('bloodGroup', e.target.value)}
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
              >
                <option value="">নির্বাচন করুন</option>
                {BLOOD_GROUPS.map(bg => (
                  <option key={bg} value={bg}>{bg}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-black text-gray-600 mb-1">ফোন নম্বর</label>
              <input
                type="tel"
                value={formData.phone || ''}
                onChange={e => updateField('phone', e.target.value)}
                placeholder="017xxxxxxxx"
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-gray-600 mb-1">বিকল্প ফোন</label>
              <input
                type="tel"
                value={formData.secondaryPhone || ''}
                onChange={e => updateField('secondaryPhone', e.target.value)}
                placeholder="বিকল্প নম্বর"
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-gray-600 mb-1">হোয়াটসঅ্যাপ নম্বর</label>
              <input
                type="tel"
                value={formData.whatsapp || ''}
                onChange={e => updateField('whatsapp', e.target.value)}
                placeholder="হোয়াটসঅ্যাপ নম্বর"
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-gray-600 mb-1">ইমু নম্বর</label>
              <input
                type="tel"
                value={formData.imo || ''}
                onChange={e => updateField('imo', e.target.value)}
                placeholder="ইমু নম্বর"
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-gray-600 mb-1">ইমেইল</label>
              <input
                type="email"
                value={formData.email || ''}
                onChange={e => updateField('email', e.target.value)}
                placeholder="email@example.com"
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-gray-600 mb-1">সর্বশেষ রক্তদানের তারিখ</label>
              <input
                type="date"
                value={formData.lastDonationDate || ''}
                onChange={e => updateField('lastDonationDate', e.target.value)}
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-black text-gray-600 mb-1">ফেসবুক প্রোফাইল লিংক</label>
              <input
                type="text"
                value={formData.facebookURL || ''}
                onChange={e => updateField('facebookURL', e.target.value)}
                placeholder="https://facebook.com/..."
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
              />
            </div>

            {/* Cascading Address Fields */}
            <div>
              <label className="block text-[11px] font-black text-gray-600 mb-1">বিভাগ</label>
              <select
                value={formData.division || ''}
                onChange={e => {
                  setCustomUnionMode(false);
                  setCustomAreaMode(false);
                  setFormData(prev => ({
                    ...prev,
                    division: e.target.value,
                    district: '',
                    upazila: '',
                    union: '',
                    area: '',
                  }));
                }}
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
              >
                <option value="">বিভাগ নির্বাচন করুন</option>
                {Object.keys(LOCATIONS).map(div => (
                  <option key={div} value={div}>{div}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-black text-gray-600 mb-1">জেলা</label>
              <select
                value={formData.district || ''}
                onChange={e => {
                  setCustomUnionMode(false);
                  setCustomAreaMode(false);
                  setFormData(prev => ({
                    ...prev,
                    district: e.target.value,
                    upazila: '',
                    union: '',
                    area: '',
                  }));
                }}
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
              >
                <option value="">জেলা নির্বাচন করুন</option>
                {formData.division &&
                  LOCATIONS[formData.division as keyof typeof LOCATIONS]?.map(dist => (
                    <option key={dist} value={dist}>{dist}</option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-black text-gray-600 mb-1">উপজেলা</label>
              <select
                value={formData.upazila || ''}
                onChange={e => {
                  setCustomUnionMode(false);
                  setCustomAreaMode(false);
                  setFormData(prev => ({
                    ...prev,
                    upazila: e.target.value,
                    union: '',
                    area: '',
                  }));
                }}
                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
              >
                <option value="">উপজেলা নির্বাচন করুন</option>
                {formData.district &&
                  UPAZILAS[formData.district]?.map(upa => (
                    <option key={upa} value={upa}>{upa}</option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-black text-gray-600 mb-1">ইউনিয়ন / পৌরসভা</label>
              {unionOptions && !customUnionMode ? (
                <select
                  value={unionOptions.includes(formData.union || '') ? formData.union || '' : ''}
                  onChange={e => {
                    if (e.target.value === '__custom__') {
                      setCustomUnionMode(true);
                      updateField('union', '');
                      updateField('area', '');
                    } else {
                      setCustomAreaMode(false);
                      setFormData(prev => ({ ...prev, union: e.target.value, area: '' }));
                    }
                  }}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
                >
                  <option value="">ইউনিয়ন নির্বাচন করুন</option>
                  {unionOptions.map(uni => (
                    <option key={uni} value={uni}>{uni}</option>
                  ))}
                  <option value="__custom__">অন্যান্য (নিজে লিখুন)</option>
                </select>
              ) : (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={formData.union || ''}
                    onChange={e => updateField('union', e.target.value)}
                    placeholder="ইউনিয়ন বা এলাকা লিখুন"
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
                  />
                  {unionOptions && (
                    <button
                      type="button"
                      onClick={() => setCustomUnionMode(false)}
                      className="px-2.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-xl text-[10px] font-black shrink-0"
                    >
                      তালিকা
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-black text-gray-600 mb-1">এলাকা / গ্রাম / পাড়া</label>
              {areaOptions && !customAreaMode ? (
                <select
                  value={areaOptions.includes(formData.area || '') ? formData.area || '' : ''}
                  onChange={e => {
                    if (e.target.value === '__custom__') {
                      setCustomAreaMode(true);
                      updateField('area', '');
                    } else {
                      updateField('area', e.target.value);
                    }
                  }}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
                >
                  <option value="">এলাকা নির্বাচন করুন</option>
                  {areaOptions.map(ar => (
                    <option key={ar} value={ar}>{ar}</option>
                  ))}
                  <option value="__custom__">অন্যান্য (নিজে লিখুন)</option>
                </select>
              ) : (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={formData.area || ''}
                    onChange={e => updateField('area', e.target.value)}
                    placeholder="এলাকা বা গ্রামের নাম লিখুন"
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100 box-border"
                  />
                  {areaOptions && (
                    <button
                      type="button"
                      onClick={() => setCustomAreaMode(false)}
                      className="px-2.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-xl text-[10px] font-black shrink-0"
                    >
                      তালিকা
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-2xl text-xs font-black transition-colors"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-3 bg-red-600 hover:bg-red-700 disabled:bg-red-400 text-white rounded-2xl text-xs font-black shadow-lg shadow-red-100 transition-colors flex items-center justify-center gap-2"
            >
              <Save size={15} />
              <span>{saving ? 'সংরক্ষণ হচ্ছে...' : mode === 'add' ? 'রক্তদাতা যুক্ত করুন' : 'পরিবর্তন সেভ করুন'}</span>
            </button>
          </div>
        </form>
      </div>

      <AnimatePresence>
        {showContactPicker && (
          <ContactPickerModal
            contacts={pickedContacts}
            onClose={() => setShowContactPicker(false)}
            onSelect={contact => {
              setFormData(prev => ({
                ...prev,
                name: contact.name || prev.name,
                phone: contact.phone || prev.phone,
                photoURL: contact.icon || prev.photoURL,
              }));
              setShowContactPicker(false);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default React.memo(AdminDonorFormModal);

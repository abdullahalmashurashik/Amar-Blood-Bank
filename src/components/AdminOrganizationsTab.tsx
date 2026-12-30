import React, { useState, useMemo } from 'react';
import {
  doc,
  updateDoc,
  deleteDoc,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  Building2,
  CheckCircle2,
  XCircle,
  Trash2,
  Edit2,
  Plus,
  Phone,
  MapPin,
  Facebook,
  Users,
  Search,
  X,
  Upload,
  Save,
} from 'lucide-react';
import { db } from '@/src/lib/firebase';
import { VolunteerOrganization, Admin } from '@/src/types';
import { compressImage } from '@/src/lib/imageUtils';
import { normalizeSafeUrl } from './OrganizationsCorner';

interface AdminOrganizationsTabProps {
  organizations: VolunteerOrganization[];
  currentAdmin: Admin;
}

export const AdminOrganizationsTab: React.FC<AdminOrganizationsTabProps> = ({
  organizations,
  currentAdmin,
}) => {
  const [statusFilter, setStatusFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingOrg, setEditingOrg] = useState<VolunteerOrganization | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Form state for add/edit modal
  const [name, setName] = useState('');
  const [logoURL, setLogoURL] = useState('');
  const [facebookPageURL, setFacebookPageURL] = useState('');
  const [facebookGroupURL, setFacebookGroupURL] = useState('');
  const [phone, setPhone] = useState('');
  const [officeAddress, setOfficeAddress] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const counts = useMemo(
    () => ({
      pending: organizations.filter((o) => o.status === 'pending').length,
      approved: organizations.filter((o) => o.status === 'approved').length,
      rejected: organizations.filter((o) => o.status === 'rejected').length,
      all: organizations.length,
    }),
    [organizations]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return organizations.filter((org) => {
      if (statusFilter !== 'all' && org.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (org.name || '').toLowerCase().includes(q) ||
        (org.officeAddress || '').toLowerCase().includes(q) ||
        (org.phone || '').toLowerCase().includes(q) ||
        (org.submittedByName || '').toLowerCase().includes(q)
      );
    });
  }, [organizations, statusFilter, search]);

  const openAdd = () => {
    setEditingOrg(null);
    setName('');
    setLogoURL('');
    setFacebookPageURL('');
    setFacebookGroupURL('');
    setPhone('');
    setOfficeAddress('');
    setShowAddModal(true);
  };

  const openEdit = (org: VolunteerOrganization) => {
    setEditingOrg(org);
    setName(org.name || '');
    setLogoURL(org.logoURL || '');
    setFacebookPageURL(org.facebookPageURL || '');
    setFacebookGroupURL(org.facebookGroupURL || '');
    setPhone(org.phone || '');
    setOfficeAddress(org.officeAddress || '');
    setShowAddModal(true);
  };

  const handleStatusChange = async (org: VolunteerOrganization, status: 'approved' | 'rejected') => {
    if (!org.id) return;
    setBusyId(org.id);
    try {
      await updateDoc(doc(db, 'organizations', org.id), {
        status,
        reviewedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Error updating organization status:', err);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (org: VolunteerOrganization) => {
    if (!org.id) return;
    if (!window.confirm(`"${org.name}" সংগঠনটি মুছে ফেলতে চান?`)) return;
    setBusyId(org.id);
    try {
      await deleteDoc(doc(db, 'organizations', org.id));
    } catch (err) {
      console.error('Error deleting organization:', err);
    } finally {
      setBusyId(null);
    }
  };

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        try {
          const compressed = await compressImage(reader.result as string, 200, 200, 0.65);
          if (compressed.length <= 240000) {
            setLogoURL(compressed);
          }
        } finally {
          setUploadingLogo(false);
        }
      };
      reader.readAsDataURL(file);
    } catch {
      setUploadingLogo(false);
    }
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim().slice(0, 200);
    if (!cleanName) return;
    setSaving(true);
    try {
      const fields = {
        name: cleanName,
        logoURL: logoURL.trim().slice(0, 250000),
        facebookPageURL: normalizeSafeUrl(facebookPageURL),
        facebookGroupURL: normalizeSafeUrl(facebookGroupURL),
        phone: phone.trim().slice(0, 50),
        officeAddress: officeAddress.trim().slice(0, 400),
      };

      if (editingOrg?.id) {
        await updateDoc(doc(db, 'organizations', editingOrg.id), {
          ...fields,
          reviewedAt: new Date().toISOString(),
        });
      } else {
        const rand = Math.random().toString(36).slice(2, 8);
        const orgId = `org_${Date.now()}_${rand}`;
        await setDoc(doc(db, 'organizations', orgId), {
          ...fields,
          status: 'approved',
          submittedByUid: currentAdmin.id || 'admin',
          submittedByName: (currentAdmin.name || currentAdmin.email || 'Admin').slice(0, 200),
          createdAt: serverTimestamp(),
          reviewedAt: new Date().toISOString(),
        });
      }
      setShowAddModal(false);
      setEditingOrg(null);
    } catch (err) {
      console.error('Error saving organization:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
        <div>
          <h2 className="text-xl font-black text-gray-800">স্বেচ্ছাসেবী সংগঠন ব্যবস্থাপনা</h2>
          <p className="text-xs font-bold text-gray-500 mt-0.5">
            ইউজারদের জমা দেওয়া সংগঠন যাচাই করে অ্যাপ্রুভ বা বাতিল করুন।
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 shadow-sm shrink-0"
        >
          <Plus size={15} /> সরাসরি সংগঠন যোগ করুন
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: 'pending', label: `পেন্ডিং (${counts.pending})`, active: 'bg-amber-600 text-white' },
            { key: 'approved', label: `অনুমোদিত (${counts.approved})`, active: 'bg-emerald-600 text-white' },
            { key: 'rejected', label: `বাতিল (${counts.rejected})`, active: 'bg-red-600 text-white' },
            { key: 'all', label: `সব (${counts.all})`, active: 'bg-gray-900 text-white' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-black transition-all ${
              statusFilter === tab.key
                ? tab.active
                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="সংগঠনের নাম, ঠিকানা, ফোন বা জমাদাতার নাম..."
          className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-2xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-red-100"
        />
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-3xl border border-gray-100 p-10 text-center text-gray-400 space-y-2">
          <Building2 size={32} className="mx-auto text-gray-300" />
          <p className="text-sm font-bold">এই ক্যাটাগরিতে কোনো সংগঠন নেই।</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((org) => (
            <div
              key={org.id}
              className="bg-white rounded-3xl border border-gray-100 shadow-xs p-4 space-y-3"
            >
              <div className="flex items-start gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gray-50 border border-gray-100 overflow-hidden flex items-center justify-center shrink-0">
                  {org.logoURL ? (
                    <img src={org.logoURL} alt={org.name} className="w-full h-full object-cover" />
                  ) : (
                    <Building2 size={22} className="text-emerald-600" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-black text-gray-900 break-words">{org.name}</h3>
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ${
                        org.status === 'approved'
                          ? 'bg-emerald-50 text-emerald-700'
                          : org.status === 'pending'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-red-50 text-red-700'
                      }`}
                    >
                      {org.status === 'approved' ? 'অনুমোদিত' : org.status === 'pending' ? 'পেন্ডিং' : 'বাতিল'}
                    </span>
                  </div>
                  <p className="text-[11px] font-bold text-gray-400 mt-0.5">
                    জমাদাতা: {org.submittedByName || 'অজানা'}
                  </p>
                  {org.officeAddress && (
                    <p className="text-xs font-bold text-gray-600 mt-1 flex items-center gap-1">
                      <MapPin size={12} className="text-red-500 shrink-0" />
                      <span className="break-words">{org.officeAddress}</span>
                    </p>
                  )}
                  {org.phone && (
                    <p className="text-xs font-bold text-emerald-700 mt-0.5 flex items-center gap-1">
                      <Phone size={12} className="shrink-0" />
                      <span>{org.phone}</span>
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2 mt-1.5">
                    {org.facebookPageURL && (
                      <a
                        href={normalizeSafeUrl(org.facebookPageURL)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-bold text-[#1877F2] inline-flex items-center gap-1 hover:underline"
                      >
                        <Facebook size={12} /> পেজ
                      </a>
                    )}
                    {org.facebookGroupURL && (
                      <a
                        href={normalizeSafeUrl(org.facebookGroupURL)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-bold text-indigo-600 inline-flex items-center gap-1 hover:underline"
                      >
                        <Users size={12} /> গ্রুপ
                      </a>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-100">
                {org.status !== 'approved' && (
                  <button
                    type="button"
                    disabled={busyId === org.id}
                    onClick={() => handleStatusChange(org, 'approved')}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black inline-flex items-center gap-1"
                  >
                    <CheckCircle2 size={13} /> অ্যাপ্রুভ ও পাবলিশ
                  </button>
                )}
                {org.status !== 'rejected' && (
                  <button
                    type="button"
                    disabled={busyId === org.id}
                    onClick={() => handleStatusChange(org, 'rejected')}
                    className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-black inline-flex items-center gap-1"
                  >
                    <XCircle size={13} /> বাতিল
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openEdit(org)}
                  className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-black inline-flex items-center gap-1"
                >
                  <Edit2 size={13} /> এডিট
                </button>
                <button
                  type="button"
                  disabled={busyId === org.id}
                  onClick={() => handleDelete(org)}
                  className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl text-xs font-black inline-flex items-center gap-1 ml-auto"
                >
                  <Trash2 size={13} /> মুছুন
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-[130] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-900 text-white shrink-0">
              <h3 className="text-sm font-black">
                {editingOrg ? 'সংগঠনের তথ্য এডিট করুন' : 'নতুন সংগঠন সরাসরি যোগ করুন'}
              </h3>
              <button type="button" onClick={() => setShowAddModal(false)} className="p-1 rounded-full hover:bg-white/20">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveModal} className="p-5 space-y-3 overflow-y-auto flex-1">
              <div>
                <label className="text-xs font-black text-gray-700 block mb-1">সংগঠনের নাম *</label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm font-bold"
                />
              </div>
              <div>
                <label className="text-xs font-black text-gray-700 block mb-1">লোগো</label>
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-gray-50 border border-gray-200 overflow-hidden flex items-center justify-center shrink-0">
                    {logoURL ? <img src={logoURL} alt="" className="w-full h-full object-cover" /> : <Building2 size={18} className="text-gray-300" />}
                  </div>
                  <div className="flex-1 space-y-1">
                    <label className="px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-[11px] font-black inline-flex items-center gap-1 cursor-pointer">
                      <Upload size={12} /> {uploadingLogo ? 'প্রসেস হচ্ছে...' : 'ছবি আপলোড'}
                      <input type="file" accept="image/*" onChange={handleLogoFileChange} className="hidden" />
                    </label>
                    <input
                      type="text"
                      value={logoURL.startsWith('data:') ? '' : logoURL}
                      onChange={(e) => setLogoURL(e.target.value)}
                      placeholder="অথবা লোগো লিংক"
                      className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs font-bold"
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
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm font-bold"
                />
              </div>
              <div>
                <label className="text-xs font-black text-gray-700 block mb-1">অফিসের ঠিকানা</label>
                <input
                  type="text"
                  maxLength={400}
                  value={officeAddress}
                  onChange={(e) => setOfficeAddress(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm font-bold"
                />
              </div>
              <div>
                <label className="text-xs font-black text-gray-700 block mb-1">ফেসবুক পেজ লিংক</label>
                <input
                  type="text"
                  maxLength={500}
                  value={facebookPageURL}
                  onChange={(e) => setFacebookPageURL(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm font-bold"
                />
              </div>
              <div>
                <label className="text-xs font-black text-gray-700 block mb-1">ফেসবুক গ্রুপ লিংক</label>
                <input
                  type="text"
                  maxLength={500}
                  value={facebookGroupURL}
                  onChange={(e) => setFacebookGroupURL(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm font-bold"
                />
              </div>
              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-2.5 bg-gray-100 rounded-xl text-xs font-black text-gray-700"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingLogo}
                  className="flex-1 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-black inline-flex items-center justify-center gap-1"
                >
                  <Save size={14} /> {saving ? 'সেভ হচ্ছে...' : 'সেভ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminOrganizationsTab;

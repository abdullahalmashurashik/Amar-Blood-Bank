const fs = require('fs');
let content = fs.readFileSync('src/components/AdminDashboard.tsx', 'utf8');

// Let's replace the whole donor management render block for filteredDonors
const startIndex = content.indexOf('{filteredDonors.map(donor => (');
if (startIndex !== -1) {
  // Find where filteredDonors.length === 0 starts
  const endIndex = content.indexOf('{filteredDonors.length === 0 && (');
  if (endIndex !== -1) {
    const replacement = `{filteredDonors.map(donor => (
                            <div key={donor.uid} className="relative bg-white p-3.5 sm:p-4 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-3 transition-all hover:shadow-md">
                                <div className="w-12 h-12 rounded-full border-2 border-red-100 p-0.5 bg-white shrink-0 overflow-hidden">
                                    {(() => {
                                        const photo = donor.photoURL || getFacebookPhotoURL(donor.facebookURL);
                                        return photo ? (
                                            <img src={photo} alt={donor.name} className="w-full h-full rounded-full object-cover" referrerPolicy="no-referrer" />
                                        ) : (
                                            <div className="w-full h-full rounded-full bg-red-50 flex items-center justify-center text-red-600 font-bold text-base">
                                                {(donor.name || '?').charAt(0)}
                                            </div>
                                        );
                                    })()}
                                </div>
                                <div className="min-w-0 flex-1 pr-16">
                                    <div className="flex items-center gap-1.5">
                                        <h4 className="font-black text-gray-900 text-xs sm:text-sm truncate">{donor.name || 'অজ্ঞাত'}</h4>
                                        <span className={\`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 \${donor.bloodGroup === 'A+' || donor.bloodGroup === 'O+' ? 'bg-red-50 text-red-600 border border-red-100' : 'bg-gray-50 text-gray-600 border border-gray-100'}\`}>
                                            {donor.bloodGroup}
                                        </span>
                                    </div>
                                    <p className="text-[10px] sm:text-[11px] text-gray-500 font-bold truncate mt-0.5 flex items-center gap-1">
                                        <span>📞</span> <a href={\`tel:\${donor.phone}\`} className="hover:underline text-gray-700">{donor.phone || 'নম্বর নেই'}</a>
                                    </p>
                                    <p className="text-[10px] sm:text-[11px] text-red-600 font-bold uppercase tracking-tighter truncate mt-1 flex items-center gap-1">
                                        <span>📍</span> {donor.area || 'এলাকা নেই'}, {donor.union || 'ইউনিয়ন নেই'}
                                        {(donor.upazila || donor.district) && (
                                          <>
                                            {donor.upazila && \`, \${donor.upazila}\`}
                                            {donor.district && \`, \${donor.district}\`}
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
                                        className={\`p-1.5 sm:p-2 rounded-xl transition-all \${donor.isVerified ? 'text-blue-500 hover:bg-blue-50' : 'text-gray-400 hover:text-blue-500'}\`}
                                        title={donor.isVerified ? "ভেরিফিকেশন বাতিল করুন" : "ভেরিফাই করুন (Verify)"}
                                    >
                                        <ShieldCheck size={18} className={donor.isVerified ? "fill-blue-500 text-blue-500" : ""} />
                                    </button>
                                    <button 
                                        onClick={() => {
                                            setEditingDonorId(donor.uid);
                                            setEditDonorData(donor);
                                        }}
                                        className="p-1.5 sm:p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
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
                        ))}
                    `;
    content = content.substring(0, startIndex) + replacement + content.substring(endIndex);
    fs.writeFileSync('src/components/AdminDashboard.tsx', content, 'utf8');
    console.log('Successfully replaced donor mapping block');
  }
}

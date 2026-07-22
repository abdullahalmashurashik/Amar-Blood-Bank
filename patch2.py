import re

with open('src/App.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

content = content.replace('''                                {viewMode === 'map' ? (
                                    <UnifiedMap donors={filteredDonors} userLocation={userLocation ? { lat: userLocation.lat || 0, lng: userLocation.lng || 0 } : null} />
                                ) : (''', '''                                {viewMode === 'map' ? (
                                    <div className="relative">
                                        <button 
                                            onClick={() => setViewMode('list')} 
                                            className="absolute top-4 left-4 z-[1001] bg-white text-gray-700 p-2 rounded-full shadow-md hover:bg-gray-50 border border-gray-100"
                                            title="লিস্ট ভিউতে ফিরে যান"
                                        >
                                            <X size={20} />
                                        </button>
                                        <UnifiedMap donors={filteredDonors} userLocation={userLocation ? { lat: userLocation.lat || 0, lng: userLocation.lng || 0 } : null} />
                                    </div>
                                ) : (''')

with open('src/App.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

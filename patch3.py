import re

with open('src/components/SequentialProfileSetup.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

content = content.replace('else if (currentStep === 6) stepData = location ? { location } : {};', 'else if (currentStep === 6) stepData = location ? { location: { lat: location.lat, lng: location.lng } } : {};')

with open('src/components/SequentialProfileSetup.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

with open('src/App.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

content = content.replace('location: loc', 'location: loc ? { lat: loc.lat, lng: loc.lng } : null')

with open('src/App.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

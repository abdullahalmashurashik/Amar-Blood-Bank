import re

with open('src/components/AdminDashboard.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

content = content.replace('''                                <div className="flex justify-between items-center group">
                                    <div className="flex gap-4 items-center">''',
'''                                <div className="flex flex-col-reverse sm:flex-row justify-between items-end sm:items-center group gap-4 w-full">
                                    <div className="flex gap-4 items-center self-start sm:self-auto w-full">''')

content = content.replace('''                                    <div className="flex justify-between items-start mb-3">
                                        <div className="flex flex-col gap-0.5">''',
'''                                    <div className="flex flex-col-reverse sm:flex-row justify-between items-end sm:items-start mb-3 gap-3 w-full">
                                        <div className="flex flex-col gap-0.5 self-start sm:self-auto w-full">''')

with open('src/components/AdminDashboard.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

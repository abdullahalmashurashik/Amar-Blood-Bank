import re

with open('src/App.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

content = content.replace('''    const q = query(
      collection(db, 'chats'),
      where('participants', 'array-contains', user.uid),
      where('unreadBy', 'array-contains', user.uid)
    );
    const unsubUnread = onSnapshot(q, (snapshot) => {
      setHasUnreadMessages(!snapshot.empty);
    }, (error) => {
      console.warn("Unread listener failed:", error);
    });''', '''    const q = query(
      collection(db, 'chats'),
      where('participants', 'array-contains', user.uid)
    );
    const unsubUnread = onSnapshot(q, (snapshot) => {
      let hasUnread = false;
      snapshot.forEach(docSnap => {
        const data = docSnap.data();
        if (data.unreadBy && data.unreadBy.includes(user.uid)) {
          hasUnread = true;
        }
      });
      setHasUnreadMessages(hasUnread);
    }, (error) => {
      console.warn("Unread listener failed:", error);
    });''')

with open('src/App.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

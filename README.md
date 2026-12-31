# Coptic Orthodox Prayer

موقع وتطبيق PWA للصلوات والكتب القبطية الأرثوذكسية (HTML + CSS + JavaScript + Firebase).

## ربط Firebase (خطوة خطوة)
1. من [Firebase Console](https://console.firebase.google.com) أنشئ مشروعًا جديدًا.
2. أضف تطبيق Web، وانسخ الإعدادات إلى `js/firebase-config.js`.
3. Authentication > Sign-in method: فعّل **Email/Password**.
4. Firestore Database > Create database (وضع Production).
5. في تبويب Rules الصق محتوى `firestore.rules` ثم Publish.
6. Authentication > Settings > Authorized domains: أضف `USERNAME.github.io`.

## جعل حسابك أدمن
1. أنشئ حسابًا من الموقع.
2. انسخ الـUID من Authentication > Users.
3. في Firestore أنشئ مجموعة `admins` ومستندًا اسمه هو الـUID، بأي حقل (مثلًا `role: "admin"`).
4. حدّث الصفحة: سيظهر زر الأدمن أعلى الموقع.

## النشر
- GitHub Pages: من Settings > Pages اختر الفرع `main` والمجلد `/ (root)`.
- أو Firebase Hosting: `npx firebase-tools deploy`.

## صيغ الملفات في صفحة الرفع
- **JSON**: `[{"title":"...","blocks":[{"speaker":"الكاهن","ar":"...","arcop":"...","cop":"...","en":"..."}]}]`
- **TXT**: السطر الذي يبدأ بـ `#` عنوان جديد، والسطر الفارغ يفصل الفقرات.
- **PDF**: يُستخرج النص للمراجعة (الملفات المصورة لا تحتوي على نص).
- **SQLite**: اختر الجدول ثم اربط الأعمدة بالعنوان واللغات.

## تنظيم الملفات
| المسار | الوظيفة |
|---|---|
| `js/core/` | Firebase والمحتوى والتخزين المحلي |
| `js/views/` | صفحات المستخدم |
| `js/admin/` | لوحة الأدمن والاستيراد |
| `service-worker.js` | العمل بدون إنترنت (غيّر `VERSION` عند التحديث) |

المحتوى مصدره المكتبة القبطية بكنيسة القديس الأنبا أنطونيوس بالمعادي: https://liturgy.stanthonymaadi.com/

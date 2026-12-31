import { prefs } from './prefs.js';
const D = {
  home:['الرئيسية','Home'], search:['البحث','Search'], favorites:['المفضلة','Favorites'], downloads:['المحمّل','Downloads'],
  account:['حسابي','Account'], settings:['الإعدادات','Settings'], login:['تسجيل الدخول','Sign in'], register:['إنشاء حساب','Create account'],
  logout:['تسجيل الخروج','Sign out'], email:['البريد الإلكتروني','Email'], password:['كلمة السر','Password'], name:['الاسم','Name'],
  forgot:['نسيت كلمة السر؟','Forgot password?'], resetSent:['أرسلنا رابط إعادة التعيين','Reset link sent'],
  continue:['تابع القراءة','Continue reading'], empty:['لا يوجد محتوى هنا بعد','No content here yet'],
  download:['تنزيل للقراءة بدون نت','Download for offline'], downloading:['جارٍ التنزيل','Downloading'],
  downloaded:['تم التنزيل','Downloaded'], remove:['حذف من الجهاز','Remove from device'],
  fav:['أضف للمفضلة','Add to favorites'], unfav:['إزالة من المفضلة','Remove favorite'],
  needLogin:['سجّل الدخول أولًا','Please sign in first'], suggest:['اقترح محتوى','Suggest content'], send:['إرسال','Send'], sent:['تم الإرسال، شكرًا','Sent, thank you'],
  theme:['المظهر','Theme'], light:['فاتح','Light'], dark:['داكن','Dark'], language:['لغة الواجهة','Interface language'],
  textLangs:['لغات النص','Text languages'], fontSize:['حجم الخط','Font size'], arabic:['العربية','Arabic'], coptic:['القبطية','Coptic'], english:['الإنجليزية','English'],
  toUser:['مستخدم','User'], toAdmin:['أدمن','Admin'], install:['تثبيت','Install'],
  offline:['أنت غير متصل. يظهر المحتوى المحمّل فقط.','Offline. Only downloaded content is shown.'],
  setup:['الموقع لم يُربط بـFirebase بعد.','Firebase is not connected yet.'],
  appName:['الصلوات القبطية','Coptic Prayers'], sections:['كل الأقسام','All sections'], loginHint:['لحفظ المفضلة وآخر قراءة','Save favorites and progress'],
  settingsHint:['المظهر واللغة','Theme and language'], warm:['دافئ','Warm'], arcop:['قبطي معرّب','Coptic in Arabic letters'], contents:['الفهرس','Contents'], openBook:['فتح الكتاب','Open book'], notFound:['غير موجود','Not found'], error:['حدث خطأ','Something went wrong'], update:['تحديث','Update']
};
export const t = k => D[k]?.[prefs.lang === 'en' ? 1 : 0] ?? k;
export const label = o => (prefs.lang === 'en' ? o.en || o.ar : o.ar || o.en);

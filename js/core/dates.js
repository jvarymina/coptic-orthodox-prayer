// تاريخ اليوم بالميلادي والقبطي (حساب محلي يعمل بدون إنترنت)
export const MONTHS = ['توت','بابه','هاتور','كيهك','طوبه','أمشير','برمهات','برموده','بشنس','بؤونه','أبيب','مسرى','النسيء'];
const MONTHS_EN = ['Thout','Paopi','Hathor','Koiak','Tobi','Meshir','Paremhat','Parmouti','Pashons','Paoni','Epip','Mesori','Nasie'];
const EPOCH = 1825030; // رقم اليوم اليولياني لأول توت سنة 1 للشهداء
export function coptic(date = new Date()) {
  const jdn = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000) + 2440588;
  const year = Math.floor((4 * (jdn - EPOCH) + 1463) / 1461);
  const doy = jdn - (EPOCH + 365 * (year - 1) + Math.floor(year / 4));
  return { year, month: Math.floor(doy / 30), day: doy % 30 + 1 };
}
export function dateCard(lang) {
  const now = new Date(), c = coptic(now), en = lang === 'en';
  const greg = new Intl.DateTimeFormat(en ? 'en-GB' : 'ar-EG-u-nu-latn', { weekday:'long', day:'numeric', month:'long', year:'numeric' }).format(now);
  const cop = `${c.day} ${(en ? MONTHS_EN : MONTHS)[c.month]} ${c.year} ${en ? 'AM' : 'للشهداء'}`;
  return `<div class="box center"><b style="font-size:20px;color:var(--accent)">${cop}</b><div class="muted">${greg}</div></div>`;
}

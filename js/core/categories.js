// الأقسام الأساسية. الأدمن يقدر يضيف أقسامًا أخرى من لوحة التحكم.
const s = (id, ar, en) => ({ id, ar, en });
export const CATEGORIES = [
  { id:'agpeya', icon:'🕯️', ar:'الأجبية', en:'Agpeya', subs:[
    s('prime','صلاة باكر','Prime'), s('third','الساعة الثالثة','Third Hour'), s('sixth','الساعة السادسة','Sixth Hour'),
    s('ninth','الساعة التاسعة','Ninth Hour'), s('vespers','صلاة الغروب','Vespers'), s('compline','صلاة النوم','Compline'),
    s('veil','صلاة الستار','Veil Prayer'), s('midnight1','نصف الليل - الخدمة الأولى','Midnight I'),
    s('midnight2','نصف الليل - الخدمة الثانية','Midnight II'), s('midnight3','نصف الليل - الخدمة الثالثة','Midnight III'),
    s('other','صلوات أخرى','Other Prayers') ]},
  { id:'kholagy', icon:'✝️', ar:'الخولاجي والقداسات', en:'Liturgies', subs:[
    s('vespers_incense','رفع بخور عشية','Vespers Incense'), s('matins_incense','رفع بخور باكر','Matins Incense'), s('offering','تقديم الحمل','Offertory'),
    s('basil','القداس الباسيلي','St Basil'), s('gregory','القداس الغريغوري','St Gregory'), s('cyril','القداس الكيرلسي','St Cyril'), s('fraction','صلوات القسمة','Fractions'),
    s('doxologies','ذكصولوجيات','Doxologies'), s('occasion_hymns','ألحان المناسبات والأعياد','Feast Hymns'), s('general','صلوات عامة','General Prayers') ]},
  { id:'psalmody', icon:'🎼', ar:'الإبصلمودية', en:'Psalmody', subs:[
    s('annual','السنوية','Annual'), s('kiahk','كيهك','Kiahk'), s('lent','الصوم الكبير','Great Lent'),
    s('nayrouz','النيروز والصليب','Nayrouz & Cross'), s('nativity','الميلاد والغطاس','Nativity & Theophany'),
    s('pentecost','الخمسين المقدسة','Pentecost'), s('apostles','صوم الرسل','Apostles Fast'), s('feasts','الأعياد','Feasts') ]},
  { id:'bible', icon:'📖', ar:'الكتاب المقدس', en:'Bible', subs:[
    s('old','العهد القديم','Old Testament'), s('new','العهد الجديد','New Testament'),
    s('tafseer','التفاسير','Commentaries'), s('intros','مقدمات الأسفار','Book Introductions') ]},
  { id:'katameros', icon:'📜', ar:'القطمارس', en:'Katameros', subs:[
    s('days','قراءات الأيام','Daily Readings'), s('sundays','قراءات الآحاد','Sundays'),
    s('lent','الصوم الكبير','Great Lent'), s('pentecost','الخمسين','Pentecost'), s('occasions','المناسبات','Occasions') ]},
  { id:'synaxarion', icon:'👑', ar:'السنكسار', en:'Synaxarion', subs:
    ['توت','بابه','هاتور','كيهك','طوبه','أمشير','برمهات','برموده','بشنس','بؤونه','أبيب','مسرى','النسيء']
    .map((ar,i)=>s('m'+(i+1), ar, ['Thout','Paopi','Hathor','Koiak','Tobi','Meshir','Paremhat','Parmouti','Pashons','Paoni','Epip','Mesori','Nasie'][i])) },
  { id:'occasions', icon:'⛪', ar:'المناسبات والطقوس', en:'Occasions & Rites', subs:[
    s('pascha','أسبوع الآلام','Holy Week'), s('major','الأعياد السيدية الكبرى','Major Feasts'),
    s('minor','الأعياد السيدية الصغرى','Minor Feasts'), s('rites','الطقوس الكنسية','Church Rites'),
    s('unction','صلوات القنديل','Unction'), s('laqqan','صلوات اللقان','Lakkan'), s('prostration','صلوات السجدة','Prostration') ]},
  { id:'treasures', icon:'🏛️', ar:'كنوز كنيستنا', en:'Church Treasures', subs:[
    s('history','تاريخ الكنيسة','Church History'), s('fathers','أقوال الآباء','Sayings of the Fathers'), s('praises','مدايح القديسين','Saints Praises') ]},
  { id:'library', icon:'📚', ar:'المكتبة', en:'Library', subs:[
    s('books','الكتب','Books'), s('references','المراجع','References') ]}
];

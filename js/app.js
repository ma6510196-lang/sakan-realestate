// ===== عتبة: منطق الموقع =====
// الفكرة: كل حاجة على الصفحة بتتبني من LISTINGS اللي في data.js.
// state فيه الاختيارات الحالية، وكل ما تتغير بنعيد رسم الصفحة من الأول.
// المفضلة والطلبات محفوظة في localStorage، فبتفضل موجودة بعد ما تقفل الصفحة.

const state = {
  purpose: 'sale',   // sale = للبيع، rent = للإيجار
  area: 'all',       // المدينة/المنطقة
  type: 'all',       // نوع العقار
  price: 'all',      // نطاق السعر
  beds: 'all',       // عدد الغرف
  floor: 'all',      // الدور
  finishing: 'all',  // التشطيب
  q: '',             // كلمة البحث
  sort: 'new',       // ترتيب النتائج
  visible: 9,        // عدد الكروت المعروضة، وبيزيد مع زرار "شوف المزيد"
  photo: 0,          // الصورة المعروضة في صفحة التفاصيل
  tourSent: false,   // هل المستخدم بعت طلب معاينة للوحدة الحالية؟
  tourHint: '',      // رسالة تحقق تحت فورم المعاينة
  calc: { down: 20, years: 10, rate: 22 } // حاسبة التمويل: المقدم %، السنين، الفايدة %
};

// ===== التخزين على الجهاز =====
const STORE_KEYS = {
  favorites: 'atba-favorites-v1',
  requests: 'atba-requests-v1'
};

function loadList(key) {
  try {
    const raw = localStorage.getItem(key);
    const value = raw ? JSON.parse(raw) : [];
    return Array.isArray(value) ? value : [];
  } catch (error) {
    return []; // التخزين ممكن يكون مقفول في المتصفح، فبنكمل من غير حفظ
  }
}

function saveList(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch (error) {
    // نفس الحكاية: لو التخزين مش متاح، البيانات تفضل في الذاكرة لحد ما الصفحة تقفل
  }
}

let favorites = loadList(STORE_KEYS.favorites); // مصفوفة فيها ids الوحدات المحفوظة
let requests = loadList(STORE_KEYS.requests);   // مصفوفة فيها طلبات المعاينة
let compare = [];                               // المقارنة مؤقتة: آخر وحدتين اتاختاروا

// ===== خيارات الفلاتر =====
const AREA_OPTIONS = [
  { value: 'all', label: 'كل المناطق' },
  { value: 'القاهرة الجديدة', label: 'القاهرة الجديدة' },
  { value: 'الشيخ زايد', label: 'الشيخ زايد' },
  { value: 'المعادي', label: 'المعادي' },
  { value: 'مدينة نصر', label: 'مدينة نصر' },
  { value: '6 أكتوبر', label: '6 أكتوبر' },
  { value: 'حدائق أكتوبر', label: 'حدائق أكتوبر' },
  { value: 'مصر الجديدة', label: 'مصر الجديدة' },
  { value: 'المهندسين', label: 'المهندسين' },
  { value: 'الزمالك', label: 'الزمالك' },
  { value: 'العاصمة الإدارية', label: 'العاصمة الإدارية' },
  { value: 'المقطم', label: 'المقطم' },
  { value: 'المنيل', label: 'المنيل' }
];

// الدور والتشطيب: فلترين زيادة عشان المستخدم يوصّل للوحدة اللي في دماغه
const FLOOR_OPTIONS = [
  { value: 'all', label: 'أي دور' },
  { value: 'ground', label: 'أرضي' },
  { value: 'low', label: 'من الأول للتالت' },
  { value: 'high', label: 'الرابع وأعلى' }
];

const FINISH_OPTIONS = [
  { value: 'all', label: 'أي تشطيب' },
  { value: 'تشطيب كامل', label: 'تشطيب كامل' },
  { value: 'نصف تشطيب', label: 'نصف تشطيب' },
  { value: 'تشطيب فائق', label: 'تشطيب فائق' },
  { value: 'مفروش', label: 'مفروش' }
];

// بنحوّل نص الدور لمجموعة: أرضي، أو من الأول للتالت، أو الرابع وأعلى
const FLOOR_WORDS = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'];

function floorGroup(floor) {
  if (floor.indexOf('أرضي') === 0) return 'ground';
  const index = FLOOR_WORDS.findIndex(function (word) { return floor.indexOf(word) !== -1; });
  if (index === -1) return 'high';
  return index <= 2 ? 'low' : 'high';
}

const TYPE_OPTIONS = [
  { value: 'all', label: 'كل الأنواع' },
  { value: 'شقة', label: 'شقة' },
  { value: 'فيلا', label: 'فيلا' },
  { value: 'تاون هاوس', label: 'تاون هاوس' },
  { value: 'مكتب', label: 'مكتب' }
];

const BED_OPTIONS = [
  { value: 'all', label: 'أي عدد' },
  { value: '2', label: 'غرفتين' },
  { value: '3', label: '3 غرف' },
  { value: '4', label: '4 غرف' },
  { value: '5', label: '5 وأكتر' }
];

// نطاقات السعر مختلفة بين البيع والإيجار
const PRICE_OPTIONS = {
  sale: [
    { value: 'all', label: 'أي سعر' },
    { value: 'to4', label: 'لحد 4 مليون', max: 4000000 },
    { value: '4to7', label: 'من 4 لـ 7 مليون', min: 4000000, max: 7000000 },
    { value: '7to12', label: 'من 7 لـ 12 مليون', min: 7000000, max: 12000000 },
    { value: 'from12', label: 'أكتر من 12 مليون', min: 12000000 }
  ],
  rent: [
    { value: 'all', label: 'أي سعر' },
    { value: 'to25', label: 'لحد 25 ألف في الشهر', max: 25000 },
    { value: '25to40', label: 'من 25 لـ 40 ألف', min: 25000, max: 40000 },
    { value: 'from40', label: 'أكتر من 40 ألف', min: 40000 }
  ]
};

// خيارات الترتيب
const SORT_OPTIONS = [
  { value: 'new', label: 'الأحدث' },
  { value: 'price-asc', label: 'السعر: من الأقل للأعلى' },
  { value: 'price-desc', label: 'السعر: من الأعلى للأقل' },
  { value: 'area-desc', label: 'أكبر مساحة' }
];

// صفوف جدول المقارنة: نفس الصفوف بتتعرض للوحدتين جنب بعض
const COMPARE_ROWS = [
  { label: 'السعر', get: function (listing) { return priceText(listing); } },
  { label: 'سعر المتر', get: function (listing) { return money(Math.round(listing.price / listing.size)) + ' ج.م'; } },
  { label: 'المساحة', get: function (listing) { return money(listing.size) + ' م²'; } },
  { label: 'غرف النوم', get: function (listing) { return money(listing.beds); } },
  { label: 'الحمامات', get: function (listing) { return money(listing.baths); } },
  { label: 'نوع العقار', get: function (listing) { return listing.type; } },
  { label: 'المنطقة', get: function (listing) { return listing.area + '، ' + listing.city; } },
  { label: 'الدور', get: function (listing) { return listing.floor; } },
  { label: 'التشطيب', get: function (listing) { return listing.finishing; } },
  { label: 'التسليم', get: function (listing) { return listing.delivery; } }
];

// ===== دوال مساعدة =====
function money(value) {
  return Number(value).toLocaleString('en-US');
}

function priceText(listing) {
  return listing.purpose === 'sale'
    ? money(listing.price) + ' ج.م'
    : money(listing.price) + ' ج.م في الشهر';
}

// بنشيل التشكيل وبنوحّد الألف والياء والتاء المربوطة عشان البحث يشتغل مهما كتبت
function normalize(text) {
  return String(text)
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim()
    .toLowerCase();
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDate(iso) {
  const date = new Date(iso);
  if (isNaN(date.getTime())) return '';
  return date.toLocaleString('ar-EG', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
}

function isFavorite(id) {
  return favorites.indexOf(id) !== -1;
}

function isCompared(id) {
  return compare.indexOf(id) !== -1;
}

// ===== حاسبة التمويل =====
// القسط الشهري = مبلغ التمويل × الفايدة الشهرية ÷ (1 - (1 + الفايدة الشهرية) ^ -عدد الشهور)
function mortgage(price, downPercent, years, annualRate) {
  const down = price * downPercent / 100;
  const loan = Math.max(price - down, 0);
  const months = Math.max(Math.round(years * 12), 1);
  const monthlyRate = annualRate / 100 / 12;
  const monthly = monthlyRate === 0
    ? loan / months
    : loan * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months));
  return {
    down: down,
    loan: loan,
    months: months,
    monthly: monthly,
    total: monthly * months + down
  };
}

function calcRow(label, value) {
  return '<div class="calc-row"><span>' + label + '</span><bdi>' + value + '</bdi></div>';
}

function calcOutHtml(listing) {
  const result = mortgage(listing.price, state.calc.down, state.calc.years, state.calc.rate);
  return '<div class="calc-out" id="calc-out">' +
    calcRow('المقدم', money(Math.round(result.down)) + ' ج.م') +
    calcRow('مبلغ التمويل', money(Math.round(result.loan)) + ' ج.م') +
    calcRow('القسط الشهري', money(Math.round(result.monthly)) + ' ج.م') +
    calcRow('إجمالي المدفوع', money(Math.round(result.total)) + ' ج.م') +
    '<p class="calc-note">حساب تقريبي بفايدة ثابتة، من غير مصاريف إدارية أو تأمين.</p>' +
    '</div>';
}

// ===== الفلترة والترتيب =====
// بنفلتر على state، أو على نسخة معدّلة منه لما بنجرّب نشيل فلتر ونشوف النتايج
function filterListings(over) {
  const st = over || state;
  const ranges = PRICE_OPTIONS[st.purpose];
  const range = ranges.find(function (option) { return option.value === st.price; });
  const needle = normalize(st.q || '');

  return LISTINGS.filter(function (listing) {
    if (listing.purpose !== st.purpose) return false;
    if (st.area !== 'all' && listing.city !== st.area) return false;
    if (st.type !== 'all' && listing.type !== st.type) return false;
    if (st.finishing !== 'all' && listing.finishing !== st.finishing) return false;
    if (st.floor !== 'all' && floorGroup(listing.floor) !== st.floor) return false;
    if (range && range.min !== undefined && listing.price < range.min) return false;
    if (range && range.max !== undefined && listing.price > range.max) return false;
    if (st.beds !== 'all') {
      if (st.beds === '5' ? listing.beds < 5 : listing.beds !== Number(st.beds)) return false;
    }
    if (needle) {
      const haystack = normalize([listing.title, listing.city, listing.area, listing.compound].join(' '));
      if (haystack.indexOf(needle) === -1) return false;
    }
    return true;
  });
}

// لو مفيش نتيجة بالظبط، بنشيل فلتر ورا فلتر لحد ما نلاقي أقرب نتايج
const RELAX_LABELS = {
  finishing: 'التشطيب',
  floor: 'الدور',
  beds: 'عدد الغرف',
  price: 'السعر',
  type: 'نوع العقار',
  area: 'المنطقة'
};
const RELAX_ORDER = ['finishing', 'floor', 'beds', 'price', 'type', 'area'];

function resultsData() {
  const exact = sortListings(filterListings());
  if (exact.length > 0) return { list: exact, relaxed: [] };

  const trial = {
    purpose: state.purpose, area: state.area, type: state.type, price: state.price,
    beds: state.beds, floor: state.floor, finishing: state.finishing, q: state.q
  };
  const relaxed = [];
  for (let i = 0; i < RELAX_ORDER.length; i += 1) {
    const key = RELAX_ORDER[i];
    if (trial[key] === 'all') continue;
    trial[key] = 'all';
    relaxed.push(RELAX_LABELS[key]);
    const list = sortListings(filterListings(trial));
    if (list.length > 0) return { list: list, relaxed: relaxed };
  }
  return { list: [], relaxed: relaxed };
}

function sortListings(list) {
  const copy = list.slice();
  if (state.sort === 'price-asc') {
    copy.sort(function (a, b) { return a.price - b.price; });
  } else if (state.sort === 'price-desc') {
    copy.sort(function (a, b) { return b.price - a.price; });
  } else if (state.sort === 'area-desc') {
    copy.sort(function (a, b) { return b.size - a.size; });
  } else {
    // الأحدث: تاريخ الإضافة من الأكبر للأصغر (التاريخ مكتوب YYYY-MM-DD فالمقارنة النصية بتشتغل)
    copy.sort(function (a, b) { return a.addedAt < b.addedAt ? 1 : -1; });
  }
  return copy;
}

// ===== قوالب HTML =====
function tabsHtml() {
  const route = currentRoute().name;
  const items = [
    { key: 'home', href: '#/', label: 'الرئيسية' },
    { key: 'favorites', href: '#/favorites', label: 'المفضلة', count: favorites.length },
    { key: 'compare', href: '#/compare', label: 'المقارنة', count: compare.length },
    { key: 'requests', href: '#/requests', label: 'طلباتي', count: requests.length }
  ];

  const links = items.map(function (item) {
    const active = route === item.key || (item.key === 'home' && route === 'unit');
    const current = active ? ' aria-current="page"' : '';
    const count = item.count ? ' <span class="tab-count">' + item.count + '</span>' : '';
    return '<a class="tab"' + current + ' href="' + item.href + '">' + item.label + count + '</a>';
  }).join('');

  return '<nav class="tabs" aria-label="صفحات الموقع">' + links + '</nav>';
}

// ===== تقييمات العملاء وأقسام الخدمة =====
function averageRating(list) {
  if (list.length === 0) return 0;
  return list.reduce(function (sum, item) { return sum + item.rating; }, 0) / list.length;
}

function formatDay(iso) {
  const date = new Date(iso);
  if (isNaN(date.getTime())) return '';
  return date.toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
}

// بيانات التواصل الرسمية للشركة: واتساب وتليفون المكتب.
const CONTACT = {
  phone: '01201168021',
  whatsapp: '01201168021',
  whatsappHref: 'https://wa.me/201201168021',
  hours: [
    { days: 'السبت – الخميس', time: 'من 10 الصبح لـ 7 بالليل' },
    { days: 'الجمعة', time: 'من 2 العصر لـ 7 بالليل' }
  ]
};

// فريق العمل: كل مستشار ليه تخصص، وصفحة الوحدة بتعرض المسؤول عنها
const TEAM = [
  { initials: 'م ع', name: 'منى عبد الرحمن', role: 'مستشارة عقارية - سكني', line: 'شقق وفلل البيع في القاهرة الجديدة والشيخ زايد.' },
  { initials: 'ط ش', name: 'طارق الشناوي', role: 'مدير مبيعات', line: 'التعاقدات والتقسيط والتنسيق مع البنوك.' },
  { initials: 'ه ف', name: 'هبة فؤاد', role: 'مسؤولة الإيجارات', line: 'الإيجار الشهري والسنوي في المعادي ومصر الجديدة.' },
  { initials: 'ك م', name: 'كريم منصور', role: 'استشاري عقارات تجارية', line: 'المكاتب والعيادات في التجمع والعاصمة الإدارية.' }
];

const BRANCHES = [
  { name: 'فرع التجمع الخامس', address: 'شارع التسعين الشمالي، مول كايرو بيزنس بلازا، الدور الثالث', hours: 'السبت - الخميس، 10 الصبح لـ 7 بالليل' },
  { name: 'فرع الشيخ زايد', address: 'محور 26 يوليو، برج النخيل، الدور الأول', hours: 'السبت - الخميس، 10 الصبح لـ 7 بالليل' },
  { name: 'فرع المعادي', address: 'شارع 9، برج المعادي بلازا، الدور الثاني', hours: 'السبت - الخميس، 11 الصبح لـ 6 المغرب' }
];

const FAQ = [
  {
    q: 'المعاينة بفلوس؟',
    a: 'لأ، المعاينة مجانية وبتاخد حوالي نص ساعة. بتحجز ميعاد من صفحة الوحدة، وبنأكد لك الميعاد على واتساب.'
  },
  {
    q: 'بتشتغلوا في مناطق إيه؟',
    a: 'القاهرة الجديدة والشيخ زايد والمعادي ومدينة نصر و6 أكتوبر، وبنزود مناطق جديدة كل فترة.'
  },
  {
    q: 'الأسعار قابلة للتفاوض؟',
    a: 'السعر المعروض هو سعر المالك، والتفاوض بيكون على حسب الوحدة ومدة السداد. بنوضح لك كل حاجة قبل أي جدية.'
  },
  {
    q: 'بتساعدوا في التمويل العقاري؟',
    a: 'بنحسب لك القسط التقريبي بحاسبة التمويل اللي على صفحة كل وحدة، وبنرشدك للمستندات المطلوبة من البنك.'
  }
];

function starsHtml(rating) {
  const filled = Math.round(rating);
  let out = '';
  for (let index = 1; index <= 5; index += 1) {
    out += '<span class="star' + (index <= filled ? ' is-on' : '') + '" aria-hidden="true">★</span>';
  }
  return '<span class="stars" role="img" aria-label="تقييم ' + rating + ' من 5">' + out + '</span>';
}

function ratingHtml(rating, count) {
  return '<span class="rating">' +
    starsHtml(rating) +
    '<bdi class="rating-value">' + rating.toFixed(1) + '</bdi>' +
    '<span class="rating-count">(' + count + ' تقييم)</span>' +
  '</span>';
}

// شريط الأرقام السريعة: عدد الوحدات ومتوسط السعر وعدد المناطق ومتوسط التقييم
function statsHtml() {
  const saleUnits = LISTINGS.filter(function (listing) { return listing.purpose === 'sale'; });
  const averagePrice = Math.round(saleUnits.reduce(function (sum, listing) { return sum + listing.price; }, 0) / saleUnits.length);
  const areas = {};
  LISTINGS.forEach(function (listing) { areas[listing.city] = true; });
  const items = [
    { value: String(LISTINGS.length), label: 'وحدة معروضة' },
    { value: (averagePrice / 1000000).toFixed(1) + ' مليون', label: 'متوسط سعر البيع' },
    { value: String(Object.keys(areas).length), label: 'مناطق في القاهرة' },
    { value: averageRating(REVIEWS).toFixed(1), label: 'متوسط تقييم العملاء' }
  ];
  return '<section class="stats" aria-label="أرقام سريعة">' +
    items.map(function (item) {
      return '<div class="stat">' +
        '<bdi class="stat-value">' + item.value + '</bdi>' +
        '<span class="stat-label">' + item.label + '</span>' +
      '</div>';
    }).join('') +
  '</section>';
}

function featuredHtml() {
  const top = LISTINGS
    .filter(function (listing) { return listing.purpose === 'sale'; })
    .slice()
    .sort(function (a, b) { return b.rating - a.rating || b.reviews - a.reviews; })
    .slice(0, 3);
  const cards = top.map(function (listing) {
    return '<article class="mini">' +
      '<button type="button" class="mini-hit" data-unit="' + listing.id + '">' +
        '<span class="mini-media"><img src="' + listing.photos[0].src + '" alt="' + escapeHtml(listing.photos[0].alt) + '" loading="lazy"></span>' +
        '<span class="mini-body">' +
          '<span class="mini-title">' + escapeHtml(listing.title) + '</span>' +
          '<span class="mini-place">' + escapeHtml(listing.area) + '، ' + escapeHtml(listing.city) + '</span>' +
          ratingHtml(listing.rating, listing.reviews) +
          '<span class="mini-price">' + priceText(listing) + '</span>' +
        '</span>' +
      '</button>' +
    '</article>';
  }).join('');
  return '<section class="featured" aria-label="عقارات مميزة">' +
    '<div class="results-head"><div>' +
      '<h2 class="h2">عقارات مميزة</h2>' +
      '<p class="results-note">أعلى الوحدات تقييمًا من عملاء عتبة.</p>' +
    '</div></div>' +
    '<div class="featured-grid">' + cards + '</div>' +
  '</section>';
}

// لو الصفحة صفحة وحدة، بنعرض آراء الوحدة دي الأول وبعدين الآراء العامة
function reviewsHtml(unitId) {
  const own = unitId ? REVIEWS.filter(function (review) { return review.unitId === unitId; }) : [];
  const general = REVIEWS.filter(function (review) { return !review.unitId; });
  const list = unitId ? own.concat(general).slice(0, 3) : REVIEWS;
  const average = averageRating(list);
  const cards = list.map(function (review) {
    return '<article class="review">' +
      '<div class="review-head">' +
        '<span class="review-avatar" aria-hidden="true">' + escapeHtml(review.name.slice(0, 1)) + '</span>' +
        '<span class="review-who">' +
          '<span class="review-name">' + escapeHtml(review.name) + '</span>' +
          '<span class="review-city">' + escapeHtml(review.city) + '</span>' +
        '</span>' +
        starsHtml(review.rating) +
      '</div>' +
      '<p class="review-text">' + escapeHtml(review.text) + '</p>' +
      '<span class="review-date">' + formatDay(review.date) + '</span>' +
    '</article>';
  }).join('');
  const score = unitId ? '' :
    '<span class="review-score">' + starsHtml(average) +
      '<bdi>' + average.toFixed(1) + '</bdi><span class="review-score-of">من 5</span></span>';
  return '<section class="reviews" aria-label="آراء العملاء">' +
    '<div class="results-head"><div>' +
      '<h2 class="h2">' + (unitId ? 'آراء عملاء عن الوحدة' : 'آراء العملاء') + '</h2>' +
      '<p class="results-note">متوسط التقييم <bdi>' + average.toFixed(1) + '</bdi> من 5، محسوب من <bdi>' +
        list.length + '</bdi> آراء، وكلها آراء تجريبية للعرض.</p>' +
    '</div>' + score + '</div>' +
    '<div class="review-grid">' + cards + '</div>' +
  '</section>';
}

function serviceHtml() {
  const hours = CONTACT.hours.map(function (row) {
    return '<span class="service-line"><span>' + row.days + '</span><bdi>' + row.time + '</bdi></span>';
  }).join('');
  const faq = FAQ.map(function (item) {
    return '<details class="faq-item">' +
      '<summary class="faq-q">' + item.q + '</summary>' +
      '<p class="faq-a">' + item.a + '</p>' +
    '</details>';
  }).join('');
  return '<section class="service" aria-label="خدمة العملاء">' +
    '<div class="results-head"><div>' +
      '<h2 class="h2">خدمة العملاء</h2>' +
      '<p class="results-note">كلّمنا على واتساب أو على تليفون المكتب، وبنرد في مواعيد العمل.</p>' +
    '</div></div>' +
    '<div class="service-grid">' +
      '<div class="service-item">' +
        '<span class="service-label">واتساب</span>' +
        '<bdi class="service-value" dir="ltr">' + CONTACT.whatsapp + '</bdi>' +
        '<span class="service-hint">أسرع طريقة للرد على استفسار عن وحدة</span>' +
        '<a class="btn btn-dark" href="' + CONTACT.whatsappHref + '" target="_blank" rel="noopener">كلّمنا على واتساب</a>' +
      '</div>' +
      '<div class="service-item">' +
        '<span class="service-label">تليفون المكتب</span>' +
        '<bdi class="service-value" dir="ltr">' + CONTACT.phone + '</bdi>' +
        '<span class="service-hint">للمكالمات وحجز المعاينات</span>' +
        '<a class="btn btn-quiet" href="tel:' + CONTACT.phone + '">اتصل بالمكتب</a>' +
      '</div>' +
      '<div class="service-item">' +
        '<span class="service-label">مواعيد العمل</span>' + hours +
      '</div>' +
    '</div>' +
    '<div class="faq">' + faq + '</div>' +
  '</section>';
}

// صور محلية من الوحدات، مفيش أي تحميل من إنستجرام أو فيسبوك
function socialHtml() {
  const tiles = [LISTINGS[0], LISTINGS[2], LISTINGS[5], LISTINGS[9]].map(function (listing) {
    return '<img src="' + listing.photos[0].src + '" alt="' + escapeHtml(listing.photos[0].alt) + '" loading="lazy">';
  }).join('');
  return '<section class="social" aria-label="تابعنا على إنستجرام">' +
    '<div class="results-head"><div>' +
      '<h2 class="h2">تابعنا على إنستجرام</h2>' +
      '<p class="results-note">صور مختارة من وحدات معروضة عندنا، والحساب على إنستجرام وفيسبوك بنفس الاسم.</p>' +
    '</div>' +
    '<div class="social-links">' +
      '<a class="btn btn-quiet" href="https://www.instagram.com/" target="_blank" rel="noopener">إنستجرام <bdi dir="ltr">@ataba.eg</bdi></a>' +
      '<a class="btn btn-quiet" href="https://www.facebook.com/" target="_blank" rel="noopener">فيسبوك <bdi dir="ltr">@ataba.eg</bdi></a>' +
    '</div></div>' +
    '<div class="social-grid">' + tiles + '</div>' +
    '<p class="social-note">الصور محلية على الموقع، ومفيش أي تحميل أو تتبع من إنستجرام أو فيسبوك.</p>' +
  '</section>';
}

function chipsHtml(group, options, selected) {
  const buttons = options.map(function (option) {
    const pressed = option.value === selected ? 'true' : 'false';
    return '<button type="button" class="chip" aria-pressed="' + pressed + '"' +
      ' data-filter="' + group + '" data-value="' + escapeHtml(option.value) + '">' +
      escapeHtml(option.label) + '</button>';
  }).join('');
  return '<div class="chips" role="group">' + buttons + '</div>';
}

function fieldHtml(label, inner) {
  return '<div class="field"><span class="field-label">' + label + '</span>' + inner + '</div>';
}

function specsHtml(listing) {
  return '<div class="specs">' +
    '<span class="spec"><bdi class="spec-value">' + money(listing.beds) + '</bdi><span class="spec-label">غرف</span></span>' +
    '<span class="spec"><bdi class="spec-value">' + money(listing.baths) + '</bdi><span class="spec-label">حمام</span></span>' +
    '<span class="spec"><bdi class="spec-value">' + money(listing.size) + '</bdi><span class="spec-label">م²</span></span>' +
    '</div>';
}

// بنختار المستشار المسؤول عن الوحدة من غير ما نخزنه في البيانات: كود الوحدة بيحدد الاختيار
function teamMember(listing) {
  if (!listing) return TEAM[0];
  let sum = 0;
  for (let i = 0; i < listing.id.length; i += 1) sum += listing.id.charCodeAt(i);
  return TEAM[sum % TEAM.length];
}

function agentHtml(listing) {
  const member = teamMember(listing);
  return '<div class="agent">' +
    '<span class="avatar" aria-hidden="true">' + member.initials + '</span>' +
    '<span class="agent-text">' +
      '<span class="agent-name">' + member.name + '</span>' +
      '<span class="agent-role">' + member.role + '</span>' +
    '</span>' +
  '</div>';
}

function teamHtml() {
  const cards = TEAM.map(function (member) {
    return '<article class="team-card">' +
      '<span class="avatar" aria-hidden="true">' + member.initials + '</span>' +
      '<span class="team-text">' +
        '<span class="team-name">' + member.name + '</span>' +
        '<span class="team-role">' + member.role + '</span>' +
        '<span class="team-line">' + member.line + '</span>' +
      '</span>' +
    '</article>';
  }).join('');
  return '<section class="team" aria-label="فريق عتبة">' +
    '<div class="results-head"><div>' +
      '<h2 class="h2">فريق عتبة</h2>' +
      '<p class="results-note">مستشارين متخصصين، كل واحد مسؤول عن نوع عقار ومنطقة معينة.</p>' +
    '</div></div>' +
    '<div class="team-grid">' + cards + '</div>' +
  '</section>';
}

function aboutHtml() {
  const stats = [
    { value: '12 سنة', label: 'خبرة في السوق المصري' },
    { value: '+600', label: 'وحدة اتعرضت واتباعت' },
    { value: '12', label: 'منطقة بنشتغل فيها' },
    { value: '4', label: 'مستشارين متخصصين' }
  ].map(function (item) {
    return '<div class="stat"><bdi class="stat-value">' + item.value + '</bdi>' +
      '<span class="stat-label">' + item.label + '</span></div>';
  }).join('');
  return '<section class="about" aria-label="عن الشركة">' +
    '<div class="results-head"><div>' +
      '<h2 class="h2">عن عتبة</h2>' +
      '<p class="results-note">وساطة عقارية في القاهرة الكبرى، من البحث لحد توقيع العقد.</p>' +
    '</div></div>' +
    '<div class="about-body">' +
      '<p class="about-text">عتبة شركة وساطة عقارية بتشتغل في القاهرة الكبرى من 2014، في البيع والإيجار السكني والتجاري. ' +
        'الفريق مقسّم لمبيعات وإيجارات واستشارات تجارية، وبنشتغل مع أكتر من 40 كمبوند ومطور في القاهرة الجديدة والشيخ زايد والعاصمة الإدارية. ' +
        'بنراجع أوراق كل وحدة قبل ما نعرضها، وبنمشي مع العميل خطوة بخطوة: معاينة، تفاوض، تعاقد، وتسليم.</p>' +
      '<div class="stats about-stats">' + stats + '</div>' +
    '</div>' +
  '</section>';
}

function branchesHtml() {
  const cards = BRANCHES.map(function (branch) {
    return '<article class="branch">' +
      '<span class="branch-name">' + branch.name + '</span>' +
      '<span class="branch-address">' + branch.address + '</span>' +
      '<span class="branch-hours">' + branch.hours + '</span>' +
      '<bdi class="branch-phone" dir="ltr">' + CONTACT.phone + '</bdi>' +
    '</article>';
  }).join('');
  return '<section class="branches" aria-label="فروع عتبة">' +
    '<div class="results-head"><div>' +
      '<h2 class="h2">فروعنا</h2>' +
      '<p class="results-note">ثلاثة فروع، ونفس الرقم بيوصلك لأقرب فرع ليك.</p>' +
    '</div></div>' +
    '<div class="branch-grid">' + cards + '</div>' +
  '</section>';
}

// زر القلب وزر المقارنة اللي على كل كارت
function cardActionsHtml(listing) {
  const fav = isFavorite(listing.id);
  const cmp = isCompared(listing.id);
  return '<div class="card-actions">' +
    '<button type="button" class="icon-btn" data-fav="' + listing.id + '" aria-pressed="' + fav + '"' +
      ' aria-label="حفظ في المفضلة" title="حفظ في المفضلة">' + (fav ? '♥' : '♡') + '</button>' +
    '<button type="button" class="icon-btn" data-cmp="' + listing.id + '" aria-pressed="' + cmp + '"' +
      ' aria-label="أضف للمقارنة" title="أضف للمقارنة">⇄</button>' +
  '</div>';
}

function cardHtml(listing) {
  return '<article class="card">' +
    '<button type="button" class="card-hit" data-unit="' + listing.id + '">' +
      '<span class="card-media">' +
        '<img src="' + listing.photos[0].src + '" alt="' + escapeHtml(listing.photos[0].alt) + '" loading="lazy">' +
        '<span class="card-tag">' + (listing.purpose === 'sale' ? 'للبيع' : 'للإيجار') + '</span>' +
      '</span>' +
      '<span class="card-body">' +
        '<span class="card-price">' + priceText(listing) + '</span>' +
        '<span class="card-title">' + escapeHtml(listing.title) + '</span>' +
        ratingHtml(listing.rating, listing.reviews) +
        '<span class="card-place">' + escapeHtml(listing.area) + '، ' + escapeHtml(listing.city) +
          (listing.compound ? ' · ' + escapeHtml(listing.compound) : '') + '</span>' +
        specsHtml(listing) +
      '</span>' +
    '</button>' +
    cardActionsHtml(listing) +
  '</article>';
}

// عدد الكروت اللي بتظهر في المرة الواحدة، وزرار "شوف المزيد" بيزود عليه
const PAGE_SIZE = 9;

function resultsHtml() {
  const data = resultsData();
  const results = data.list;
  const shown = results.slice(0, state.visible);
  const cards = shown.map(cardHtml).join('');
  const relaxNote = data.relaxed.length
    ? '<p class="relax-note">مفيش وحدة مطابقة للفلتر ده بالظبط، فدي أقرب النتائج بعد ما شيلنا: ' + data.relaxed.join('، ') + '.</p>'
    : '';
  const more = results.length > shown.length
    ? '<div class="more-row">' +
        '<button type="button" class="btn btn-dark" data-action="more">شوف المزيد</button>' +
        '<span class="more-note">بتشوف ' + shown.length + ' من ' + results.length + ' عقار</span>' +
      '</div>'
    : '';

  let body;
  if (results.length === 0) {
    body = '<div class="empty">' +
      '<p class="empty-title">مفيش عقارات مطابقة للفلتر ده.</p>' +
      '<p class="empty-text">جرّب توسّع نطاق السعر أو تغيّر المنطقة.</p>' +
      '<button type="button" class="btn btn-dark" data-action="reset">امسح الفلاتر</button>' +
      '</div>';
  } else {
    body = relaxNote + '<div class="grid">' + cards + '</div>';
  }

  return '<div class="results-head">' +
      '<div>' +
        '<h2 class="h2">أحدث العقارات في منطقتك</h2>' +
        '<p class="results-note">' + (data.relaxed.length
          ? 'أقرب ' + results.length + ' نتيجة بعد توسيع البحث، والأسعار بالجنيه المصري.'
          : results.length + ' عقار مطابق للفلتر الحالي، والأسعار بالجنيه المصري.') + '</p>' +
      '</div>' +
      '<button type="button" class="btn btn-quiet" data-action="reset">اعرض كل العقارات</button>' +
    '</div>' +
    '<div class="sort-row">' +
      '<label class="field-label" for="sort">ترتيب النتائج</label>' +
      '<select id="sort" class="select">' + SORT_OPTIONS.map(function (option) {
        return '<option value="' + option.value + '"' + (state.sort === option.value ? ' selected' : '') + '>' +
          escapeHtml(option.label) + '</option>';
      }).join('') + '</select>' +
    '</div>' + body + more;
}

function heroHtml() {
  const listing = LISTINGS[0];
  return '<section class="hero">' +
    '<div class="hero-media">' +
      '<img src="' + listing.photos[0].src + '" alt="' + escapeHtml(listing.photos[0].alt) + '">' +
    '</div>' +
    '<div class="hero-card">' +
      '<div class="hero-top">' +
        '<p class="hero-address">' + escapeHtml(listing.compound) + '، ' + escapeHtml(listing.area) + '، ' + escapeHtml(listing.city) + '</p>' +
        '<span class="card-tag is-static">للبيع</span>' +
      '</div>' +
      specsHtml(listing) +
      '<p class="hero-price">' + money(listing.price) + ' ج.م</p>' +
      agentHtml(listing) +
      '<button type="button" class="btn btn-dark" data-unit="' + listing.id + '">اطلب معاينة</button>' +
      '<p class="hero-note">المعاينات يوميًا من 11 الصبح لـ 6 المغرب، وبنأكد الموعد على واتساب.</p>' +
    '</div>' +
  '</section>';
}

function filtersHtml() {
  return '<section class="filters">' +
    '<div class="purpose" role="group" aria-label="نوع العرض">' +
      '<button type="button" class="purpose-btn" aria-pressed="' + (state.purpose === 'sale') + '" data-purpose="sale">للبيع</button>' +
      '<button type="button" class="purpose-btn" aria-pressed="' + (state.purpose === 'rent') + '" data-purpose="rent">للإيجار</button>' +
    '</div>' +
    fieldHtml('ابحث باسم المنطقة أو الكمبوند',
      '<input id="q" class="input" type="text" value="' + escapeHtml(state.q) + '" placeholder="مثال: التجمع الخامس، بالم هيلز">') +
    fieldHtml('المنطقة', chipsHtml('area', AREA_OPTIONS, state.area)) +
    fieldHtml('نوع العقار', chipsHtml('type', TYPE_OPTIONS, state.type)) +
    '<div class="field-row">' +
      fieldHtml('السعر', chipsHtml('price', PRICE_OPTIONS[state.purpose], state.price)) +
      fieldHtml('عدد الغرف', chipsHtml('beds', BED_OPTIONS, state.beds)) +
    '</div>' +
    '<div class="field-row">' +
      fieldHtml('الدور', chipsHtml('floor', FLOOR_OPTIONS, state.floor)) +
      fieldHtml('التشطيب', chipsHtml('finishing', FINISH_OPTIONS, state.finishing)) +
    '</div>' +
    '<div class="filters-foot">' +
      '<button type="button" class="btn btn-dark" data-action="search">ابحث</button>' +
      '<button type="button" class="btn btn-quiet" data-action="reset">امسح الفلاتر</button>' +
    '</div>' +
  '</section>';
}

function homeHtml() {
  return '<header class="head">' +
      '<h1 class="h1">عقارات للسكن والاستثمار</h1>' +
      '<p class="lede">شقق وفلل ومكاتب في القاهرة الجديدة والشيخ زايد والمعادي. اختار المنطقة والسعر وعدد الغرف، وشوف المتاح على طول.</p>' +
    '</header>' +
    heroHtml() +
    statsHtml() +
    filtersHtml() +
    '<section class="results" id="results">' + resultsHtml() + '</section>' +
    featuredHtml() +
    aboutHtml() +
    teamHtml() +
    reviewsHtml() +
    serviceHtml() +
    branchesHtml() +
    socialHtml();
}

// لينك مشاركة الوحدة على واتساب: نفس الصفحة + كود الوحدة في آخر اللينك
function shareHref(listing) {
  const base = location.href.split('#')[0];
  const link = base + '#/unit/' + listing.id;
  const text = listing.title + ' — ' + listing.area + '، ' + listing.city + ' — ' + priceText(listing) + '\n' + link;
  return 'https://wa.me/?text=' + encodeURIComponent(text);
}

function calcHtml(listing) {
  if (listing.purpose === 'rent') {
    const yearly = listing.price * 12;
    return '<div class="calc">' +
      '<h3 class="calc-title">حاسبة التمويل</h3>' +
      '<p class="calc-note">الوحدة دي للإيجار، فمفيش تمويل. الإيجار ' + money(listing.price) +
        ' ج.م في الشهر، يعني ' + money(yearly) + ' ج.م في السنة.</p>' +
    '</div>';
  }

  return '<div class="calc">' +
    '<h3 class="calc-title">حاسبة التمويل</h3>' +
    '<div class="calc-fields">' +
      '<label class="calc-field"><span class="field-label">المقدم %</span>' +
        '<input id="calc-down" class="input" type="number" min="0" max="90" step="5" value="' + state.calc.down + '"></label>' +
      '<label class="calc-field"><span class="field-label">عدد السنين</span>' +
        '<input id="calc-years" class="input" type="number" min="1" max="30" step="1" value="' + state.calc.years + '"></label>' +
      '<label class="calc-field"><span class="field-label">الفايدة السنوية %</span>' +
        '<input id="calc-rate" class="input" type="number" min="0" max="60" step="1" value="' + state.calc.rate + '"></label>' +
    '</div>' +
    calcOutHtml(listing) +
  '</div>';
}

function detailHtml(listing) {
  const photo = listing.photos[state.photo] || listing.photos[0];
  const thumbs = listing.photos.map(function (item, index) {
    return '<button type="button" class="thumb" aria-pressed="' + (index === state.photo) + '" data-photo="' + index + '">' +
      '<img src="' + item.src + '" alt="' + escapeHtml(item.alt) + '" loading="lazy">' +
    '</button>';
  }).join('');

  const fav = isFavorite(listing.id);
  const cmp = isCompared(listing.id);

  let tour;
  if (state.tourSent) {
    tour = '<p class="tour-done">تم تسجيل طلب المعاينة في صفحة طلباتي على جهازك. لو عايز تأكيد أسرع، ابعتلنا على واتساب ' + CONTACT.whatsapp + '.</p>' +
      '<a class="btn btn-quiet" href="#/requests">شوف طلباتي</a>';
  } else {
    tour = '<div class="tour-fields">' +
        '<label class="tour-field"><span class="field-label">اسمك</span>' +
          '<input id="tour-name" class="input" type="text"></label>' +
        '<label class="tour-field"><span class="field-label">رقم التليفون</span>' +
          '<input id="tour-phone" class="input" type="tel" inputmode="tel" dir="ltr"></label>' +
      '</div>' +
      (state.tourHint ? '<p class="tour-hint">' + escapeHtml(state.tourHint) + '</p>' : '') +
      '<button type="button" class="btn btn-dark" data-action="tour">ابعت طلب المعاينة</button>';
  }

  return '<article class="detail">' +
    '<div class="detail-head">' +
      '<button type="button" class="btn btn-quiet" data-action="back">رجوع للنتائج</button>' +
      '<span class="card-tag is-static">' + (listing.purpose === 'sale' ? 'للبيع' : 'للإيجار') + '</span>' +
    '</div>' +
    '<div class="gallery">' +
      '<img class="gallery-main" src="' + photo.src + '" alt="' + escapeHtml(photo.alt) + '">' +
      '<div class="thumbs" role="group" aria-label="صور العقار">' + thumbs + '</div>' +
    '</div>' +
    '<p class="detail-price">' + priceText(listing) + '</p>' +
    '<h2 class="h2">' + escapeHtml(listing.title) + '</h2>' +
    ratingHtml(listing.rating, listing.reviews) +
    '<p class="detail-place">' + (listing.compound ? escapeHtml(listing.compound) + '، ' : '') +
      escapeHtml(listing.area) + '، ' + escapeHtml(listing.city) + '</p>' +
    '<div class="detail-actions">' +
      '<button type="button" class="btn btn-quiet" data-fav="' + listing.id + '" aria-pressed="' + fav + '">' +
        (fav ? '♥ محفوظة في المفضلة' : '♡ احفظ في المفضلة') + '</button>' +
      '<button type="button" class="btn btn-quiet" data-cmp="' + listing.id + '" aria-pressed="' + cmp + '">' +
        '⇄ ' + (cmp ? 'في المقارنة' : 'أضف للمقارنة') + '</button>' +
      '<a class="btn btn-quiet" href="' + shareHref(listing) + '" target="_blank" rel="noopener">شارك على واتساب</a>' +
    '</div>' +
    '<dl class="facts">' +
      '<div><dt>نوع العقار</dt><dd>' + escapeHtml(listing.type) + '</dd></div>' +
      '<div><dt>المساحة</dt><dd>' + money(listing.size) + ' م²</dd></div>' +
      '<div><dt>غرف النوم</dt><dd>' + money(listing.beds) + '</dd></div>' +
      '<div><dt>الحمامات</dt><dd>' + money(listing.baths) + '</dd></div>' +
      '<div><dt>الدور</dt><dd>' + escapeHtml(listing.floor) + '</dd></div>' +
      '<div><dt>التشطيب</dt><dd>' + escapeHtml(listing.finishing) + '</dd></div>' +
      '<div><dt>التسليم</dt><dd>' + escapeHtml(listing.delivery) + '</dd></div>' +
      '<div><dt>العرض</dt><dd>' + (listing.purpose === 'sale' ? 'للبيع' : 'للإيجار') + '</dd></div>' +
    '</dl>' +
    '<p class="desc">' + escapeHtml(listing.description) + '</p>' +
    reviewsHtml(listing.id) +
    calcHtml(listing) +
    '<div class="tour">' +
      '<div class="tour-head">' + agentHtml(listing) + '<h3 class="tour-title">اطلب معاينة</h3></div>' +
      tour +
    '</div>' +
  '</article>';
}

function favoritesHtml() {
  const saved = LISTINGS.filter(function (listing) { return isFavorite(listing.id); });

  let body;
  if (saved.length === 0) {
    body = '<div class="empty">' +
      '<p class="empty-title">مفيش وحدات محفوظة لسه.</p>' +
      '<p class="empty-text">اضغط على القلب ♡ في أي وحدة، وهتلاقيها هنا في أي وقت.</p>' +
      '<a class="btn btn-dark" href="#/">اتفرج على العقارات</a>' +
      '</div>';
  } else {
    body = '<div class="grid">' + saved.map(cardHtml).join('') + '</div>';
  }

  return '<section class="results">' +
    '<div class="results-head"><div>' +
      '<h2 class="h2">المفضلة</h2>' +
      '<p class="results-note">' + saved.length + ' وحدة محفوظة على الجهاز ده.</p>' +
    '</div></div>' + body + '</section>';
}

function compareHtml() {
  const units = compare.map(function (id) {
    return LISTINGS.find(function (listing) { return listing.id === id; });
  }).filter(Boolean);

  if (units.length < 2) {
    return '<section class="results">' +
      '<div class="results-head"><div>' +
        '<h2 class="h2">المقارنة</h2>' +
        '<p class="results-note">اختار وحدتين من النتائج عشان تشوفهم جنب بعض.</p>' +
      '</div></div>' +
      '<div class="empty">' +
        '<p class="empty-title">المقارنة محتاجة وحدتين.</p>' +
        '<p class="empty-text">اضغط على علامة ⇄ في أي كارت. لو اختارت وحدتين وضغطت على تالتة، الأقدم بتتشال وبتتحل مكانها.</p>' +
        '<a class="btn btn-dark" href="#/">اختار من العقارات</a>' +
      '</div>' +
    '</section>';
  }

  const head = units.map(function (listing) {
    return '<th scope="col">' +
      '<span class="compare-title">' + escapeHtml(listing.title) + '</span>' +
      '<span class="compare-place">' + escapeHtml(listing.area) + '، ' + escapeHtml(listing.city) + '</span>' +
      '<button type="button" class="btn btn-quiet" data-cmp="' + listing.id + '">شيلها</button>' +
    '</th>';
  }).join('');

  const rows = COMPARE_ROWS.map(function (row) {
    const cells = units.map(function (listing) {
      return '<td>' + escapeHtml(row.get(listing)) + '</td>';
    }).join('');
    return '<tr><th scope="row">' + row.label + '</th>' + cells + '</tr>';
  }).join('');

  return '<section class="results">' +
    '<div class="results-head"><div>' +
      '<h2 class="h2">المقارنة</h2>' +
      '<p class="results-note">آخر وحدتين اختارتهم.</p>' +
    '</div>' +
    '<button type="button" class="btn btn-quiet" data-action="compare-clear">امسح المقارنة</button></div>' +
    '<div class="compare-wrap"><table class="compare-table">' +
      '<thead><tr><th scope="col"></th>' + head + '</tr></thead>' +
      '<tbody>' + rows + '</tbody>' +
    '</table></div>' +
  '</section>';
}

function requestsHtml() {
  let body;
  if (requests.length === 0) {
    body = '<div class="empty">' +
      '<p class="empty-title">مفيش طلبات معاينة لسه.</p>' +
      '<p class="empty-text">افتح أي وحدة واضغط "ابعت طلب المعاينة"، والطلب هيتسجل هنا.</p>' +
      '<a class="btn btn-dark" href="#/">اتفرج على العقارات</a>' +
      '</div>';
  } else {
    body = requests.map(function (request) {
      return '<article class="request-row">' +
        '<div class="request-head">' +
          '<span class="request-title">' + escapeHtml(request.title) + '</span>' +
          '<span class="card-tag is-static">' + escapeHtml(request.place) + '</span>' +
        '</div>' +
        '<p class="request-meta">' + escapeHtml(request.name) + ' · <bdi dir="ltr">' + escapeHtml(request.phone) + '</bdi></p>' +
        '<p class="request-meta">اتسجل ' + formatDate(request.at) + '</p>' +
        '<div class="request-actions">' +
          '<a class="btn btn-quiet" href="#/unit/' + request.unitId + '">افتح الوحدة</a>' +
          '<button type="button" class="btn btn-quiet" data-req-del="' + request.id + '">امسح الطلب</button>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  return '<section class="results">' +
    '<div class="results-head"><div>' +
      '<h2 class="h2">طلباتي</h2>' +
      '<p class="results-note">' + requests.length + ' طلب معاينة محفوظ على الجهاز ده.</p>' +
    '</div></div>' + body + '</section>';
}

// ===== الرسم والتنقل =====
// الروابط بتشتغل بالهاش: #/unit/apt-... ، #/favorites ، #/compare ، #/requests
function currentRoute() {
  const hash = location.hash;
  if (hash.indexOf('#/unit/') === 0) {
    return { name: 'unit', id: decodeURIComponent(hash.slice(7)) };
  }
  if (hash === '#/favorites') return { name: 'favorites' };
  if (hash === '#/compare') return { name: 'compare' };
  if (hash === '#/requests') return { name: 'requests' };
  return { name: 'home' };
}

function currentListing() {
  const route = currentRoute();
  if (route.name !== 'unit') return null;
  return LISTINGS.find(function (listing) { return listing.id === route.id; }) || null;
}

function render() {
  const view = document.getElementById('view');
  const route = currentRoute();

  if (route.name === 'unit') {
    const listing = currentListing();
    if (!listing) {
      view.innerHTML = tabsHtml() + '<div class="empty"><p class="empty-title">العقار مش موجود.</p>' +
        '<a class="btn btn-dark" href="#/">رجوع للنتائج</a></div>';
      return;
    }
    view.innerHTML = tabsHtml() + detailHtml(listing);
    window.scrollTo(0, 0);
    return;
  }

  if (route.name === 'favorites') {
    view.innerHTML = tabsHtml() + favoritesHtml();
    return;
  }

  if (route.name === 'compare') {
    view.innerHTML = tabsHtml() + compareHtml();
    return;
  }

  if (route.name === 'requests') {
    view.innerHTML = tabsHtml() + requestsHtml();
    return;
  }

  view.innerHTML = tabsHtml() + homeHtml();
}

// بنعيد رسم النتائج بس لما المستخدم بيكتب، عشان مربع البحث ما يفقدش التركيز
function renderResultsOnly() {
  const box = document.getElementById('results');
  if (box) box.innerHTML = resultsHtml();
}

function resetFilters() {
  state.visible = PAGE_SIZE;
  state.area = 'all';
  state.type = 'all';
  state.price = 'all';
  state.beds = 'all';
  state.floor = 'all';
  state.finishing = 'all';
  state.q = '';
}

function openUnit(id) {
  state.photo = 0;
  state.tourSent = false;
  state.tourHint = '';
  location.hash = '#/unit/' + id;
}

function goBack() {
  if (location.hash) {
    history.back();
  } else {
    render();
  }
}

function toggleFavorite(id) {
  const at = favorites.indexOf(id);
  if (at === -1) {
    favorites.push(id);
  } else {
    favorites.splice(at, 1);
  }
  saveList(STORE_KEYS.favorites, favorites);
}

function toggleCompare(id) {
  const at = compare.indexOf(id);
  if (at !== -1) {
    compare.splice(at, 1);
  } else {
    compare.push(id);
    if (compare.length > 2) compare.shift(); // بنشيل الأقدم عشان يفضل وحدتين
  }
}

function sendTour() {
  const listing = currentListing();
  const nameField = document.getElementById('tour-name');
  const phoneField = document.getElementById('tour-phone');
  if (!listing || !nameField || !phoneField) return;

  const name = nameField.value.trim();
  const phone = phoneField.value.trim();

  if (!name || !phone) {
    state.tourHint = 'اكتب اسمك ورقم تليفونك الأول.';
    render();
    return;
  }

  requests.unshift({
    id: 'req-' + Date.now(),
    unitId: listing.id,
    title: listing.title,
    place: listing.area + '، ' + listing.city,
    name: name,
    phone: phone,
    at: new Date().toISOString()
  });
  saveList(STORE_KEYS.requests, requests);

  state.tourHint = '';
  state.tourSent = true;
  render();
}

// ===== الأحداث =====
document.addEventListener('click', function (event) {
  const fav = event.target.closest('[data-fav]');
  if (fav) {
    toggleFavorite(fav.dataset.fav);
    render();
    return;
  }

  const cmp = event.target.closest('[data-cmp]');
  if (cmp) {
    toggleCompare(cmp.dataset.cmp);
    render();
    return;
  }

  const chip = event.target.closest('[data-filter]');
  if (chip) {
    state[chip.dataset.filter] = chip.dataset.value;
    state.visible = PAGE_SIZE;
    render();
    return;
  }

  const purposeButton = event.target.closest('[data-purpose]');
  if (purposeButton) {
    state.purpose = purposeButton.dataset.purpose;
    state.price = 'all';
    state.visible = PAGE_SIZE;
    render();
    return;
  }

  const quick = event.target.closest('[data-quick]');
  if (quick) {
    const kind = quick.dataset.quick;
    resetFilters();
    state.visible = PAGE_SIZE;
    if (kind === 'rent') {
      state.purpose = 'rent';
    } else {
      state.purpose = 'sale';
      state.type = kind === 'apartment' ? 'شقة' : kind === 'villa' ? 'فيلا' : kind === 'townhouse' ? 'تاون هاوس' : 'مكتب';
    }
    if (location.hash) {
      location.hash = '';
    } else {
      render();
    }
    const box = document.getElementById('results');
    if (box) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  const card = event.target.closest('[data-unit]');
  if (card) {
    openUnit(card.dataset.unit);
    return;
  }

  const thumb = event.target.closest('[data-photo]');
  if (thumb) {
    state.photo = Number(thumb.dataset.photo);
    render();
    return;
  }

  const removeRequest = event.target.closest('[data-req-del]');
  if (removeRequest) {
    requests = requests.filter(function (request) { return request.id !== removeRequest.dataset.reqDel; });
    saveList(STORE_KEYS.requests, requests);
    render();
    return;
  }

  const action = event.target.closest('[data-action]');
  if (!action) return;

  if (action.dataset.action === 'reset') {
    resetFilters();
    render();
  }

  if (action.dataset.action === 'more') {
    state.visible += PAGE_SIZE;
    renderResultsOnly();
    return;
  }

  if (action.dataset.action === 'search') {
    const box = document.getElementById('results');
    if (box) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  if (action.dataset.action === 'back') {
    goBack();
  }

  if (action.dataset.action === 'compare-clear') {
    compare = [];
    render();
  }

  if (action.dataset.action === 'tour') {
    sendTour();
  }
});

document.addEventListener('change', function (event) {
  if (event.target.id === 'sort') {
    state.sort = event.target.value;
    state.visible = PAGE_SIZE;
    renderResultsOnly();
  }
});

document.addEventListener('input', function (event) {
  if (event.target.id === 'q') {
    state.q = event.target.value;
    state.visible = PAGE_SIZE;
    renderResultsOnly();
    return;
  }

  // حاسبة التمويل: بنحدّث النتيجة بس من غير ما نعيد رسم الصفحة، عشان المؤشر ما يقفش
  const calcFields = { 'calc-down': 'down', 'calc-years': 'years', 'calc-rate': 'rate' };
  const field = calcFields[event.target.id];
  if (field) {
    state.calc[field] = Number(event.target.value) || 0;
    const listing = currentListing();
    const box = document.getElementById('calc-out');
    if (listing && box) box.outerHTML = calcOutHtml(listing);
  }
});

document.addEventListener('keydown', function (event) {
  if (event.key === 'Enter' && event.target.id === 'q') {
    const box = document.getElementById('results');
    if (box) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
});

window.addEventListener('hashchange', render);

render();

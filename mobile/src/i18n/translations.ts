export type Locale = 'en' | 'ar';
export type CollectionKind = 'photos' | 'videos' | 'mixed';

export interface MobileTranslations {
  nav: {
    downloader: string;
    recents: string;
    about: string;
    philosophy: string;
    platforms: string;
    faq: string;
    support: string;
    settings: string;
    activity: string;
  };
  hero: {
    title: string;
    placeholder: string;
    clipboardDetected: (platformName: string) => string;
    clipboardAction: string;
    invalidUrl: string;
    recentExtractionsPill: (count: number) => string;
  };
  terminal: {
    title: string;
    resolveLabel: string;
    resolveDetail: (platformName: string) => string;
    fetchLabel: string;
    fetchDetail: string;
    readyLabel: string;
    readyDetail: (count: number) => string;
    errorDetail: string;
  };
  diagnostic: {
    invalidTitle: string;
    unsupportedTitle: string;
    pendingTitle: string;
    unreachableTitle: string;
    timeoutTitle: string;
    rateLimitedTitle: string;
    failedTitle: string;
    retry: string;
    newLink: string;
  };
  preview: {
    newExtract: string;
    availableStreams: string;
    saveToGallery: string;
    saveAudio: string;
    saveAllGallery: (count: number, kind: CollectionKind) => string;
    saveCurrentPhoto: (index: number, isVideo?: boolean) => string;
    selectPhotos: (count: number, kind: CollectionKind) => string;
    selectPhotosTitle: (kind: CollectionKind) => string;
    selectAll: string;
    deselectAll: string;
    saveSelected: (count: number) => string;
    downloading: (percent: number) => string;
    savingToGallery: string;
    savingBatch: (current: number, total: number) => string;
    saved: string;
    savedBatch: (count: number) => string;
    share: string;
    slideCounter: (current: number, total: number) => string;
    permissionDenied: string;
    downloadFailed: string;
    invalidMediaPayload: string;
    views: string;
    likes: string;
    quotedBadge: string;
  };
  backgroundDownload: {
    activeTitle: string;
    downloadingSubtitle: (percent: number) => string;
    fetchingSubtitle: string;
    savingSubtitle: string;
    batchSubtitle: (current: number, total: number) => string;
    completedTitle: string;
    completedSingleSubtitle: (album: string) => string;
    completedBatchSubtitle: (count: number, album: string) => string;
    failedTitle: string;
    failedSubtitle: string;
  };
  recents: {
    title: string;
    subtitle: string;
    itemsCount: string;
    clearAll: string;
    confirmClear: string;
    cancel: string;
    filterAll: string;
    emptyTitle: string;
    emptyDesc: string;
    extractNow: string;
    reExtract: string;
    justNow: string;
    minutesAgo: (n: number) => string;
    hoursAgo: (n: number) => string;
    daysAgo: (n: number) => string;
  };
  about: {
    title: string;
    subtitle: string;
    philosophyHeading: string;
    philosophyBody: string;
    guarantees: Array<{ title: string; desc: string }>;
    platformsHeading: string;
    platformsSubtitle: string;
    faqHeading: string;
    faqs: Array<{ q: string; a: string }>;
  };
  support: {
    title: string;
    subtitle: string;
    bmcTitle: string;
    bmcDesc: string;
    bmcBtn: string;
    githubTitle: string;
    githubDesc: string;
    githubBtn: string;
    webTitle: string;
    webDesc: string;
    webBtn: string;
  };
  settings: {
    title: string;
    subtitle: string;
    appearanceTitle: string;
    appearanceDesc: string;
    themeLabel: string;
    themeDark: string;
    themeLight: string;
    languageLabel: string;
    languageEn: string;
    languageAr: string;
    behaviorTitle: string;
    behaviorDesc: string;
    clipboardLabel: string;
    clipboardDesc: string;
    hapticsLabel: string;
    hapticsDesc: string;
    endpointSection: string;
    endpointLabel: string;
    endpointDesc: string;
    endpointReset: string;
    endpointSaved: string;
    storageTitle: string;
    storageDesc: string;
    zeroRetentionBadge: string;
    itemsCached: (count: number) => string;
    noItemsCached: string;
    clearHistoryBtn: string;
    historyCleared: string;
    versionLabel: string;
  };
  update: {
    available: (version: string) => string;
    download: string;
    sectionTitle: string;
    sectionDesc: string;
    currentVersionLabel: (version: string) => string;
    checkNow: string;
    checking: string;
    upToDate: string;
    updateReady: (version: string) => string;
    openReleases: string;
    checkFailed: string;
  };
}

export const en: MobileTranslations = {
  nav: {
    downloader: 'Downloader',
    recents: 'Recents',
    about: 'About',
    philosophy: 'Philosophy',
    platforms: 'Platforms',
    faq: 'FAQ',
    support: 'Support',
    settings: 'Settings',
    activity: 'Activity',
  },
  hero: {
    title: 'Extract raw\nmedia\neffortlessly.',
    placeholder: 'Paste link here...',
    clipboardDetected: (name) => `${name} link in clipboard`,
    clipboardAction: 'Extract',
    invalidUrl: 'Enter a valid link from TikTok, Instagram, Facebook, Pinterest, or X.',
    recentExtractionsPill: (count) => `Recent Extractions (${count})`,
  },
  terminal: {
    title: 'OXIV // TELEMETRY',
    resolveLabel: 'RESOLVE',
    resolveDetail: (name) => `Matched ${name} extraction pipeline`,
    fetchLabel: 'FETCH',
    fetchDetail: 'Querying stateless edge extractor...',
    readyLabel: 'READY',
    readyDetail: (count) => `Payload verified • ${count} format${count === 1 ? '' : 's'} ready`,
    errorDetail: 'Pipeline terminated with diagnostic error',
  },
  diagnostic: {
    invalidTitle: 'Invalid Link',
    unsupportedTitle: 'Unsupported Platform',
    pendingTitle: 'Pipeline Pending',
    unreachableTitle: 'Media Unreachable',
    timeoutTitle: 'Gateway Timeout',
    rateLimitedTitle: 'Rate Limited',
    failedTitle: 'Extraction Failed',
    retry: 'Retry',
    newLink: 'New Link',
  },
  preview: {
    newExtract: 'New Extract',
    availableStreams: 'AVAILABLE STREAMS',
    saveToGallery: 'Save',
    saveAudio: 'Save Audio',
    saveAllGallery: (count, kind) => {
      if (kind === 'videos') return `Save All ${count} Videos to Gallery`;
      if (kind === 'photos') return `Save All ${count} Photos to Gallery`;
      return `Save All ${count} Items to Gallery`;
    },
    saveCurrentPhoto: (idx, isVideo) =>
      isVideo ? `Save Video (#${idx})` : `Save Current (#${idx})`,
    selectPhotos: (count, kind) => {
      if (kind === 'videos') return `Select Videos (${count})`;
      if (kind === 'mixed') return `Select Media (${count})`;
      return `Select Photos (${count})`;
    },
    selectPhotosTitle: (kind) => {
      if (kind === 'videos') return 'Select Videos to Save';
      if (kind === 'photos') return 'Select Photos to Save';
      return 'Select Media to Save';
    },
    selectAll: 'Select All',
    deselectAll: 'Clear',
    saveSelected: (count) => `Save Selected (${count})`,
    downloading: (pct) => (pct > 0 ? `${pct}%` : 'Fetching...'),
    savingToGallery: 'Saving...',
    savingBatch: (cur, total) => `Saving ${cur}/${total}...`,
    saved: 'Saved',
    savedBatch: (count) => `Saved ${count} items to Oxiv album`,
    share: 'Share',
    slideCounter: (cur, total) => `${cur} / ${total}`,
    permissionDenied: 'Gallery permission is required to save media.',
    downloadFailed: 'Download failed. Please try again.',
    invalidMediaPayload: 'The media link expired or returned an invalid file. Try re-extracting the link.',
    views: 'views',
    likes: 'likes',
    quotedBadge: 'QUOTED MEDIA',
  },
  backgroundDownload: {
    activeTitle: 'Oxiv Download',
    downloadingSubtitle: (pct) => `Downloading media (${pct}%)`,
    fetchingSubtitle: 'Fetching media stream...',
    savingSubtitle: 'Saving to gallery...',
    batchSubtitle: (cur, total) => `Downloading ${cur} of ${total}...`,
    completedTitle: 'Download Complete',
    completedSingleSubtitle: (album) => `Saved to ${album} album`,
    completedBatchSubtitle: (count, album) => `Saved ${count} items to ${album} album`,
    failedTitle: 'Download Failed',
    failedSubtitle: 'Open Oxiv to retry.',
  },
  recents: {
    title: 'Recent Extractions',
    subtitle: 'Stored entirely on your device with zero server retention.',
    itemsCount: 'items',
    clearAll: 'Clear All',
    confirmClear: 'Clear all?',
    cancel: 'Cancel',
    filterAll: 'All Platforms',
    emptyTitle: 'No recent extractions yet',
    emptyDesc: 'Your extracted links will appear here for instant one-tap re-extraction.',
    extractNow: 'Extract Media',
    reExtract: 'Re-extract',
    justNow: 'just now',
    minutesAgo: (n) => `${n}m ago`,
    hoursAgo: (n) => `${n}h ago`,
    daysAgo: (n) => `${n}d ago`,
  },
  about: {
    title: 'About Oxiv',
    subtitle: 'High-precision, watermark-free, open media parser protocol.',
    philosophyHeading: 'Monochrome Precision & Zero Retention',
    philosophyBody:
      'Oxiv is a 100% stateless media parser. No database, no user accounts, no tracking cookies, and no media stored on any intermediary server. Every extraction streams directly from the platform CDN to your gallery.',
    guarantees: [
      {
        title: 'Lossless Master Streams',
        desc: 'Extracts highest-bitrate progressive MP4s, original 2048px+ photos, and clean audio streams without re-encoding.',
      },
      {
        title: 'Zero Watermarks & Ads',
        desc: 'Pure technical utility built in Monochrome Gridlines. No popups, no redirects, no paywalls.',
      },
      {
        title: '100% Stateless Privacy',
        desc: 'Extraction history stays strictly inside your device storage and can be wiped in one tap.',
      },
    ],
    platformsHeading: 'Live Supported Platforms',
    platformsSubtitle: 'All 5 extraction pipelines run statelessly on oxivdl.vercel.app.',
    faqHeading: 'Frequently Asked Questions',
    faqs: [
      {
        q: 'Where are downloaded videos and photos saved?',
        a: 'Visual media (videos & photos) are saved directly to your device Gallery inside the Oxiv album. Audio files open the native share/save sheet.',
      },
      {
        q: 'Does Oxiv store my links or downloaded files?',
        a: 'Never. Oxiv has no database and zero logging. Recent Extractions are saved strictly locally on your device.',
      },
      {
        q: 'Why can some private posts not be extracted?',
        a: 'Because Oxiv is 100% cookie-free and never asks for your social logins, it can only extract publicly accessible posts.',
      },
    ],
  },
  support: {
    title: 'Support Oxiv',
    subtitle: 'Oxiv is free, open-source, and ad-free. Help keep the parser running.',
    bmcTitle: 'Buy Me a Coffee',
    bmcDesc: 'Support ongoing extractor maintenance and hosting.',
    bmcBtn: 'Support on Buy Me a Coffee',
    githubTitle: 'Star on GitHub',
    githubDesc: 'Explore the AGPL-3.0 open-source codebase or report an issue.',
    githubBtn: 'Open GitHub Repository',
    webTitle: 'Web Version',
    webDesc: 'Use Oxiv directly from any desktop or mobile browser.',
    webBtn: 'Open oxivdl.vercel.app',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Configure appearance, language, native behavior, and local storage.',
    appearanceTitle: 'Appearance & Language',
    appearanceDesc: 'Customize your Monochrome Gridlines interface.',
    themeLabel: 'Theme',
    themeDark: 'Dark',
    themeLight: 'Light',
    languageLabel: 'Language',
    languageEn: 'English',
    languageAr: 'العربية',
    behaviorTitle: 'Mobile Behavior',
    behaviorDesc: 'Native ergonomics for clipboard detection and haptic response.',
    clipboardLabel: 'Smart Clipboard',
    clipboardDesc: 'Detect supported social links automatically on app focus',
    hapticsLabel: 'Haptic Feedback',
    hapticsDesc: 'Subtle tactile feedback on actions and completion',
    endpointSection: 'Extraction Server',
    endpointLabel: 'API Base URL',
    endpointDesc: 'Points directly to your stateless Oxiv deployment.',
    endpointReset: 'Reset Default',
    endpointSaved: 'Saved',
    storageTitle: 'Client-Side Local Storage',
    storageDesc: 'Recent extraction history is stored only on this device. Zero server retention.',
    zeroRetentionBadge: 'ZERO-RETENTION',
    itemsCached: (count) => `${count} items cached locally`,
    noItemsCached: 'No items cached',
    clearHistoryBtn: 'Clear History',
    historyCleared: 'History Cleared',
    versionLabel: 'SPEC 2.0 • MONOCHROME GRIDLINES • OXIV MOBILE',
  },
  update: {
    available: (version) => `Update v${version} available`,
    download: 'Download',
    sectionTitle: 'App Updates',
    sectionDesc: 'Check GitHub Releases for the latest signed Oxiv Mobile APK.',
    currentVersionLabel: (version) => `Installed: v${version}`,
    checkNow: 'Check for Updates',
    checking: 'Checking...',
    upToDate: 'You are on the latest version',
    updateReady: (version) => `v${version} is available on GitHub`,
    openReleases: 'Open Releases',
    checkFailed: 'Could not reach GitHub Releases',
  },
};

export const ar: MobileTranslations = {
  nav: {
    downloader: 'المحمّل',
    recents: 'السجل',
    about: 'عن Oxiv',
    philosophy: 'الفلسفة',
    platforms: 'المنصات',
    faq: 'الأسئلة الشائعة',
    support: 'الدعم',
    settings: 'الإعدادات',
    activity: 'النشاط',
  },
  hero: {
    title: 'استخرج الوسائط\nالخام\nبكل سهولة.',
    placeholder: 'الصق الرابط هنا...',
    clipboardDetected: (name) => `رابط ${name} في الحافظة`,
    clipboardAction: 'استخراج',
    invalidUrl: 'أدخل رابطاً صحيحاً من TikTok أو Instagram أو Facebook أو Pinterest أو X.',
    recentExtractionsPill: (count) => `السجل الأخير (${count})`,
  },
  terminal: {
    title: 'OXIV // سجل الاستخراج',
    resolveLabel: 'تحليل',
    resolveDetail: (name) => `تم التعرف على منصة ${name}`,
    fetchLabel: 'جلب',
    fetchDetail: 'جاري الاتصال بمحرك الاستخراج...',
    readyLabel: 'جاهز',
    readyDetail: (count) => `تم التحقق • ${count} صيغ جاهزة للتحميل`,
    errorDetail: 'توقف المسار برسالة تشخيصية',
  },
  diagnostic: {
    invalidTitle: 'رابط غير صالح',
    unsupportedTitle: 'منصة غير مدعومة',
    pendingTitle: 'قيد التطوير',
    unreachableTitle: 'الوسائط غير متاحة',
    timeoutTitle: 'انتهت مهلة الاتصال',
    rateLimitedTitle: 'تم تجاوز الحد المسموح',
    failedTitle: 'فشل الاستخراج',
    retry: 'إعادة المحاولة',
    newLink: 'رابط جديد',
  },
  preview: {
    newExtract: 'استخراج جديد',
    availableStreams: 'الصيغ المتاحة',
    saveToGallery: 'حفظ',
    saveAudio: 'حفظ الصوت',
    saveAllGallery: (count, kind) => {
      if (kind === 'videos') return `حفظ كل الفيديوهات (${count}) في المعرض`;
      if (kind === 'photos') return `حفظ كل الصور (${count}) في المعرض`;
      return `حفظ الكل (${count}) في المعرض`;
    },
    saveCurrentPhoto: (idx, isVideo) =>
      isVideo ? `حفظ الفيديو (#${idx})` : `حفظ الحالية (#${idx})`,
    selectPhotos: (count, kind) => {
      if (kind === 'videos') return `اختيار فيديوهات (${count})`;
      if (kind === 'mixed') return `اختيار عناصر (${count})`;
      return `اختيار صور (${count})`;
    },
    selectPhotosTitle: (kind) => {
      if (kind === 'videos') return 'اختر الفيديوهات للحفظ';
      if (kind === 'photos') return 'اختر الصور للحفظ';
      return 'اختر العناصر للحفظ';
    },
    selectAll: 'تحديد الكل',
    deselectAll: 'إلغاء التحديد',
    saveSelected: (count) => `حفظ المحدد (${count})`,
    downloading: (pct) => (pct > 0 ? `${pct}%` : 'جاري التحميل...'),
    savingToGallery: 'جاري الحفظ...',
    savingBatch: (cur, total) => `حفظ ${cur} من ${total}...`,
    saved: 'تم الحفظ',
    savedBatch: (count) => `تم حفظ ${count} عناصر في ألبوم Oxiv`,
    share: 'مشاركة',
    slideCounter: (cur, total) => `${cur} / ${total}`,
    permissionDenied: 'يلزم منح إذن الوصول للمعرض لحفظ الوسائط.',
    downloadFailed: 'فشل التحميل. حاول مرة أخرى.',
    invalidMediaPayload: 'انتهت صلاحية رابط الوسائط أو أعاد السيرفر ملفاً غير صالح. جرّب إعادة الاستخراج.',
    views: 'مشاهدة',
    likes: 'إعجاب',
    quotedBadge: 'وسائط مقتبسة',
  },
  backgroundDownload: {
    activeTitle: 'تحميل Oxiv',
    downloadingSubtitle: (pct) => `جاري التحميل (${pct}%)`,
    fetchingSubtitle: 'جاري جلب الوسائط...',
    savingSubtitle: 'جاري الحفظ في المعرض...',
    batchSubtitle: (cur, total) => `جاري تحميل ${cur} من ${total}...`,
    completedTitle: 'اكتمل التحميل',
    completedSingleSubtitle: (album) => `تم الحفظ في ألبوم ${album}`,
    completedBatchSubtitle: (count, album) => `تم حفظ ${count} عناصر في ألبوم ${album}`,
    failedTitle: 'فشل التحميل',
    failedSubtitle: 'افتح Oxiv لإعادة المحاولة.',
  },
  recents: {
    title: 'السجل الأخير',
    subtitle: 'محفوظ بالكامل على جهازك فقط بدون أي تخزين على السيرفر.',
    itemsCount: 'عنصر',
    clearAll: 'مسح الكل',
    confirmClear: 'مسح الكل؟',
    cancel: 'إلغاء',
    filterAll: 'كل المنصات',
    emptyTitle: 'لا توجد عمليات استخراج سابقة',
    emptyDesc: 'الروابط التي تستخرجها ستظهر هنا لإعادة الاستخراج بضغطة واحدة.',
    extractNow: 'استخراج وسائط',
    reExtract: 'إعادة استخراج',
    justNow: 'الآن',
    minutesAgo: (n) => `منذ ${n} د`,
    hoursAgo: (n) => `منذ ${n} س`,
    daysAgo: (n) => `منذ ${n} ي`,
  },
  about: {
    title: 'عن Oxiv',
    subtitle: 'محرك استخراج وسائط مفتوح المصدر، عالي الدقة، وبدون علامات مائية.',
    philosophyHeading: 'دقة أحادية وخصوصية بدون تخزين',
    philosophyBody:
      'Oxiv يعمل بدون حالة تماماً (Stateless 100%). لا توجد قاعدة بيانات أو حسابات أو تتبع أو تخزين للملفات على أي خادم وسيط. كل عملية تحميل تتدفق مباشرة إلى معرض جهازك.',
    guarantees: [
      {
        title: 'جودة أصلية بدون ضغط',
        desc: 'يستخرج أعلى جودة فيديو MP4 وصور أصلية بدقة كاملة وملفات صوت نظيفة بدون إعادة ترميز.',
      },
      {
        title: 'بدون إعلانات أو علامات مائية',
        desc: 'أداة تقنية نقية بتصميم Monochrome Gridlines بدون نوافذ منبثقة أو تحويلات مزعجة.',
      },
      {
        title: 'خصوصية محلية بالكامل',
        desc: 'سجل الاستخراج محفوظ على جهازك فقط ويمكنك مسحه بضغطة واحدة.',
      },
    ],
    platformsHeading: 'المنصات المدعومة حالياً',
    platformsSubtitle: 'جميع محركات الاستخراج الـ 5 تعمل مباشرة عبر oxivdl.vercel.app.',
    faqHeading: 'الأسئلة الشائعة',
    faqs: [
      {
        q: 'أين تُحفظ الفيديوهات والصور بعد التحميل؟',
        a: 'تُحفظ الفيديوهات والصور مباشرة في المعرض داخل ألبوم Oxiv، أما ملفات الصوت فتفتح قائمة الحفظ والمشاركة الأصلية.',
      },
      {
        q: 'هل يحتفظ Oxiv بالروابط أو الملفات؟',
        a: 'أبداً. لا توجد قاعدة بيانات ولا سجلات خادم. السجل الأخير محفوظ محلياً على جهازك فقط.',
      },
      {
        q: 'لماذا لا يمكن استخراج بعض المنشورات الخاصة؟',
        a: 'لأن Oxiv لا يطلب تسجيل دخولك ولا يستخدم Cookies، فيمكنه استخراج المنشورات العامة فقط.',
      },
    ],
  },
  support: {
    title: 'ادعم Oxiv',
    subtitle: 'Oxiv مجاني ومفتوح المصدر وبدون إعلانات. ساعد في استمرار تطويره.',
    bmcTitle: 'Buy Me a Coffee',
    bmcDesc: 'ادعم استمرار صيانة محركات الاستخراج وتطوير المشروع.',
    bmcBtn: 'الدعم عبر Buy Me a Coffee',
    githubTitle: 'نجمة على GitHub',
    githubDesc: 'تصفح الكود المصدري المفتوح أو أبلغ عن مشكلة.',
    githubBtn: 'فتح مستودع GitHub',
    webTitle: 'نسخة الويب',
    webDesc: 'استخدم Oxiv مباشرة من أي متصفح.',
    webBtn: 'فتح oxivdl.vercel.app',
  },
  settings: {
    title: 'الإعدادات',
    subtitle: 'تحكم في المظهر واللغة وسلوك التطبيق والتخزين المحلي.',
    appearanceTitle: 'المظهر واللغة',
    appearanceDesc: 'خصّص واجهة Monochrome Gridlines كما تفضل.',
    themeLabel: 'المظهر',
    themeDark: 'داكن',
    themeLight: 'فاتح',
    languageLabel: 'اللغة',
    languageEn: 'English',
    languageAr: 'العربية',
    behaviorTitle: 'سلوك الموبايل',
    behaviorDesc: 'تحكم في اكتشاف الحافظة الذكي والاهتزاز التفاعلي.',
    clipboardLabel: 'الحافظة الذكية',
    clipboardDesc: 'اكتشاف الروابط المدعومة تلقائياً عند فتح التطبيق',
    hapticsLabel: 'الاهتزاز التفاعلي',
    hapticsDesc: 'اهتزاز خفيف عند اللصق واكتمال التحميل',
    endpointSection: 'سيرفر الاستخراج',
    endpointLabel: 'رابط الـ API الأساسي',
    endpointDesc: 'متصل مباشرة بموقع Oxiv الخاص بك على Vercel.',
    endpointReset: 'استعادة الافتراضي',
    endpointSaved: 'تم الحفظ',
    storageTitle: 'التخزين المحلي على الجهاز',
    storageDesc: 'سجل الاستخراج محفوظ محلياً على جهازك فقط بدون أي تخزين على السيرفر.',
    zeroRetentionBadge: 'بدون تخزين سحابي',
    itemsCached: (count) => `${count} عناصر محفوظة محلياً`,
    noItemsCached: 'لا توجد عناصر محفوظة',
    clearHistoryBtn: 'مسح السجل',
    historyCleared: 'تم مسح السجل',
    versionLabel: 'SPEC 2.0 • MONOCHROME GRIDLINES • OXIV MOBILE',
  },
  update: {
    available: (version) => `تحديث جديد v${version} متاح`,
    download: 'تحميل',
    sectionTitle: 'تحديثات التطبيق',
    sectionDesc: 'تحقق من إصدارات GitHub للحصول على أحدث نسخة من تطبيق Oxiv.',
    currentVersionLabel: (version) => `الإصدار المثبّت: v${version}`,
    checkNow: 'تحقق من التحديثات',
    checking: 'جاري الفحص...',
    upToDate: 'تستخدم أحدث إصدار متاح',
    updateReady: (version) => `الإصدار v${version} متاح على GitHub`,
    openReleases: 'فتح الإصدارات',
    checkFailed: 'تعذر الاتصال بـ GitHub',
  },
};

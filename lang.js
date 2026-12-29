// Every word the app shows, in both languages.
const Words = {
  ar: {
    add: 'أضف أغاني', find: 'البحث وقائمة الأغاني', prefs: 'الإعدادات', rail: 'أغلفة الأغاني', fav: 'المفضلة', edit: 'تعديل الأغنية',
    seek: 'موضع التشغيل', shuffle: 'تشغيل عشوائي', prev: 'السابقة', next: 'التالية', repeat: 'تكرار الأغنية', play: 'تشغيل', pause: 'إيقاف مؤقت',
    emptyT: 'ما فيه أغاني بعد', emptyP: 'أضف ملفات صوت (MP3 أو M4A أو WAV أو FLAC) أو مقاطع فيديو.',
    songs: 'الأغاني', close: 'إغلاق', hint: 'اسم الأغنية أو الفنان', search: 'بحث', all: 'الكل', noHit: 'ما فيه نتائج.', noFav: 'ما فيه مفضلة بعد. اضغط القلب تحت أي غلاف.',
    name: 'الاسم', artist: 'الفنان', save: 'حفظ', newCover: 'غيّر الغلاف', del: 'حذف', sure: 'اضغط مرة ثانية للحذف',
    lang: 'اللغة', bg: 'الخلفية', dim: 'التعتيم', store: 'التخزين', keep: 'الأغاني محفوظة في هذا الجهاز فقط. احتفظ بنسخة من ملفاتك، لأن النظام ممكن يمسح بيانات الموقع.',
    instT: 'التثبيت على الآيفون', instP: 'من Safari اضغط زر المشاركة، ثم "إضافة إلى الشاشة الرئيسية". افتح التطبيق من الأيقونة قبل ما تضيف أغانيك.',
    unknown: 'فنان غير معروف', gone: 'ملف الأغنية غير موجود في التخزين', again: 'اضغط تشغيل مرة ثانية', noRead: 'تعذّرت قراءة ملف الأغنية', noPlay: 'تعذّر التشغيل', format: 'الجهاز ما يدعم صيغة هذا الملف',
    noImg: 'تعذّرت قراءة الصورة', noSave: 'تعذّر الحفظ', noDel: 'تعذّر الحذف', deleted: 'انحذفت الأغنية',
    byCover: 'لون الغلاف', pic: 'صورة من جهازك', pic2: 'غيّر الصورة', tints: ['أخضر بحري', 'طوبي', 'أزرق', 'توتي', 'أسود'],
    adding: (n, m) => `جاري الإضافة ${n} من ${m}`, added: n => `انضافت الأغاني: ${n}`, dup: n => `موجودة من قبل: ${n}`, bad: n => `ملفات غير مدعومة: ${n}`, full: 'توقفت الإضافة، المساحة ما تكفي', temp: 'المتصفح منع الحفظ، بتختفي عند الإغلاق',
    used: (n, mb) => `أغانيك: ${n}، وحجمها ${mb} ميغابايت.`, noStore: ' المتصفح منع الحفظ الدائم هنا.', comma: '، ',
    demo: 'مقطع تجريبي', demos: ['موج الفجر', 'شارع الليل', 'آخر الصيف']
  },
  en: {
    add: 'Add songs', find: 'Search and song list', prefs: 'Settings', rail: 'Song sleeves', fav: 'Favorites', edit: 'Edit song',
    seek: 'Playback position', shuffle: 'Shuffle', prev: 'Previous', next: 'Next', repeat: 'Repeat song', play: 'Play', pause: 'Pause',
    emptyT: 'No songs yet', emptyP: 'Add audio files (MP3, M4A, WAV or FLAC) or videos.',
    songs: 'Songs', close: 'Close', hint: 'Song or artist', search: 'Search', all: 'All', noHit: 'No results.', noFav: 'No favorites yet. Tap the heart under any sleeve.',
    name: 'Title', artist: 'Artist', save: 'Save', newCover: 'Change cover', del: 'Delete', sure: 'Tap again to delete',
    lang: 'Language', bg: 'Background', dim: 'Dimming', store: 'Storage', keep: 'Songs are saved on this device only. Keep a copy of your files, because the system can clear website data.',
    instT: 'Install on iPhone', instP: 'In Safari, tap the Share button, then "Add to Home Screen". Open the app from its icon before you add your songs.',
    unknown: 'Unknown artist', gone: 'This song\'s file is missing from storage', again: 'Tap play again', noRead: 'Couldn\'t read this song\'s file', noPlay: 'Couldn\'t play this song', format: 'This device can\'t play this file format',
    noImg: 'Couldn\'t read the image', noSave: 'Couldn\'t save', noDel: 'Couldn\'t delete', deleted: 'Song deleted',
    byCover: 'Cover color', pic: 'Your own image', pic2: 'Change image', tints: ['Sea green', 'Brick', 'Blue', 'Berry', 'Black'],
    adding: (n, m) => `Adding ${n} of ${m}`, added: n => `Songs added: ${n}`, dup: n => `Already here: ${n}`, bad: n => `Unsupported files: ${n}`, full: 'Stopped, not enough space', temp: 'the browser blocked saving, so they will be gone when you close this',
    used: (n, mb) => `Your songs: ${n}, using ${mb} MB.`, noStore: ' The browser blocked permanent storage here.', comma: ', ',
    demo: 'Sample tune', demos: ['Dawn Tide', 'Night Street', 'Late Summer']
  }
};

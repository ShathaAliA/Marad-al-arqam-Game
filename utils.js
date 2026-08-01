/* ====================================================================
   utils.js — الدوال المساعدة لمشروع "مارد الأرقام"
   --------------------------------------------------------------------
   يحتوي هذا الملف على دوال رياضية ومنطقية عامة تُستخدم عبر اللعبة:
   - التحقق من الأعداد الأولية / المربعات الكاملة / المكعبات الكاملة.
   - حساب مجموع أرقام عدد.
   - دوال عشوائية واختيار عناصر.
   - تنسيق الوقت والأرقام بالعربية.
   - تخزين محلي (LocalStorage) للإحصائيات والإنجازات.
   جميع التعليقات باللغة العربية.
   ==================================================================== */

/* نُصدّر الكائن العام Utils ليكون متاحًا في المتصفح (window.Utils) */
(function (global) {
  'use strict';

  /* ==================================================================
     القسم 1: دوال رياضية مساعدة
     ================================================================== */

  /**
   * التحقق هل العدد أوليًا.
   * @param {number} n العدد المراد فحصه.
   * @returns {boolean} true إذا كان أوليًا.
   */
  function isPrime(n) {
    if (n < 2) return false;
    if (n === 2) return true;
    if (n % 2 === 0) return false;
    const limit = Math.floor(Math.sqrt(n));
    for (let i = 3; i <= limit; i += 2) {
      if (n % i === 0) return false;
    }
    return true;
  }

  /**
   * التحقق هل العدد مربعًا كاملًا (مثل 1، 4، 9، 16...).
   * @param {number} n العدد.
   * @returns {boolean}
   */
  function isPerfectSquare(n) {
    if (n < 0) return false;
    const root = Math.round(Math.sqrt(n));
    return root * root === n;
  }

  /**
   * التحقق هل العدد مكعبًا كاملًا (مثل 1، 8، 27، 64...).
   * @param {number} n العدد.
   * @returns {boolean}
   */
  function isPerfectCube(n) {
    if (n < 0) return false;
    const root = Math.round(Math.cbrt(n));
    return root * root * root === n;
  }

  /**
   * حساب مجموع أرقام العدد (مثل 123 => 6).
   * @param {number} n العدد.
   * @returns {number} مجموع الأرقام.
   */
  function digitSum(n) {
    return String(Math.abs(n))
      .split('')
      .reduce((sum, d) => sum + Number(d), 0);
  }

  /**
   * التحقق هل العدد يقبل القسمة على قيمة معينة.
   * @param {number} n العدد.
   * @param {number} divisor القاسم.
   * @returns {boolean}
   */
  function isDivisibleBy(n, divisor) {
    return divisor !== 0 && n % divisor === 0;
  }

  /**
   * إرجاع آخر رقم في العدد.
   * @param {number} n العدد.
   * @returns {number} الرقم الأخير.
   */
  function lastDigit(n) {
    return Math.abs(n) % 10;
  }

  /* ==================================================================
     القسم 2: دوال عشوائية
     ================================================================== */

  /**
   * عدد صحيح عشوائي بين min و max (شامل).
   * @param {number} min الحد الأدنى.
   * @param {number} max الحد الأعلى.
   * @returns {number}
   */
  function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  /**
   * اختيار عنصر عشوائي من مصفوفة.
   * @param {Array} arr المصفوفة.
   * @returns {*} عنصر عشوائي.
   */
  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  /**
   * خلط مصفوفة (Fisher–Yates) وإرجاع نسخة جديدة.
   * @param {Array} arr المصفوفة.
   * @returns {Array} مصفوفة مخلوطة.
   */
  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  /* ==================================================================
     القسم 3: تنسيق العرض
     ================================================================== */

  /**
   * تنسيق الوقت من الثواني إلى صيغة دقائق:ثواني.
   * @param {number} seconds إجمالي الثواني.
   * @returns {string} مثل "02:35".
   */
  function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  /**
   * تنسيق رقم بالعربية مع فواصل الآلاف.
   * @param {number} n الرقم.
   * @returns {string}
   */
  function formatNumber(n) {
    return new Intl.NumberFormat('ar-EG').format(n);
  }

  /* ==================================================================
     القسم 4: التخزين المحلي (LocalStorage)
     ================================================================== */

  /** مفتاح التخزين العام للعبة */
  const STORAGE_KEY = 'marad_al_arqam_data';

  /**
   * قراءة البيانات المحفوظة.
   * @returns {Object} بيانات محفوظة أو كائن فارغ.
   */
  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      console.warn('تعذّر قراءة البيانات المحفوظة:', e);
      return {};
    }
  }

  /**
   * حفظ البيانات.
   * @param {Object} data البيانات المراد حفظها.
   */
  function saveData(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.warn('تعذّر حفظ البيانات:', e);
    }
  }

  /* ==================================================================
     القسم 5: دوال عامة
     ================================================================== */

  /**
   * تأخير لعدد من المللي ثانية (يُستخدم مع await).
   * @param {number} ms المللي ثانية.
   * @returns {Promise<void>}
   */
  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * تقييد قيمة بين حدّين.
   * @param {number} value القيمة.
   * @param {number} min الحد الأدنى.
   * @param {number} max الحد الأعلى.
   * @returns {number}
   */
  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  /**
   * حساب لوغاريتم الأساس 2 (مفيد لحساب المعلومات).
   * @param {number} n القيمة.
   * @returns {number}
   */
  function log2(n) {
    return n <= 0 ? 0 : Math.log2(n);
  }

  /* ==================================================================
     تصدير الكائن العام
     ================================================================== */

  global.Utils = {
    // رياضيات
    isPrime,
    isPerfectSquare,
    isPerfectCube,
    digitSum,
    isDivisibleBy,
    lastDigit,
    // عشوائي
    randomInt,
    pickRandom,
    shuffle,
    // تنسيق
    formatTime,
    formatNumber,
    // تخزين
    loadData,
    saveData,
    // عام
    delay,
    clamp,
    log2,
  };
})(window);
/* ====================================================================
   questions.js — مولّد الأسئلة لمشروع "مارد الأرقام"
   --------------------------------------------------------------------
   يُولّد هذا الملف مجموعة كبيرة من الأسئلة الرياضية الممكنة،
   ويوفّر لكل سؤال:
     - نص السؤال بالعربية.
     - دالة predicate تُحدّد إن كان الرقم يحقق الشرط.
   يُستخدم هذا الملف من قبل algorithm.js لتقييم الأسئلة واختيار
   السؤال الأفضل (أكبر Information Gain).
   جميع التعليقات باللغة العربية.
   ==================================================================== */

(function (global) {
  'use strict';

  /* ==================================================================
     القسم 1: أنواع الأسئلة المدعومة
     ------------------------------------------------------------------
     كل سؤال = { id, text, predicate(n)=>boolean, params }
     نُولّد الأسئلة ديناميكيًا بناءً على المجال الحالي.
     ================================================================== */

  /**
   * توليد أسئلة المقارنة (أكبر من / أصغر من X).
   * نختار نقاط تقسيم ذكية: الوسط، الأثلاث، الأرباع، ونقاط عشوائية.
   * @param {number} min الحد الأدنى للمجال.
   * @param {number} max الحد الأعلى للمجال.
   * @returns {Array} قائمة أسئلة.
   */
  function generateComparisonQuestions(min, max) {
    const questions = [];
    const span = max - min + 1;

    // نقاط التقسيم الأساسية
    const points = new Set();

    // الوسط
    points.add(Math.floor((min + max) / 2));

    // الأثلاث
    points.add(min + Math.floor(span / 3));
    points.add(min + Math.floor((2 * span) / 3));

    // الأرباع
    points.add(min + Math.floor(span / 4));
    points.add(min + Math.floor((3 * span) / 4));

    // نقاط عشوائية إضافية لتوفير تنوّع
    const randomCount = Math.min(6, Math.max(2, Math.floor(Math.log2(span))));
    for (let i = 0; i < randomCount; i++) {
      points.add(Utils.randomInt(min + 1, max - 1));
    }

    points.forEach((x) => {
      // تجنّب النقاط الطرفية
      if (x <= min || x >= max) return;
      // سؤال: هل الرقم أكبر من X؟
      questions.push({
        id: `gt_${x}`,
        text: `هل رقمك أكبر من ${x}؟`,
        type: 'comparison',
        predicate: (n) => n > x,
        params: { x },
      });
      // سؤال: هل الرقم أصغر من X؟
      questions.push({
        id: `lt_${x}`,
        text: `هل رقمك أصغر من ${x}؟`,
        type: 'comparison',
        predicate: (n) => n < x,
        params: { x },
      });
    });

    return questions;
  }

  /**
   * توليد أسئلة الزوجية والفردية.
   * @returns {Array}
   */
  function generateParityQuestions() {
    return [
      {
        id: 'even',
        text: 'هل رقمك عدد زوجي؟',
        type: 'parity',
        predicate: (n) => n % 2 === 0,
      },
      {
        id: 'odd',
        text: 'هل رقمك عدد فردي؟',
        type: 'parity',
        predicate: (n) => n % 2 !== 0,
      },
    ];
  }

  /**
   * توليد أسئلة القسمة على أعداد مختلفة.
   * @param {number} min
   * @param {number} max
   * @returns {Array}
   */
  function generateDivisibilityQuestions(min, max) {
    // قواسم مفيدة: 3، 4، 5، 6، 7، 8، 9، 10، 11، 12، 13، 15، 20، 25
    const divisors = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 20, 25];
    const questions = [];

    divisors.forEach((d) => {
      // نُضيف السؤال فقط إذا كان مفيدًا (أي يوجد تنوّع في المجال)
      questions.push({
        id: `div_${d}`,
        text: `هل رقمك يقبل القسمة على ${d}؟`,
        type: 'divisibility',
        predicate: (n) => Utils.isDivisibleBy(n, d),
        params: { divisor: d },
      });
    });

    return questions;
  }

  /**
   * توليد أسئلة الخصائص الرقمية المتقدمة.
   * @returns {Array}
   */
  function generatePropertyQuestions() {
    return [
      {
        id: 'prime',
        text: 'هل رقمك عدد أولي؟',
        type: 'property',
        predicate: (n) => Utils.isPrime(n),
      },
      {
        id: 'perfect_square',
        text: 'هل رقمك مربع كامل؟',
        type: 'property',
        predicate: (n) => Utils.isPerfectSquare(n),
      },
      {
        id: 'perfect_cube',
        text: 'هل رقمك مكعب كامل؟',
        type: 'property',
        predicate: (n) => Utils.isPerfectCube(n),
      },
    ];
  }

  /**
   * توليد أسئلة الرقم الأخير.
   * @returns {Array}
   */
  function generateLastDigitQuestions() {
    const questions = [];
    // هل آخر رقم زوجي؟
    questions.push({
      id: 'last_even',
      text: 'هل آخر رقم في رقمك زوجي؟',
      type: 'lastdigit',
      predicate: (n) => Utils.lastDigit(n) % 2 === 0,
    });
    // هل آخر رقم أكبر من 5؟
    questions.push({
      id: 'last_gt5',
      text: 'هل آخر رقم في رقمك أكبر من 5؟',
      type: 'lastdigit',
      predicate: (n) => Utils.lastDigit(n) > 5,
    });
    return questions;
  }

  /**
   * توليد أسئلة مجموع الأرقام.
   * @param {number} min
   * @param {number} max
   * @returns {Array}
   */
  function generateDigitSumQuestions(min, max) {
    const questions = [];
    // عتبات مجموع الأرقام الشائعة
    const thresholds = [5, 7, 9, 10, 12, 15, 18, 20, 25];

    thresholds.forEach((t) => {
      questions.push({
        id: `dsum_gt_${t}`,
        text: `هل مجموع أرقام رقمك أكبر من ${t}؟`,
        type: 'digitsum',
        predicate: (n) => Utils.digitSum(n) > t,
        params: { threshold: t },
      });
    });

    return questions;
  }

  /**
   * توليد أسئلة الثلث (هل يقع في الثلث الأول/الأخير؟).
   * @param {number} min
   * @param {number} max
   * @returns {Array}
   */
  function generateThirdQuestions(min, max) {
    const span = max - min + 1;
    const t1 = min + Math.floor(span / 3);
    const t2 = min + Math.floor((2 * span) / 3);

    return [
      {
        id: 'first_third',
        text: 'هل يقع رقمك داخل الثلث الأول من المجال؟',
        type: 'third',
        predicate: (n) => n <= t1,
        params: { boundary: t1 },
      },
      {
        id: 'last_third',
        text: 'هل يقع رقمك داخل الثلث الأخير من المجال؟',
        type: 'third',
        predicate: (n) => n >= t2,
        params: { boundary: t2 },
      },
    ];
  }

  /* ==================================================================
     القسم 2: التجميع الرئيسي
     ================================================================== */

  /**
   * توليد جميع الأسئلة الممكنة للمجال الحالي.
   * @param {number} min الحد الأدنى.
   * @param {number} max الحد الأعلى.
   * @returns {Array} قائمة الأسئلة.
   */
  function generateAllQuestions(min, max) {
    return [
      ...generateComparisonQuestions(min, max),
      ...generateParityQuestions(),
      ...generateDivisibilityQuestions(min, max),
      ...generatePropertyQuestions(),
      ...generateLastDigitQuestions(),
      ...generateDigitSumQuestions(min, max),
      ...generateThirdQuestions(min, max),
    ];
  }

  /* ==================================================================
     تصدير الكائن العام
     ================================================================== */

  global.Questions = {
    generateAllQuestions,
    // تصدير المولّدات الفردية للاختبار والتوسعة
    generateComparisonQuestions,
    generateParityQuestions,
    generateDivisibilityQuestions,
    generatePropertyQuestions,
    generateLastDigitQuestions,
    generateDigitSumQuestions,
    generateThirdQuestions,
  };
})(window);
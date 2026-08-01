/* ====================================================================
   algorithm.js — منطق الذكاء الاصطناعي لمارد الأرقام
   --------------------------------------------------------------------
   يُدير هذا الملف:
     - مجموعة الأرقام المحتملة (candidates).
     - تقييم الأسئلة وحساب Information Gain.
     - اختيار السؤال الأفضل وفق مستوى الصعوبة.
     - تحديث المجموعة بعد إجابة اللاعب.
   مستويات الصعوبة:
     - easy   : بحث ثنائي بسيط.
     - smart  : Information Gain على الأسئلة المولّدة.
     - genie  : توليد ديناميكي + اختيار السؤال الأفضل تقسيمًا.
   جميع التعليقات باللغة العربية.
   ==================================================================== */

(function (global) {
  'use strict';

  /* ==================================================================
     القسم 1: بناء كائن الخوارزمية
     ================================================================== */

  /**
   * إنشاء نسخة جديدة من الخوارزمية.
   * @param {Object} options { min, max, difficulty }
   * @returns {Object} كائن الخوارزمية.
   */
  function create(options) {
    const min = Number(options.min);
    const max = Number(options.max);
    const difficulty = options.difficulty || 'genie';

    // بناء قائمة الأرقام المحتملة
    let candidates = [];
    for (let n = min; n <= max; n++) {
      candidates.push(n);
    }

    // سجل الأسئلة السابقة (لتجنّب التكرار)
    const askedIds = new Set();

    // سجل تقلّص الاحتمالات بعد كل سؤال (للإحصائيات)
    const history = [{ question: null, count: candidates.length }];

    return {
      min,
      max,
      difficulty,
      candidates,
      askedIds,
      history,

      /* ----------------------------------------------------------
         إرجاع عدد الاحتمالات الحالي.
         ---------------------------------------------------------- */
      count() {
        return this.candidates.length;
      },

      /* ----------------------------------------------------------
         إرجاع المجال الحالي [min, max] الفعلي ضمن المرشحين.
         ---------------------------------------------------------- */
      range() {
        if (this.candidates.length === 0) return [null, null];
        return [this.candidates[0], this.candidates[this.candidates.length - 1]];
      },

      /* ----------------------------------------------------------
         هل تبقّى احتمال واحد فقط؟
         ---------------------------------------------------------- */
      isSolved() {
        return this.candidates.length === 1;
      },

      /* ----------------------------------------------------------
         إرجاع الرقم النهائي (إذا حُلّ).
         ---------------------------------------------------------- */
      answer() {
        return this.candidates.length === 1 ? this.candidates[0] : null;
      },

      /* ----------------------------------------------------------
         اختيار السؤال التالي وفق مستوى الصعوبة.
         ---------------------------------------------------------- */
      nextQuestion() {
        if (this.candidates.length <= 1) return null;

        let question = null;

        switch (this.difficulty) {
          case 'easy':
            question = this._binarySearchQuestion();
            break;
          case 'smart':
            question = this._infoGainQuestion(false);
            break;
          case 'genie':
          default:
            question = this._infoGainQuestion(true);
            break;
        }

        if (question) {
          this.askedIds.add(question.id);
        }
        return question;
      },

      /* ----------------------------------------------------------
         تحديث المرشحين بعد إجابة اللاعب.
         @param {Object} question السؤال المطروح.
         @param {boolean} answer إجابة اللاعب (true=نعم).
         ---------------------------------------------------------- */
      applyAnswer(question, answer) {
        // الإجابة true تعني أن الرقم يحقق predicate
        this.candidates = this.candidates.filter((n) =>
          answer ? question.predicate(n) : !question.predicate(n)
        );
        // تسجيل تقلّص الاحتمالات
        this.history.push({ question: question.text, count: this.candidates.length });
      },

      /* ----------------------------------------------------------
         السؤال الأفضل في اللعبة (أكثر سؤال استبعد أرقامًا).
         ---------------------------------------------------------- */
      bestQuestion() {
        let best = null;
        let maxDrop = 0;
        for (let i = 1; i < this.history.length; i++) {
          const drop = this.history[i - 1].count - this.history[i].count;
          if (drop > maxDrop) {
            maxDrop = drop;
            best = this.history[i].question;
          }
        }
        return { text: best, eliminated: maxDrop };
      },

      /* ----------------------------------------------------------
         (داخلي) سؤال بحث ثنائي: هل الرقم أكبر من الوسط؟
         ---------------------------------------------------------- */
      _binarySearchQuestion() {
        const [lo, hi] = this.range();
        const mid = Math.floor((lo + hi) / 2);
        const id = `gt_${mid}`;
        // إن طُرح نفس السؤال من قبل نُولّد بديلًا قريبًا
        let x = mid;
        while (this.askedIds.has(`gt_${x}`) && x < hi) x++;
        return {
          id: `gt_${x}`,
          text: `هل رقمك أكبر من ${x}؟`,
          type: 'comparison',
          predicate: (n) => n > x,
          params: { x },
        };
      },

      /* ----------------------------------------------------------
         (داخلي) اختيار السؤال وفق Information Gain.
         @param {boolean} dynamic هل نولّد أسئلة ديناميكيًا (مستوى مارد).
         ---------------------------------------------------------- */
      _infoGainQuestion(dynamic) {
        // توليد الأسئلة للمجال الحالي
        const [lo, hi] = this.range();
        let pool = Questions.generateAllQuestions(lo, hi);

        // في مستوى "مارد" نُضيف نقاط تقسيم إضافية عشوائية
        if (dynamic && this.candidates.length > 2) {
          pool = pool.concat(this._dynamicSplitQuestions(lo, hi));
        }

        // تصفية الأسئلة المكررة وغير المفيدة
        pool = pool.filter((q) => {
          if (this.askedIds.has(q.id)) return false;
          // تجنّب الأسئلة التي لا تقسّم (كلها نعم أو كلها لا)
          const yes = this.candidates.filter((n) => q.predicate(n)).length;
          return yes > 0 && yes < this.candidates.length;
        });

        if (pool.length === 0) {
          // احتياط: بحث ثنائي
          return this._binarySearchQuestion();
        }

        // تقييم كل سؤال وحساب المكسب المعلوماتي
        let best = null;
        let bestGain = -1;

        for (const q of pool) {
          const gain = this._informationGain(q);
          if (gain > bestGain) {
            bestGain = gain;
            best = q;
          }
        }

        // كسر التعادل عشوائيًا بين الأسئلة المتقاربة
        const near = pool.filter((q) => {
          const g = this._informationGain(q);
          return Math.abs(g - bestGain) < 1e-9;
        });
        if (near.length > 1) {
          best = Utils.pickRandom(near);
        }

        return best;
      },

      /* ----------------------------------------------------------
         (داخلي) حساب Information Gain لسؤال ما.
         المكسب = إنتروبيا قبل - إنتروبيا بعد (متوقعة).
         نستخدم إنتروبيا شانون على توزيع المرشحين.
         ---------------------------------------------------------- */
      _informationGain(question) {
        const total = this.candidates.length;
        if (total <= 1) return 0;

        const yesCount = this.candidates.filter((n) => question.predicate(n)).length;
        const noCount = total - yesCount;

        // إنتروبيا قبل السؤال (توزيع منتظم => log2(total))
        const before = Utils.log2(total);

        // إنتروبيا متوقعة بعد السؤال
        const pYes = yesCount / total;
        const pNo = noCount / total;
        const after =
          (pYes > 0 ? pYes * Utils.log2(yesCount) : 0) +
          (pNo > 0 ? pNo * Utils.log2(noCount) : 0);

        return before - after;
      },

      /* ----------------------------------------------------------
         (داخلي) توليد أسئلة تقسيم ديناميكية إضافية.
         نختار نقاطًا تقسم المرشحين بأقرب ما يكون للنصف.
         ---------------------------------------------------------- */
      _dynamicSplitQuestions(lo, hi) {
        const extra = [];
        const sorted = this.candidates.slice().sort((a, b) => a - b);
        const n = sorted.length;

        // نقاط النسب المئوية المفيدة
        const ratios = [0.25, 0.4, 0.5, 0.6, 0.75];
        ratios.forEach((r) => {
          const idx = Math.floor(n * r);
          if (idx > 0 && idx < n - 1) {
            const x = sorted[idx];
            extra.push({
              id: `gt_${x}`,
              text: `هل رقمك أكبر من ${x}؟`,
              type: 'comparison',
              predicate: (nn) => nn > x,
              params: { x },
            });
          }
        });

        return extra;
      },
    };
  }

  /* ==================================================================
     تصدير الكائن العام
     ================================================================== */

  global.Algorithm = { create };
})(window);
/* ====================================================================
   script.js — المنطق الرئيسي للعبة "مارد الأرقام"
   --------------------------------------------------------------------
   يربط هذا الملف بين الواجهة (index.html) والوحدات المنطقية:
     - utils.js      : الدوال المساعدة.
     - questions.js  : مولّد الأسئلة.
     - algorithm.js  : منطق الذكاء (Information Gain).
   يتولّى:
     - التنقّل بين الشاشات.
     - إدارة حالة اللعبة.
     - عرض الأسئلة والإحصائيات.
     - المؤثرات الصوتية (Web Audio API).
     - الإنجازات والتقييم والشخصيات.
     - المخطط البياني والكونفيتي.
   جميع التعليقات باللغة العربية.
   ==================================================================== */

(function () {
  'use strict';

  /* ==================================================================
     القسم 1: الحالة العامة للعبة (Game State)
     ================================================================== */

  const Game = {
    algorithm: null,       // نسخة الخوارزمية
    currentQuestion: null, // السؤال الحالي المطروح
    questionCount: 0,      // عدد الأسئلة المطروحة
    startTime: 0,          // وقت بداية اللعبة
    timerId: null,         // معرّف مؤقّت الوقت
    totalNumbers: 0,       // إجمالي الأرقام في البداية
    persona: 'blue',       // شخصية المارد الحالية
    soundOn: true,         // حالة المؤثرات الصوتية
    musicOn: true,         // حالة الموسيقى
    usedPhrases: [],       // العبارات المستخدمة (لتجنّب التكرار)
    log: [],               // سجل الأسئلة والأجوبة
  };

  /* ==================================================================
     القسم 2: عبارات المارد
     ================================================================== */

  // عبارات التفكير العامة (لا تُكرر)
  const THINKING_PHRASES = [
    '🧞 دعني أفكر قليلاً...',
    '🧞 هذا سؤال مهم...',
    '🧞 بدأت أقترب...',
    '🧞 أشعر أنني على الطريق الصحيح.',
    '🧞 بقي عدد قليل من الاحتمالات.',
    '🧞 هممم...',
    '🧞 يبدو أنك تحاول خداعي.',
    '🧞 رائع!',
    '🧞 ممتاز...',
    '🧞 الآن أصبحت الصورة أوضح.',
    '🧞 بقيت خيارات قليلة جدًا.',
    '🧞 أعتقد أنني اقتربت من الحقيقة.',
  ];

  // عبارات حسب عدد الاحتمالات المتبقية
  const PHRASES_BY_COUNT = {
    under20: '🧞 الآن بدأت أراك بوضوح...',
    under10: '🧞 لم يتبق إلا القليل...',
    under5: '🧞 لا يمكنك خداعي...',
  };

  /* ==================================================================
     القسم 3: الإنجازات
     ================================================================== */

  const ACHIEVEMENTS = [
    { id: 'first_game', icon: '🎯', name: 'أول لعبة', desc: 'أكمل أول لعبة' },
    { id: 'fast', icon: '⚡', name: 'أسرع اكتشاف', desc: 'اكتشف الرقم في أقل من 30 ثانية' },
    { id: 'few_questions', icon: '🧠', name: 'أقل عدد أسئلة', desc: 'اكتشف الرقم في 7 أسئلة أو أقل' },
    { id: 'big_range', icon: '🏔️', name: 'تحدّي كبير', desc: 'العب بمجال 10000 رقم أو أكثر' },
    { id: 'perfect', icon: '👑', name: 'أفضل لعبة', desc: 'كفاءة 90% أو أكثر' },
  ];

  /* ==================================================================
     القسم 4: مدير الصوت (Web Audio API)
     ================================================================== */

  const SoundManager = {
    ctx: null,
    musicNodes: null,

    /** تهيئة سياق الصوت (يجب أن تتم بعد تفاعل المستخدم) */
    init() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    },

    /** تشغيل نغمة بسيطة */
    tone(freq, duration = 0.15, type = 'sine', volume = 0.15) {
      if (!Game.soundOn || !this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(volume, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    },

    /** صوت التفكير (نغمة هادئة صاعدة) */
    think() {
      this.tone(330, 0.2, 'triangle', 0.08);
      setTimeout(() => this.tone(440, 0.15, 'triangle', 0.06), 120);
    },

    /** صوت الإجابة "نعم" (نغمة إيجابية) */
    yes() {
      this.tone(523, 0.12, 'sine', 0.12);
      setTimeout(() => this.tone(659, 0.12, 'sine', 0.12), 100);
    },

    /** صوت الإجابة "لا" (نغمة هابطة) */
    no() {
      this.tone(330, 0.15, 'sine', 0.12);
      setTimeout(() => this.tone(247, 0.18, 'sine', 0.12), 100);
    },

    /** صوت النصر (لحن قصير احتفالي) */
    victory() {
      if (!Game.soundOn || !this.ctx) return;
      const notes = [523, 659, 784, 1047];
      notes.forEach((f, i) => {
        setTimeout(() => this.tone(f, 0.25, 'triangle', 0.15), i * 150);
      });
    },

    /** صوت إنجاز */
    achievement() {
      this.tone(880, 0.1, 'square', 0.1);
      setTimeout(() => this.tone(1175, 0.15, 'square', 0.1), 80);
    },

    /** بدء موسيقى خلفية هادئة (لحن متكرر) */
    startMusic() {
      if (!Game.musicOn || !this.ctx) return;
      this.stopMusic();
      // لحن شرقي هادئ بسيط
      const melody = [262, 294, 330, 349, 392, 349, 330, 294];
      let i = 0;
      const playNote = () => {
        if (!Game.musicOn || !this.ctx) return;
        this.tone(melody[i % melody.length], 0.5, 'sine', 0.04);
        i++;
      };
      playNote();
      this.musicNodes = setInterval(playNote, 600);
    },

    /** إيقاف الموسيقى */
    stopMusic() {
      if (this.musicNodes) {
        clearInterval(this.musicNodes);
        this.musicNodes = null;
      }
    },
  };

  /* ==================================================================
     القسم 5: أدوات DOM مساعدة
     ================================================================== */

  /** اختيار عنصر بمعرّف */
  const $ = (id) => document.getElementById(id);

  /** اختيار جميع العناصر بمحدّد */
  const $$ = (sel) => document.querySelectorAll(sel);

  /** إظهار شاشة معيّنة وإخفاء الباقي */
  function showScreen(id) {
    $$('.screen').forEach((s) => s.classList.remove('active'));
    $(id).classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /** حقن SVG المارد في حاوية معيّنة */
  function injectGenie(containerId) {
    const container = $(containerId);
    if (!container) return;
    // نحمّل SVG مرة واحدة ونخزّنه
    if (!Game._genieSvg) {
      // استخدام fetch لجلب الملف (يعمل على GitHub Pages)
      fetch('assets/genie.svg')
        .then((r) => r.text())
        .then((svg) => {
          Game._genieSvg = svg;
          container.innerHTML = svg;
        })
        .catch(() => {
          // احتياط: تضمين SVG مباشرة إن فشل التحميل
          container.innerHTML = FALLBACK_GENIE_SVG;
          Game._genieSvg = FALLBACK_GENIE_SVG;
        });
    } else {
      container.innerHTML = Game._genieSvg;
    }
  }

  /** SVG احتياطي مضمّن (في حال فشل تحميل الملف) */
  const FALLBACK_GENIE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" width="200" height="240"><circle cx="100" cy="60" r="38" fill="var(--genie-dark)"/><circle cx="86" cy="62" r="7" fill="#fff"/><circle cx="114" cy="62" r="7" fill="#fff"/><circle cx="86" cy="64" r="3.5" fill="var(--genie-eye)"/><circle cx="114" cy="64" r="3.5" fill="var(--genie-eye)"/><path d="M90 76 Q 100 84 110 76" fill="none" stroke="#fff" stroke-width="2.5"/><path d="M100 98 C 70 98, 55 73, 60 48 C 100 35, 140 48, 140 73 C 145 98, 130 120, 100 120 Z" fill="var(--genie-light)"/></svg>`;

  /* ==================================================================
     القسم 6: الإشعارات (Toast)
     ================================================================== */

  function toast(message) {
    const container = $('toastContainer');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  /* ==================================================================
     القسم 7: الجسيمات العائمة (غبار سحري)
     ================================================================== */

  function spawnParticles() {
    const container = $('particles');
    const count = 18;
    for (let i = 0; i < count; i++) {
      const p = document.createElement('div');
      p.className = 'particle';
      p.style.left = Math.random() * 100 + '%';
      p.style.animationDuration = 8 + Math.random() * 10 + 's';
      p.style.animationDelay = Math.random() * 8 + 's';
      const size = 2 + Math.random() * 4;
      p.style.width = size + 'px';
      p.style.height = size + 'px';
      container.appendChild(p);
    }
  }

  /* ==================================================================
     القسم 8: اختيار عبارة المارد (بدون تكرار)
     ================================================================== */

  function pickGeniePhrase() {
    const count = Game.algorithm ? Game.algorithm.count() : 999;

    // عبارات حسب عدد الاحتمالات (أولوية أعلى)
    if (count < 5 && count > 1) return PHRASES_BY_COUNT.under5;
    if (count < 10 && count > 1) return PHRASES_BY_COUNT.under10;
    if (count < 20 && count > 1) return PHRASES_BY_COUNT.under20;

    // عبارات عامة بدون تكرار
    const available = THINKING_PHRASES.filter((p) => !Game.usedPhrases.includes(p));
    if (available.length === 0) {
      // إعادة تعيين إن نفدت العبارات
      Game.usedPhrases = [];
      return Utils.pickRandom(THINKING_PHRASES);
    }
    const phrase = Utils.pickRandom(available);
    Game.usedPhrases.push(phrase);
    return phrase;
  }

  /* ==================================================================
     القسم 9: إدارة الشخصيات
     ================================================================== */

  /** تطبيق شخصية المارد */
  function applyPersona(persona) {
    Game.persona = persona;
    // إزالة كل شخصيات الـ body
    document.body.className = document.body.className
      .split(' ')
      .filter((c) => !c.startsWith('personality-'))
      .join(' ');
    document.body.classList.add('personality-' + persona);

    // تحديث الأزرار
    $$('.persona-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.persona === persona);
    });

    // حفظ التفضيل
    saveSetting('persona', persona);
  }

  /* ==================================================================
     القسم 10: التخزين المحلي للإعدادات والإحصائيات
     ================================================================== */

  function saveSetting(key, value) {
    const data = Utils.loadData();
    data[key] = value;
    Utils.saveData(data);
  }

  function loadSetting(key, fallback) {
    const data = Utils.loadData();
    return data[key] !== undefined ? data[key] : fallback;
  }

  /* ==================================================================
     القسم 11: تدفق اللعبة
     ================================================================== */

  /** بدء اللعبة من شاشة الترحيب إلى الإعداد */
  function startSetup() {
    SoundManager.init();
    injectGenie('genieSetup');
    showScreen('screen-setup');
  }

  /** تأكيد المجال وبدء اللعب */
  function confirmRange() {
    const min = parseInt($('minInput').value, 10);
    const max = parseInt($('maxInput').value, 10);
    const difficulty = $('difficultySelect').value;

    // التحقق من صحة المدخلات
    if (isNaN(min) || isNaN(max)) {
      toast('⚠️ الرجاء إدخال أرقام صحيحة.');
      return;
    }
    if (min >= max) {
      toast('⚠️ الحد الأدنى يجب أن يكون أصغر من الحد الأعلى.');
      return;
    }
    // حد أقصى لمنع بطء الأداء
    const span = max - min + 1;
    if (span > 200000) {
      toast('⚠️ المجال كبير جدًا (الحد الأقصى 200,000 رقم).');
      return;
    }

    // إنشاء الخوارزمية
    Game.algorithm = Algorithm.create({ min, max, difficulty });
    Game.totalNumbers = span;
    Game.questionCount = 0;
    Game.usedPhrases = [];
    Game.log = [];
    Game.startTime = Date.now();

    // إعادة تعيين سجل الأسئلة
    $('logList').innerHTML = '';

    // الانتقال لشاشة اللعب
    injectGenie('genieGame');
    showScreen('screen-game');

    // بدء المؤقّت
    startTimer();

    // بدء الموسيقى
    SoundManager.startMusic();

    // طرح أول سؤال
    askNextQuestion();
  }

  /** طرح السؤال التالي */
  async function askNextQuestion() {
    // التحقق هل حُلّ اللغز
    if (Game.algorithm.isSolved()) {
      endGame(true);
      return;
    }

    // إن لم يتبقّ احتمالات (تناقض في الإجابات)
    if (Game.algorithm.count() === 0) {
      toast('⚠️ يبدو أن هناك تناقضًا في إجاباتك! سأبدأ من جديد.');
      endGame(false);
      return;
    }

    // عرض عبارة تفكير + أنيميشن
    const genieWrap = $('genieGame');
    genieWrap.classList.add('thinking');
    $('speechBubble').textContent = pickGeniePhrase();
    $('currentQuestion').textContent = '...';
    SoundManager.think();

    // تعطيل أزرار الإجابة أثناء التفكير
    setAnswerButtonsEnabled(false);

    // انتظار قصير لمحاكاة التفكير
    await Utils.delay(900 + Math.random() * 600);

    // اختيار السؤال
    Game.currentQuestion = Game.algorithm.nextQuestion();

    if (!Game.currentQuestion) {
      // لم يتبقّ أسئلة مفيدة -> التخمين بأقرب مرشّح
      if (Game.algorithm.count() === 1) {
        endGame(true);
      } else {
        // اختر الرقم الأقرب (الأوسط)
        const sorted = Game.algorithm.candidates.slice().sort((a, b) => a - b);
        Game.algorithm.candidates = [sorted[Math.floor(sorted.length / 2)]];
        endGame(true);
      }
      return;
    }

    // عرض السؤال
    genieWrap.classList.remove('thinking');
    $('currentQuestion').textContent = Game.currentQuestion.text;
    setAnswerButtonsEnabled(true);

    // تحديث الإحصائيات
    updateStats();
  }

  /** معالجة إجابة اللاعب */
  async function handleAnswer(answer) {
    if (!Game.currentQuestion) return;

    // تعطيل الأزرار
    setAnswerButtonsEnabled(false);

    // صوت الإجابة
    if (answer) SoundManager.yes();
    else SoundManager.no();

    // تسجيل في السجل
    Game.questionCount++;
    Game.log.push({ question: Game.currentQuestion.text, answer });

    // إضافة لسجل العرض
    addLogItem(Game.currentQuestion.text, answer);

    // تطبيق الإجابة على الخوارزمية
    Game.algorithm.applyAnswer(Game.currentQuestion, answer);

    // تحديث الإحصائيات وشريط التقدم
    updateStats();
    updateProgress();

    // انتظار قصير ثم السؤال التالي
    await Utils.delay(400);
    askNextQuestion();
  }

  /** تفعيل/تعطيل أزرار الإجابة */
  function setAnswerButtonsEnabled(enabled) {
    $('btnYes').disabled = !enabled;
    $('btnNo').disabled = !enabled;
  }

  /* ==================================================================
     القسم 12: تحديث الإحصائيات والعرض
     ================================================================== */

  function updateStats() {
    const [lo, hi] = Game.algorithm.range();
    $('statRange').textContent = lo !== null ? `${lo} - ${hi}` : '—';
    $('statCount').textContent = Utils.formatNumber(Game.algorithm.count());
    $('statQuestions').textContent = Game.questionCount;
  }

  function updateProgress() {
    const remaining = Game.algorithm.count();
    const eliminated = Game.totalNumbers - remaining;
    const percent = Game.totalNumbers > 0 ? (eliminated / Game.totalNumbers) * 100 : 0;
    $('progressFill').style.width = percent + '%';
  }

  /** إضافة عنصر لسجل الأسئلة */
  function addLogItem(question, answer) {
    const list = $('logList');
    const li = document.createElement('li');
    li.className = 'log-item';
    li.innerHTML = `
      <span class="q">${question}</span>
      <span class="a ${answer ? 'yes' : 'no'}">${answer ? '✅ نعم' : '❌ لا'}</span>
    `;
    // إضافة في الأعلى (الأحدث أولًا)
    list.insertBefore(li, list.firstChild);
  }

  /* ==================================================================
     القسم 13: المؤقّت
     ================================================================== */

  function startTimer() {
    stopTimer();
    Game.startTime = Date.now();
    Game.timerId = setInterval(() => {
      const elapsed = Math.floor((Date.now() - Game.startTime) / 1000);
      $('statTime').textContent = Utils.formatTime(elapsed);
    }, 1000);
  }

  function stopTimer() {
    if (Game.timerId) {
      clearInterval(Game.timerId);
      Game.timerId = null;
    }
  }

  function getElapsedSeconds() {
    return Math.floor((Date.now() - Game.startTime) / 1000);
  }

  /* ==================================================================
     القسم 14: إنهاء اللعبة وعرض النتيجة
     ================================================================== */

  function endGame(success) {
    stopTimer();
    SoundManager.stopMusic();

    if (!success) {
      toast('😕 لم أستطع اكتشاف الرقم. حاول مرة أخرى!');
      showScreen('screen-setup');
      return;
    }

    const answer = Game.algorithm.answer();
    const elapsed = getElapsedSeconds();
    const eliminated = Game.totalNumbers - 1;
    const minPossible = Math.ceil(Utils.log2(Game.totalNumbers));
    const efficiency = minPossible > 0 ? Math.round((minPossible / Game.questionCount) * 100) : 100;

    // عرض الرقم النهائي
    $('finalNumber').textContent = Utils.formatNumber(answer);
    $('finalQuestions').textContent = Game.questionCount;
    $('finalTime').textContent = Utils.formatTime(elapsed);
    $('finalEliminated').textContent = Utils.formatNumber(eliminated);
    $('finalEfficiency').textContent = efficiency + '%';

    // أفضل سؤال
    const best = Game.algorithm.bestQuestion();
    $('bestQuestionInfo').innerHTML = best.text
      ? `🏆 <strong>أفضل سؤال:</strong> ${best.text} <br> استبعد ${Utils.formatNumber(best.eliminated)} رقمًا!`
      : '—';

    // رسم المخطط البياني
    drawChart(Game.algorithm.history);

    // فحص الإنجازات
    const unlocked = checkAchievements({
      questions: Game.questionCount,
      time: elapsed,
      range: Game.totalNumbers,
      efficiency,
    });
    renderAchievements(unlocked);

    // الانتقال لشاشة النصر
    showScreen('screen-victory');

    // مؤثرات النصر
    SoundManager.victory();
    launchConfetti();
  }

  /* ==================================================================
     القسم 15: المخطط البياني (Canvas)
     ================================================================== */

  function drawChart(history) {
    const canvas = $('chartCanvas');
    const ctx = canvas.getContext('2d');

    // ضبط دقة العرض
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const W = rect.width;
    const H = rect.height;
    const padding = 30;
    const chartW = W - padding * 2;
    const chartH = H - padding * 2;

    // البيانات (عدد الاحتمالات بعد كل سؤال)
    const data = history.map((h) => h.count);
    const maxVal = Math.max(...data);
    const n = data.length;

    // مسح الخلفية
    ctx.clearRect(0, 0, W, H);

    // خلفية
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.fillRect(padding, padding, chartW, chartH);

    // شبكة أفقية
    ctx.strokeStyle = 'rgba(255,215,0,0.1)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = padding + (chartH / 4) * i;
      ctx.beginPath();
      ctx.moveTo(padding, y);
      ctx.lineTo(W - padding, y);
      ctx.stroke();
    }

    // رسم الخط
    if (n < 2) {
      // نقطة واحدة فقط
      ctx.fillStyle = '#ffd700';
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 6, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    const stepX = chartW / (n - 1);

    // تدرّج لوني للخط
    const grad = ctx.createLinearGradient(0, padding, 0, H - padding);
    grad.addColorStop(0, '#4fc3f7');
    grad.addColorStop(1, '#ffd700');

    // المنطقة تحت الخط
    ctx.beginPath();
    ctx.moveTo(padding, H - padding);
    data.forEach((val, i) => {
      const x = padding + stepX * i;
      const y = padding + chartH - (val / maxVal) * chartH;
      ctx.lineTo(x, y);
    });
    ctx.lineTo(W - padding, H - padding);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,215,0,0.12)';
    ctx.fill();

    // الخط نفسه
    ctx.beginPath();
    ctx.strokeStyle = grad;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    data.forEach((val, i) => {
      const x = padding + stepX * i;
      const y = padding + chartH - (val / maxVal) * chartH;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // النقاط
    ctx.fillStyle = '#ffd700';
    data.forEach((val, i) => {
      const x = padding + stepX * i;
      const y = padding + chartH - (val / maxVal) * chartH;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    // تسميات المحاور
    ctx.fillStyle = '#b8b0a0';
    ctx.font = '12px Cairo, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(Utils.formatNumber(maxVal), padding - 5, padding + 5);
    ctx.fillText('0', padding - 5, H - padding + 4);
    ctx.textAlign = 'center';
    ctx.fillText('البداية', padding, H - padding + 18);
    ctx.fillText('النهاية', W - padding, H - padding + 18);
  }

  /* ==================================================================
     القسم 16: الإنجازات
     ================================================================== */

  /** فحص الإنجازات وتسجيلها */
  function checkAchievements(stats) {
    const data = Utils.loadData();
    data.achievements = data.achievements || {};
    data.gamesPlayed = (data.gamesPlayed || 0) + 1;

    const newlyUnlocked = [];

    // أول لعبة
    if (!data.achievements.first_game) {
      data.achievements.first_game = true;
      newlyUnlocked.push('first_game');
    }
    // أسرع اكتشاف
    if (stats.time < 30 && !data.achievements.fast) {
      data.achievements.fast = true;
      newlyUnlocked.push('fast');
    }
    // أقل عدد أسئلة
    if (stats.questions <= 7 && !data.achievements.few_questions) {
      data.achievements.few_questions = true;
      newlyUnlocked.push('few_questions');
    }
    // تحدّي كبير
    if (stats.range >= 10000 && !data.achievements.big_range) {
      data.achievements.big_range = true;
      newlyUnlocked.push('big_range');
    }
    // أفضل لعبة (كفاءة 90%+)
    if (stats.efficiency >= 90 && !data.achievements.perfect) {
      data.achievements.perfect = true;
      newlyUnlocked.push('perfect');
    }

    Utils.saveData(data);

    // إشعار للإنجازات الجديدة
    newlyUnlocked.forEach((id) => {
      const ach = ACHIEVEMENTS.find((a) => a.id === id);
      if (ach) {
        setTimeout(() => {
          toast(`${ach.icon} إنجاز جديد: ${ach.name}!`);
          SoundManager.achievement();
        }, 1500);
      }
    });

    return data.achievements;
  }

  /** عرض الإنجازات في شاشة النصر */
  function renderAchievements(unlocked) {
    const container = $('achievementsList');
    container.innerHTML = '';
    ACHIEVEMENTS.forEach((ach) => {
      const el = document.createElement('div');
      el.className = 'achievement' + (unlocked[ach.id] ? ' unlocked' : '');
      el.title = ach.desc;
      el.innerHTML = `<span>${ach.icon}</span> <span>${ach.name}</span>`;
      container.appendChild(el);
    });
  }

  /* ==================================================================
     القسم 17: الكونفيتي (احتفال النصر)
     ================================================================== */

  function launchConfetti() {
    const container = document.createElement('div');
    container.className = 'confetti';
    document.body.appendChild(container);

    const colors = ['#ffd700', '#4fc3f7', '#ff8a80', '#ce93d8', '#66bb6a'];
    const count = 80;

    for (let i = 0; i < count; i++) {
      const piece = document.createElement('div');
      piece.className = 'confetti-piece';
      piece.style.left = Math.random() * 100 + '%';
      piece.style.background = Utils.pickRandom(colors);
      piece.style.animationDuration = 2 + Math.random() * 2 + 's';
      piece.style.animationDelay = Math.random() * 0.5 + 's';
      const size = 6 + Math.random() * 8;
      piece.style.width = size + 'px';
      piece.style.height = size + 'px';
      if (Math.random() > 0.5) piece.style.borderRadius = '50%';
      container.appendChild(piece);
    }

    // إزالة بعد انتهاء الأنيميشن
    setTimeout(() => container.remove(), 5000);
  }

  /* ==================================================================
     القسم 18: تقييم النجوم
     ================================================================== */

  function setupRating() {
    const stars = $$('#starsRow .star');
    let currentRating = loadSetting('rating', 0);

    // عرض التقييم المحفوظ
    function paintRating(n) {
      stars.forEach((s) => {
        s.classList.toggle('active', parseInt(s.dataset.value, 10) <= n);
      });
    }
    paintRating(currentRating);

    stars.forEach((star) => {
      star.addEventListener('click', () => {
        const value = parseInt(star.dataset.value, 10);
        currentRating = value;
        paintRating(value);
        saveSetting('rating', value);
        toast(`⭐ شكرًا لتقييمك: ${value} من 5!`);
        SoundManager.achievement();
      });

      // تأثير التمرير
      star.addEventListener('mouseenter', () => {
        const value = parseInt(star.dataset.value, 10);
        paintRating(value);
      });
    });

    // إعادة عند مغادرة الصف
    $('starsRow').addEventListener('mouseleave', () => {
      paintRating(currentRating);
    });
  }

  /* ==================================================================
     القسم 19: ربط الأحداث (Event Listeners)
     ================================================================== */

  function bindEvents() {
    // زر البدء
    $('btnStart').addEventListener('click', startSetup);

    // زر تأكيد الرقم
    $('btnConfirmNumber').addEventListener('click', confirmRange);

    // زر الرجوع
    $('btnBackToWelcome').addEventListener('click', () => showScreen('screen-welcome'));

    // أزرار الإجابة
    $('btnYes').addEventListener('click', () => handleAnswer(true));
    $('btnNo').addEventListener('click', () => handleAnswer(false));

    // زر العب مرة أخرى
    $('btnPlayAgain').addEventListener('click', () => {
      showScreen('screen-setup');
    });

    // اختيار الشخصية
    $$('.persona-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyPersona(btn.dataset.persona);
        SoundManager.init();
        SoundManager.tone(523, 0.1, 'sine', 0.1);
      });
    });

    // زر تبديل الشخصية (يفتح شاشة الترحيب للاختيار)
    $('personaToggle').addEventListener('click', () => {
      showScreen('screen-welcome');
      toast('🎭 اختر شخصية المارد من الأسفل.');
    });

    // زر الصوت
    $('soundToggle').addEventListener('click', () => {
      Game.soundOn = !Game.soundOn;
      $('soundToggle').classList.toggle('active', Game.soundOn);
      $('soundToggle').textContent = Game.soundOn ? '🔊' : '🔇';
      saveSetting('soundOn', Game.soundOn);
      if (Game.soundOn) {
        SoundManager.init();
        SoundManager.tone(523, 0.1, 'sine', 0.1);
      }
    });

    // زر الموسيقى
    $('musicToggle').addEventListener('click', () => {
      Game.musicOn = !Game.musicOn;
      $('musicToggle').classList.toggle('active', Game.musicOn);
      $('musicToggle').textContent = Game.musicOn ? '🎵' : '🎵';
      saveSetting('musicOn', Game.musicOn);
      if (Game.musicOn) {
        SoundManager.init();
        SoundManager.startMusic();
      } else {
        SoundManager.stopMusic();
      }
    });

    // اختصارات لوحة المفاتيح للإجابة
    document.addEventListener('keydown', (e) => {
      if ($('screen-game').classList.contains('active')) {
        if (e.key === 'ArrowRight' || e.key === 'y') handleAnswer(true);
        if (e.key === 'ArrowLeft' || e.key === 'n') handleAnswer(false);
      }
    });
  }

  /* ==================================================================
     القسم 20: التهيئة عند تحميل الصفحة
     ================================================================== */

  function init() {
    // حقن المارد في شاشة الترحيب
    injectGenie('genieWelcome');

    // الجسيمات العائمة
    spawnParticles();

    // ربط الأحداث
    bindEvents();

    // إعداد التقييم
    setupRating();

    // استرجاع الإعدادات المحفوظة
    const savedPersona = loadSetting('persona', 'blue');
    applyPersona(savedPersona);

    Game.soundOn = loadSetting('soundOn', true);
    Game.musicOn = loadSetting('musicOn', true);
    $('soundToggle').classList.toggle('active', Game.soundOn);
    $('soundToggle').textContent = Game.soundOn ? '🔊' : '🔇';
    $('musicToggle').classList.toggle('active', Game.musicOn);

    // عرض الإنجازات المحفوظة (إن وُجدت) في شاشة النصر مسبقًا
    const data = Utils.loadData();
    if (data.achievements) {
      renderAchievements(data.achievements);
    } else {
      renderAchievements({});
    }
  }

  // تشغيل عند جاهزية DOM
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
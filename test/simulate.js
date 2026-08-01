/* ====================================================================
   simulate.js — اختبار منطق الخوارزمية في Node.js
   --------------------------------------------------------------------
   يحاكي بيئة المتصفح (window) ثم يحمّل الوحدات ويجرّب قدرة
   الخوارزمية على اكتشاف رقم سري لمستويات الصعوبة المختلفة.
   ==================================================================== */

// محاكاة كائن window العام
global.window = global;

// تحميل الوحدات بالترتيب الصحيح
require('../utils.js');
require('../questions.js');
require('../algorithm.js');

/**
 * محاكاة لعبة كاملة: يختار اللاعب رقمًا سريًا، ويجيب المارد.
 * @param {number} min الحد الأدنى.
 * @param {number} max الحد الأعلى.
 * @param {number} secret الرقم السري.
 * @param {string} difficulty مستوى الصعوبة.
 * @returns {Object} نتيجة المحاكاة.
 */
function simulate(min, max, secret, difficulty) {
  const algo = Algorithm.create({ min, max, difficulty });
  let questions = 0;
  const maxQuestions = 100; // حد أمان

  while (!algo.isSolved() && questions < maxQuestions) {
    const q = algo.nextQuestion();
    if (!q) break;

    // اللاعب يجيب بصدق وفق الرقم السري
    const answer = q.predicate(secret);
    algo.applyAnswer(q, answer);
    questions++;
  }

  return {
    secret,
    found: algo.answer(),
    questions,
    solved: algo.isSolved(),
    difficulty,
  };
}

// تشغيل اختبارات لمستويات الصعوبة الثلاثة
console.log('🧪 اختبار منطق مارد الأرقام\n');

const tests = [
  { min: 1, max: 100, secret: 42, difficulty: 'easy' },
  { min: 1, max: 100, secret: 42, difficulty: 'smart' },
  { min: 1, max: 100, secret: 42, difficulty: 'genie' },
  { min: 1, max: 1000, secret: 777, difficulty: 'genie' },
  { min: 1, max: 10000, secret: 5000, difficulty: 'genie' },
  { min: -50, max: 50, secret: -13, difficulty: 'genie' },
];

let allPassed = true;

tests.forEach((t) => {
  const result = simulate(t.min, t.max, t.secret, t.difficulty);
  const ok = result.solved && result.found === t.secret;
  if (!ok) allPassed = false;
  console.log(
    `${ok ? '✅' : '❌'} [${t.difficulty}] المجال ${t.min}-${t.max} | السري: ${t.secret} | ` +
    `وُجد: ${result.found} | الأسئلة: ${result.questions} | ${ok ? 'نجح' : 'فشل'}`
  );
});

console.log('\n' + (allPassed ? '🎉 جميع الاختبارات نجحت!' : '⚠️ بعض الاختبارات فشلت.'));
process.exit(allPassed ? 0 : 1);
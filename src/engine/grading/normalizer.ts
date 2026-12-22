import type { ErrorCode, PracticeItem, RubricRule } from '../types';

/**
 * Mandatory Arabic & English Normalizers + Deterministic Tier-0 Grader (LAW 14)
 */

const ARABIC_DIACRITICS = /[\u064B-\u065F\u0670\u0640]/g;
const ARABIC_INDIC_MAP: Record<string, string> = {
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
};

export function normalizeArabic(input: string): string {
  let s = input
    .replace(ARABIC_DIACRITICS, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, (d) => ARABIC_INDIC_MAP[d] ?? d)
    .replace(/[^\u0600-\u06FF0-9a-zA-Z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Light prefix/suffix stemming for rubric matching
  s = s
    .split(' ')
    .map((w) => {
      let stem = w;
      if (stem.length > 4 && (stem.startsWith('وال') || stem.startsWith('بال') || stem.startsWith('فال'))) {
        stem = stem.slice(3);
      } else if (stem.length > 3 && stem.startsWith('ال')) {
        stem = stem.slice(2);
      }
      if (stem.length > 4 && (stem.endsWith('ات') || stem.endsWith('ون') || stem.endsWith('ين'))) {
        stem = stem.slice(0, -2);
      }
      return stem;
    })
    .join(' ');
  return s;
}

/**
 * Strict Arabic normalizer for Dictation & Hamza spelling rules (أ / إ / آ / ؤ / ئ / ة / ه).
 * Strips optional tashkeel, tatweel, and punctuation ONLY — never collapses Hamza forms!
 */
export function normalizeArabicStrict(input: string): string {
  return input
    .replace(ARABIC_DIACRITICS, '')
    .replace(/[٠-٩]/g, (d) => ARABIC_INDIC_MAP[d] ?? d)
    .replace(/[^\u0600-\u06FF0-9a-zA-Z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeEnglish(input: string): string {
  return input
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => ARABIC_INDIC_MAP[d] ?? d)
    .replace(/['"`.,!?;:()\[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map((w) => {
      if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
      if (w.length > 4 && w.endsWith('es') && !w.endsWith('ses')) return w.slice(0, -2);
      if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us')) return w.slice(0, -1);
      return w;
    })
    .join(' ');
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const prev = new Array(b.length + 1);
  const curr = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

/**
 * Deterministic safe Math AST evaluator (supports fractions like 1/2, +, -, *, /, ^, decimals)
 * Zero eval() / Function() — pure recursive descent parser for CSP compliance!
 */
export function evaluateSafeMathExpr(raw: string): number | null {
  let cleaned = raw
    .replace(/[٠-٩]/g, (d) => ARABIC_INDIC_MAP[d] ?? d)
    .replace(/,/g, '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\s+/g, '');

  // Support trailing percentage sign (e.g. "20%" -> 20 when comparing percentage values)
  let hadPercent = false;
  if (cleaned.endsWith('%')) {
    hadPercent = true;
    cleaned = cleaned.slice(0, -1);
  }

  if (!cleaned || !/^[0-9+\-*/().^]+$/.test(cleaned)) {
    return null;
  }
  void hadPercent;

  let pos = 0;
  function peek() { return cleaned[pos]; }
  function consume() { return cleaned[pos++]; }

  function parseExpr(): number {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parsePower();
      if (op === '/' && right === 0) return NaN;
      left = op === '*' ? left * right : left / right;
    }
    return left;
  }

  function parsePower(): number {
    let base = parseUnary();
    if (peek() === '^') {
      consume();
      const exp = parsePower();
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek() === '-') {
      consume();
      return -parseUnary();
    }
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    if (peek() === '(') {
      consume();
      const val = parseExpr();
      if (peek() !== ')') return NaN;
      consume();
      return val;
    }
    const start = pos;
    while (pos < cleaned.length && /[0-9.]/.test(cleaned[pos])) pos++;
    if (start === pos) return NaN;
    return Number(cleaned.slice(start, pos));
  }

  const result = parseExpr();
  if (pos !== cleaned.length || !Number.isFinite(result)) return null;
  return result;
}

export interface GradeResult {
  correct: boolean;
  partialCredit: number; // 0..1
  errorCode?: ErrorCode;
  spellingAlert?: boolean;
  unitMissing?: boolean;
  feedbackAr: string;
}

export function gradeTextMatch(
  userInput: string,
  accepted: string[],
  isMath = false,
  strictSpelling = false
): GradeResult {
  const trimmed = userInput.trim();
  if (!trimmed) {
    return {
      correct: false,
      partialCredit: 0,
      errorCode: 'INCOMPLETE',
      feedbackAr: 'لسه مكتبتيش الإجابة يا سندريلا، جربي تكتبيها أو اختاري "مش عارفة".',
    };
  }

  if (strictSpelling) {
    const userStrict = normalizeArabicStrict(trimmed);
    for (const ans of accepted) {
      if (userStrict && userStrict === normalizeArabicStrict(ans)) {
        return { correct: true, partialCredit: 1, feedbackAr: 'برافو عليكِ! الإملاء والهمزة مظبوطين ١٠٠٪.' };
      }
    }
    // Check if only Hamza/spelling differs from loose Arabic match so we give targeted Cairo guidance
    const userLoose = normalizeArabic(trimmed);
    for (const ans of accepted) {
      if (userLoose && userLoose === normalizeArabic(ans)) {
        return {
          correct: false,
          partialCredit: 0.4,
          spellingAlert: true,
          errorCode: 'TERM',
          feedbackAr: 'الكلمة قربت جداً! بس ركّزي في شكل الهمزة أو التاء المربوطة قبل ما تسلمي.',
        };
      }
    }
    return {
      correct: false,
      partialCredit: 0,
      errorCode: 'TERM',
      feedbackAr: 'قربتي جداً! راجعي قاعدة الإملاء وشكل الهمزة وجربي تاني.',
    };
  }

  if (isMath) {
    const compact = (s: string) =>
      s
        .toLowerCase()
        .replace(/[٠-٩]/g, (d) => ARABIC_INDIC_MAP[d] ?? d)
        .replace(/−/g, '-')
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .replace(/,/g, '')
        .replace(/\s+/g, '');
    const userCompact = compact(trimmed);
    for (const ans of accepted) {
      if (userCompact && userCompact === compact(ans)) {
        return { correct: true, partialCredit: 1, feedbackAr: 'ممتازة! الحل مظبوط ١٠٠٪.' };
      }
      if (ans.startsWith('{') && ans.endsWith('}')) {
        const innerUser = userCompact.replace(/^\{|\}$/g, '');
        const innerTarget = compact(ans).replace(/^\{|\}$/g, '');
        if (innerUser && innerUser === innerTarget && userCompact.startsWith('{') && userCompact.endsWith('}')) {
          return { correct: true, partialCredit: 1, feedbackAr: 'ممتازة! مجموعة الحل مظبوطة ١٠٠٪.' };
        }
      }
    }

    const userHasPct = trimmed.includes('%');
    const userVal = evaluateSafeMathExpr(trimmed);
    for (const ans of accepted) {
      const targetHasPct = ans.includes('%');
      const targetVal = evaluateSafeMathExpr(ans);
      if (userVal !== null && targetVal !== null) {
        if (Math.abs(userVal - targetVal) <= 0.01) {
          return { correct: true, partialCredit: 1, feedbackAr: 'ممتازة! الحساب مظبوط ١٠٠٪.' };
        }
        if (userHasPct !== targetHasPct) {
          const uScaled = userHasPct ? userVal / 100 : userVal;
          const tScaled = targetHasPct ? targetVal / 100 : targetVal;
          if (Math.abs(uScaled - tScaled) <= 0.001) {
            return { correct: true, partialCredit: 1, feedbackAr: 'ممتازة! الحساب مظبوط ١٠٠٪.' };
          }
        }
      }
    }
  }

  const normEn = normalizeEnglish(trimmed);
  const normAr = normalizeArabic(trimmed);

  for (const ans of accepted) {
    const targetEn = normalizeEnglish(ans);
    const targetAr = normalizeArabic(ans);
    if ((normEn && normEn === targetEn) || (normAr && normAr === targetAr)) {
      return { correct: true, partialCredit: 1, feedbackAr: 'برافو عليكِ! إجابة دقيقة ومظبوطة.' };
    }
  }

  // Levenshtein <= 1 on 7+ char English terms => TERM spelling partial
  for (const ans of accepted) {
    const targetEn = normalizeEnglish(ans);
    if (targetEn.length >= 7 && levenshtein(normEn, targetEn) <= 1) {
      return {
        correct: true,
        partialCredit: 0.9,
        spellingAlert: true,
        errorCode: 'TERM',
        feedbackAr: `إجابتك صح! بس خلي بالك من الكتابة المظبوطة: ${ans}`,
      };
    }
  }

  return {
    correct: false,
    partialCredit: 0,
    errorCode: isMath ? 'CALC' : 'TERM',
    feedbackAr: 'قربتي جداً! راجعي القاعدة أو الكلمة تاني.',
  };
}

export function gradeRubric(userInput: string, rubric: RubricRule): GradeResult {
  const normEn = normalizeEnglish(userInput);
  const normAr = normalizeArabic(userInput);
  const combined = `${normEn} ${normAr}`.trim();

  if (combined.length < 3) {
    return {
      correct: false,
      partialCredit: 0,
      errorCode: 'INCOMPLETE',
      feedbackAr: 'اكتبي الفكرة الأساسية في جملة قصيرة وواضحة.',
    };
  }

  let earnedWeight = 0;
  let totalWeight = 0;
  let contradicted = false;
  const missingLabels: string[] = [];

  for (const grp of rubric.requiredGroups) {
    const w = grp.weight ?? 1;
    totalWeight += w;

    const hasContradiction = (grp.not ?? []).some((bad) => {
      const bEn = normalizeEnglish(bad);
      const bAr = normalizeArabic(bad);
      return (bEn && normEn.includes(bEn)) || (bAr && normAr.includes(bAr));
    });
    if (hasContradiction) {
      contradicted = true;
      missingLabels.push(grp.labelAr);
      continue;
    }

    const matched = grp.any.some((tok) => {
      const tEn = normalizeEnglish(tok);
      const tAr = normalizeArabic(tok);
      return (tEn && normEn.includes(tEn)) || (tAr && normAr.includes(tAr));
    });
    if (matched) {
      earnedWeight += w;
    } else {
      missingLabels.push(grp.labelAr);
    }
  }

  const ratio = totalWeight > 0 ? earnedWeight / totalWeight : 0;
  if (ratio >= 0.85 && !contradicted) {
    return {
      correct: true,
      partialCredit: 1,
      feedbackAr: 'رائعة يا سندريلا! إجابتك كاملة ومظبوطة زي نموذج الوزارة.',
    };
  }
  if (ratio > 0 && !contradicted) {
    return {
      correct: false,
      partialCredit: ratio,
      errorCode: 'INCOMPLETE',
      feedbackAr: `جزء من كلامك صح! بس لسه ناقص تذكري: ${missingLabels[0]}`,
    };
  }
  return {
    correct: false,
    partialCredit: 0,
    errorCode: 'CONCEPT',
    feedbackAr: 'النقطة دي لسه محتاجة تظبيط — خلينا نشوف القاعدة سوا.',
  };
}

export function gradeTrueFalseCorrection(
  item: PracticeItem,
  answer: { chosenTruth: boolean; wrongTokenIdx?: number; correctionText?: string }
): GradeResult {
  const truthRight = answer.chosenTruth === Boolean(item.tfIsTrue);
  if (item.tfIsTrue) {
    return truthRight
      ? { correct: true, partialCredit: 1, feedbackAr: 'صح يا سندريلا! الجملة سليمة ١٠٠٪.' }
      : { correct: false, partialCredit: 0, errorCode: 'CONCEPT', feedbackAr: 'الجملة دي فعلاً صحيحة، راجعي القاعدة تاني.' };
  }

  if (!truthRight) {
    return {
      correct: false,
      partialCredit: 0,
      errorCode: 'CONCEPT',
      feedbackAr: 'في كلمة هنا محتاجة تتصحح، ركّزي في الجملة تاني.',
    };
  }

  // 3-part MOE partial credit: Truth (0.34) + Wrong word (0.33) + Correction (0.33)
  let credit = 0.34;
  const wordRight = answer.wrongTokenIdx === item.tfWrongTokenIndex;
  if (wordRight) credit += 0.33;

  const corrRes = gradeTextMatch(
    answer.correctionText ?? '',
    item.tfAcceptedCorrections ?? [],
    false,
    Boolean(item.strictSpelling)
  );
  if (corrRes.correct) credit += 0.33;

  if (wordRight && corrRes.correct) {
    return { correct: true, partialCredit: 1, feedbackAr: 'ممتازة! حددتي الكلمة اللي محتاجة تعديل وصححتيها بدقة.' };
  }
  if (!wordRight) {
    return {
      correct: false,
      partialCredit: credit,
      errorCode: 'LANG_READ',
      feedbackAr: 'عرفتي إنها محتاجة تصويب برافو، بس اختاري الكلمة المحددة اللي هتتعدل.',
    };
  }
  return {
    correct: false,
    partialCredit: credit,
    errorCode: corrRes.errorCode ?? 'TERM',
    feedbackAr: 'حددتي الكلمة صح! بس التصويب لسه محتاج تظبيط بسيط.',
  };
}

export function gradeProblemSteps(
  item: PracticeItem,
  answers: Record<string, { value: string; unit?: string }>
): GradeResult {
  const steps = item.problemSteps ?? [];
  if (steps.length === 0) {
    return { correct: false, partialCredit: 0, errorCode: 'AMBIGUOUS', feedbackAr: 'لا توجد خطوات مسألة.' };
  }

  let earned = 0;
  let missingUnit = false;
  let calcErr = false;
  let procErr = false;

  for (const step of steps) {
    const a = answers[step.stepId] ?? { value: '', unit: '' };
    const valStr = a.value.trim();
    if (!valStr) {
      procErr = true;
      continue;
    }

    let stepNumOk = false;
    if (typeof step.numericAnswer === 'number') {
      const parsed = evaluateSafeMathExpr(valStr);
      const tol = step.tolerance ?? 0.05;
      if (parsed !== null && Math.abs(parsed - step.numericAnswer) <= tol) {
        stepNumOk = true;
      } else {
        calcErr = true;
      }
    } else {
      const m = gradeTextMatch(valStr, [step.expectedExpr], false);
      if (m.correct) stepNumOk = true;
      else procErr = true;
    }

    if (stepNumOk) {
      if (step.unit) {
        const uNorm = normalizeEnglish(a.unit ?? '');
        const targetU = normalizeEnglish(step.unit);
        if (uNorm === targetU || valStr.toLowerCase().includes(step.unit.toLowerCase())) {
          earned += 1;
        } else {
          earned += 0.75;
          missingUnit = true;
        }
      } else {
        earned += 1;
      }
    }
  }

  const ratio = earned / steps.length;
  if (ratio >= 0.99 && !missingUnit) {
    return { correct: true, partialCredit: 1, feedbackAr: 'عبقرية! القانون والتعويض والناتج بالوحدة كلهم صح.' };
  }
  if (missingUnit && !calcErr && !procErr) {
    return {
      correct: false,
      partialCredit: ratio,
      unitMissing: true,
      errorCode: 'PROC',
      feedbackAr: 'الناتج الرقمي صح ١٠٠٪! بس في الامتحان الرسمي لازم نكتب الوحدة عشان ناخد الدرجة كاملة.',
    };
  }
  return {
    correct: false,
    partialCredit: ratio,
    errorCode: procErr ? 'PROC' : 'CALC',
    feedbackAr: procErr
      ? 'خلي بالك من ترتيب الخطوات.'
      : 'طريقتك ممتازة، بس راجعي آخر خطوة تاني.',
  };
}

/**
 * Arabic-Native Grader 1: I'rab Stepper (أعرب ما تحته خط)
 * Awards 0.5 for grammatical role (الموقع الإعرابي) + 0.5 for case & sign (الحالة والعلامة),
 * or full 1.0 if typed/spoken full I'rab matches accepted models.
 */
export function gradeIrabStepper(
  item: PracticeItem,
  answer: { role?: string; sign?: string; fullText?: string }
): GradeResult {
  const role = (answer.role ?? '').trim();
  const sign = (answer.sign ?? '').trim();
  const fullText = (answer.fullText ?? '').trim();

  if (!role && !sign && !fullText) {
    return {
      correct: false,
      partialCredit: 0,
      errorCode: 'INCOMPLETE',
      feedbackAr: 'اختاري الموقع الإعرابي وعلامة الإعراب الأول يا سندريلا.',
    };
  }

  // If typed/spoken full I'rab matches accepted forms, give full credit
  if (fullText && Array.isArray(item.irabFullAccepted) && item.irabFullAccepted.length > 0) {
    const fullCheck = gradeTextMatch(fullText, item.irabFullAccepted, false, false);
    if (fullCheck.correct) {
      return {
        correct: true,
        partialCredit: 1,
        feedbackAr: 'ممتازة يا سندريلا! الإعراب كامل ومظبوط زي نموذج الوزارة.',
      };
    }
  }

  const expectedRole = normalizeArabic(item.irabCorrectRole ?? '');
  const expectedSign = normalizeArabic(item.irabCorrectSign ?? '');
  const roleOk = Boolean(role && expectedRole && normalizeArabic(role) === expectedRole);
  const signOk = Boolean(sign && expectedSign && normalizeArabic(sign) === expectedSign);

  if (roleOk && signOk) {
    return {
      correct: true,
      partialCredit: 1,
      feedbackAr: 'شطورة جداً! الموقع الإعرابي وعلامة الإعراب الاتنين صح ١٠٠٪.',
    };
  }
  if (roleOk && !signOk) {
    return {
      correct: false,
      partialCredit: 0.5,
      errorCode: 'PROC',
      feedbackAr: 'برافو حددتي الموقع الإعرابي صح! بس راجعي حالة وعلامة الإعراب.',
    };
  }
  if (!roleOk && signOk) {
    return {
      correct: false,
      partialCredit: 0.5,
      errorCode: 'CONCEPT',
      feedbackAr: 'علامة الإعراب قريبة وصح، بس ركّزي في وظيفة الكلمة جوه الجملة الأول.',
    };
  }
  return {
    correct: false,
    partialCredit: 0,
    errorCode: 'CONCEPT',
    feedbackAr: 'قربتي! اسألي نفسك الأول: الجملة اسمية ولا فعلية؟ ومين اللي عمل الفعل؟',
  };
}

/**
 * Arabic-Native Grader 2: Tap-to-Extract (استخرج من الفقرة)
 */
export function gradeTapExtract(
  item: PracticeItem,
  selectedIndex: number | undefined
): GradeResult {
  if (typeof selectedIndex !== 'number' || Number.isNaN(selectedIndex) || selectedIndex < 0) {
    return {
      correct: false,
      partialCredit: 0,
      errorCode: 'INCOMPLETE',
      feedbackAr: 'دوسي على الكلمة المطلوبة من الفقرة الأول يا سندريلا.',
    };
  }
  const targets = item.extractTargetIndices ?? [];
  if (targets.includes(selectedIndex)) {
    return {
      correct: true,
      partialCredit: 1,
      feedbackAr: 'برافو عليكِ! استخرجتي الكلمة الصح من الفقرة بدقة.',
    };
  }
  return {
    correct: false,
    partialCredit: 0,
    errorCode: 'CONCEPT',
    feedbackAr: 'قربتي جداً! جربي تطبقي القاعدة على كل كلمة في الفقرة بهدوء.',
  };
}

/**
 * Arabic-Native Grader 3: Tap-Wrong-Word Correction (صوّب الخطأ)
 */
export function gradeTapCorrect(
  item: PracticeItem,
  answer: { wrongTokenIdx?: number; correctionText?: string }
): GradeResult {
  const hasIdx = typeof answer.wrongTokenIdx === 'number' && answer.wrongTokenIdx >= 0;
  const corr = (answer.correctionText ?? '').trim();

  if (!hasIdx && !corr) {
    return {
      correct: false,
      partialCredit: 0,
      errorCode: 'INCOMPLETE',
      feedbackAr: 'دوسي على الكلمة اللي محتاجة تصويب واكتبي الصح بتاعها.',
    };
  }

  const idxRight = answer.wrongTokenIdx === item.wrongTokenIndex;
  const accepted = item.acceptedCorrections ?? item.acceptedAnswers ?? [];
  const corrRes = gradeTextMatch(corr, accepted, false, Boolean(item.strictSpelling));

  if (idxRight && corrRes.correct) {
    return {
      correct: true,
      partialCredit: 1,
      feedbackAr: 'ممتازة! لقطتي الكلمة وصوّبتيها ١٠٠٪.',
    };
  }
  if (idxRight && !corrRes.correct) {
    return {
      correct: false,
      partialCredit: 0.5,
      errorCode: corrRes.errorCode ?? 'TERM',
      feedbackAr: 'برافو حددتي الكلمة الصح! بس التصويب لسه محتاج تظبيط بسيط.',
    };
  }
  if (!idxRight && corrRes.correct) {
    return {
      correct: false,
      partialCredit: 0.5,
      errorCode: 'LANG_READ',
      feedbackAr: 'التصويب صح! بس اتأكدي إنك دايسة على الكلمة المقصودة في الجملة.',
    };
  }
  return {
    correct: false,
    partialCredit: 0,
    errorCode: 'CONCEPT',
    feedbackAr: 'قربتي جداً! اقري الجملة تاني وشوفي أنهي كلمة فيها قاعدة محتاجة تتظبط.',
  };
}

/**
 * Arabic-Native Grader 4: Dictation & Hamza Spelling (الإملاء)
 */
export function gradeDictation(item: PracticeItem, userInput: string): GradeResult {
  const accepted = item.acceptedAnswers ?? [];
  return gradeTextMatch(userInput, accepted, false, item.strictSpelling !== false);
}

/**
 * Arabic-Native Grader 5: Written Expression & Comprehension (التعبير الكتابي / القراءة المتحررة)
 */
export function gradeWrittenExpression(item: PracticeItem, userInput: string): GradeResult {
  const trimmed = userInput.trim();
  if (!trimmed) {
    return {
      correct: false,
      partialCredit: 0,
      errorCode: 'INCOMPLETE',
      feedbackAr: 'اكتبي إجابتك أو قوليها بالمايك الأول يا سندريلا.',
    };
  }

  const words = trimmed.split(/\s+/).filter(Boolean);
  const minWords = item.minWords ?? 4;

  if (item.rubric) {
    const res = gradeRubric(trimmed, item.rubric);
    if (res.correct && words.length < minWords) {
      return {
        correct: false,
        partialCredit: 0.7,
        errorCode: 'INCOMPLETE',
        feedbackAr: `فكرتك صح ومظبوطة! بس زوّدي شوية تفاصيل عشان تكمّلي على الأقل ${minWords} كلمات.`,
      };
    }
    return res;
  }

  if (words.length >= minWords) {
    return {
      correct: true,
      partialCredit: 1,
      feedbackAr: 'جميل جداً يا سندريلا! تعبيرك واضح ومرتب.',
    };
  }
  return {
    correct: false,
    partialCredit: Math.min(0.6, words.length / Math.max(1, minWords)),
    errorCode: 'INCOMPLETE',
    feedbackAr: `بداية حلوة! بس كمّلي الفكرة في ${minWords} كلمات على الأقل عشان تاخدي الدرجة كاملة.`,
  };
}

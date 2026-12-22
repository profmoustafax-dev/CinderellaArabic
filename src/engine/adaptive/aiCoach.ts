import type {
  ErrorCode,
  KcNodeDef,
  LearnerSnapshot,
  PracticeItem,
  RichSpan,
  SubjectPackManifest,
} from '../types';
import { apiHeaders, apiUrl } from '../../lib/apiConfig';

export type AICoachMode = 'fast_nudge' | 'deep_diagnosis';

export type AICoachTriggerReason =
  | 'on_demand'
  | 'two_consecutive_errors'
  | 'practice_penultimate'
  | 'lesson_complete'
  | 'exam_complete';

export interface RecentMistakeRecord {
  itemId: string;
  kcId: string;
  lessonId: string;
  errorCode: ErrorCode;
  ts: number;
}

export interface AICoachTelemetry {
  masteryPct: number;
  masteredCount: number;
  totalKcs: number;
  completedLessons: number;
  totalLessons: number;
  diagnosticCompleted: boolean;
  pendingExamMistakes: number;
  lastExamPct: number | null;
  lastExamTitleEn: string | null;
  weakestKc: {
    kcId: string;
    titleEn: string;
    titleAr: string;
    lessonId?: string;
    gate: string;
    theta: number;
  } | null;
  dominantError: {
    code: ErrorCode;
    count: number;
  } | null;
}

export interface AICoachPlan {
  source: 'gemini-live' | 'local-adaptive';
  triggerReason: AICoachTriggerReason;
  generatedAt: number;
  headlineAr: string;
  adviceAr: string;
  recommendedAction: {
    labelEn: string;
    route: string;
    reasonAr: string;
  };
  roadmapAr: string[];
  generatedDrills: PracticeItem[];
  telemetry: AICoachTelemetry;
}

export interface AskTutorResponse {
  source: 'gemini-live' | 'exam-guard' | 'local-fallback';
  replyAr: string;
  speakableScriptAr: string;
  quickTipAr: string;
  examGuarded?: boolean;
  uiControlsExplained?: Array<{
    controlLabel: string;
    meaningAr: string;
  }>;
}

export interface DailyPlanMission {
  titleAr: string;
  reasonAr: string;
  route: string;
  badgeEn: string;
  priority: 1 | 2 | 3;
}

export interface DailyStudyPlan {
  source: 'gemini-live' | 'local-adaptive';
  generatedAt: number;
  headlineAr: string;
  diagnosisAr: string;
  speakableScriptAr: string;
  missions: DailyPlanMission[];
  telemetry: AICoachTelemetry;
}

const ERROR_COACH_EXPLAIN_AR: Record<ErrorCode, string> = {
  TERM: 'أكتر حاجة محتاجة تظبيط دلوقتي هي الإملاء وشكل الهمزة أو المعنى الدقيق للكلمة. راجعي كلمات الدرس بهدوء وهتثبت معاكي فوراً.',
  CONCEPT: 'أكتر حاجة محتاجة تتثبّت هي القاعدة الأساسية قبل الحل. لو بصينا على سبورة الشرح وسمعنا نورا دقيقة واحدة، السؤال هيبقى سهل جداً.',
  PREREQ: 'في قاعدة أساسية من المراجعة العامة (زي الفاعل والمفعول أو الجملة الاسمية) محتاجة لفتة سريعة عشان الدرس الجديد يركب عليها بسهولة.',
  PROC: 'الخطوات محتاجة نمشي بالترتيب: نرجّع الفعل للماضي المفرد المذكر أو نحدد نوع الجملة الأول من غير استعجال.',
  CALC: 'فكرتك ممتازة! بس ركّزي في آخر خطوة في التحليل قبل ما تدوسي Check Answer.',
  LANG_READ: 'خلي بالك من كلمة واحدة في رأس السؤال زي «المضاد» أو «المفرد» أو «استخرج» — قراءة السؤال بهدوء بتفرق في الدرجة فوراً.',
  REPRESENTATION: 'السبورة التوضيحية اللي قدامك فيها القاعدة متلونة — تقدري تدوسي Zoom وتبصي على الأمثلة بوضوح.',
  INCOMPLETE: 'بدايتك صح وجميلة! بس في الامتحان الرسمي لازم نكمّل العنصر التاني في الإجابة عشان ناخد الدرجة كاملة.',
  IMPULSIVE_SLIP: 'إنتي عارفة القاعدة يا سندريلا، بس السرعة بتخلّي في نقطة بسيطة تفوتك. خدي نفس هادي ٣ ثواني قبل ما تختاري.',
  AMBIGUOUS: 'تعالي نحل سؤالين متدرجين على النقطة دي عشان نثبّتها بنسبة ١٠٠٪.',
};

export function collectCoachTelemetry(
  snapshot: LearnerSnapshot,
  kcGraph: Record<string, KcNodeDef>,
  manifest: SubjectPackManifest | null
): AICoachTelemetry {
  const prepKcs = Object.values(kcGraph).filter((k) => k.level === 'prep1');
  const totalKcs = prepKcs.length;

  let masteredCount = 0;
  let weakest: AICoachTelemetry['weakestKc'] = null;
  let weakestScore = Infinity;

  const errorCounts: Partial<Record<ErrorCode, number>> = {};

  for (const kc of prepKcs) {
    const st = snapshot.kcStates[kc.kcId];
    const gate = st?.gate ?? 'UNSEEN';
    if (gate === 'EXCELLENCE_MASTERED' || gate === 'PROCEED') {
      masteredCount += 1;
    }

    if (st?.errorHist) {
      for (const [code, cnt] of Object.entries(st.errorHist)) {
        const c = code as ErrorCode;
        errorCounts[c] = (errorCounts[c] ?? 0) + (cnt ?? 0);
      }
    }

    const gateWeight =
      gate === 'GAP' ? 0 : gate === 'LEARNING' ? 1 : gate === 'UNSEEN' ? 2 : 3;
    const score = gateWeight * 10 + (st?.theta ?? 0);
    if (gateWeight < 3 && score < weakestScore) {
      weakestScore = score;
      weakest = {
        kcId: kc.kcId,
        titleEn: kc.titleEn,
        titleAr: kc.titleAr,
        lessonId: kc.lessonId,
        gate,
        theta: st?.theta ?? 0,
      };
    }
  }

  let dominantError: AICoachTelemetry['dominantError'] = null;
  for (const [code, count] of Object.entries(errorCounts)) {
    if (count && (!dominantError || count > dominantError.count)) {
      dominantError = { code: code as ErrorCode, count };
    }
  }

  const readyLessons =
    manifest?.units
      .filter((u) => u.status === 'ready')
      .flatMap((u) => u.lessons.filter((l) => l.status !== 'coming_batch_2')) ?? [];
  const totalLessons = readyLessons.length;
  const completedLessons = snapshot.completedLessonIds.filter((id) =>
    readyLessons.some((l) => l.lessonId === id)
  ).length;

  const lastExam = snapshot.examHistory[snapshot.examHistory.length - 1] ?? null;
  const lastExamMeta = lastExam
    ? manifest?.exams.find((e) => e.examId === lastExam.examId)
    : null;

  return {
    masteryPct: totalKcs > 0 ? Math.round((masteredCount / totalKcs) * 100) : 0,
    masteredCount,
    totalKcs,
    completedLessons,
    totalLessons,
    diagnosticCompleted: snapshot.diagnosticCompleted,
    pendingExamMistakes: snapshot.examRemediationQueue.length,
    lastExamPct: lastExam ? Math.round((lastExam.score / Math.max(1, lastExam.totalMarks)) * 100) : null,
    lastExamTitleEn: lastExamMeta?.titleAr ?? lastExamMeta?.titleEn ?? null,
    weakestKc: weakest,
    dominantError,
  };
}

function getReadyLessonsList(manifest: SubjectPackManifest | null) {
  if (!manifest) return [];
  const out: Array<{ unitId: string; lessonId: string; titleAr: string }> = [];
  for (const u of manifest.units) {
    if (u.status !== 'ready') continue;
    for (const l of u.lessons) {
      if (l.status === 'coming_batch_2') continue;
      out.push({
        unitId: u.unitId,
        lessonId: l.lessonId,
        titleAr: l.officialTitleVerbatim,
      });
    }
  }
  return out;
}

function resolveLessonRoute(manifest: SubjectPackManifest | null, lessonId: string, mode: 'lesson' | 'practice' = 'lesson'): string {
  if (mode === 'practice') return `#/practice/${lessonId}`;
  const ready = getReadyLessonsList(manifest);
  const found = ready.find((l) => l.lessonId === lessonId);
  if (found) return `#/lesson/${found.unitId}/${found.lessonId}`;
  return '#/lesson/unit-01/u1-l1';
}

export function buildLocalDailyStudyPlan(params: {
  snapshot: LearnerSnapshot;
  kcGraph: Record<string, KcNodeDef>;
  manifest: SubjectPackManifest | null;
}): DailyStudyPlan {
  const telemetry = collectCoachTelemetry(params.snapshot, params.kcGraph, params.manifest);
  const readyLessons = getReadyLessonsList(params.manifest);
  const firstUnstudied = readyLessons.find(
    (l) => !params.snapshot.completedLessonIds.includes(l.lessonId)
  );
  const secondUnstudied = readyLessons.find(
    (l) =>
      l.lessonId !== firstUnstudied?.lessonId &&
      !params.snapshot.completedLessonIds.includes(l.lessonId)
  );
  const firstExam = params.manifest?.exams[0];
  const examRoute = firstExam
    ? `#/exam/${params.manifest?.subjectId ?? 'arabic-prep1'}/${firstExam.examId}`
    : '#/exam/arabic-prep1/arabic-prep1-exam1';

  const missions: DailyPlanMission[] = [];

  // Mission 1: Exam remediation or Foundation Map or Weakest KC
  if (telemetry.pendingExamMistakes > 0) {
    missions.push({
      priority: 1,
      badgeEn: 'Fix Exam Gaps',
      titleAr: `تظبيط ${telemetry.pendingExamMistakes} نقط من آخر امتحان`,
      reasonAr: 'دي أسرع خطوة هترفع درجتك في الامتحان الجاي على طول.',
      route: '#/practice/exam-remediation',
    });
  } else if (!telemetry.diagnosticCompleted) {
    missions.push({
      priority: 1,
      badgeEn: 'My Map',
      titleAr: 'ارسمي خريطة تأسيسك في النحو والقراءة',
      reasonAr: '٦ أسئلة خفيفة من غير درجات عشان نورا تعرف تبدأ معاكي منين بالظبط.',
      route: '#/diagnostic',
    });
  } else if (telemetry.weakestKc && telemetry.weakestKc.lessonId) {
    const isGap = telemetry.weakestKc.gate === 'GAP';
    missions.push({
      priority: 1,
      badgeEn: isGap ? 'Quick Review' : 'Smart Practice',
      titleAr: isGap
        ? `مراجعة سريعة: ${telemetry.weakestKc.titleAr}`
        : `تثبيت بالتدريب: ${telemetry.weakestKc.titleAr}`,
      reasonAr: 'القاعدة دي عليها درجات مضمونة في الامتحان وهنقفّلها سوا في دقايق.',
      route: resolveLessonRoute(params.manifest, telemetry.weakestKc.lessonId, isGap ? 'lesson' : 'practice'),
    });
  } else if (firstUnstudied) {
    missions.push({
      priority: 1,
      badgeEn: 'New Lesson',
      titleAr: `ابدئي درس: ${firstUnstudied.titleAr}`,
      reasonAr: 'اسمعي شرح نورا مع السبورة التوضيحية عشان الدرس يثبت من أول مرة.',
      route: `#/lesson/${firstUnstudied.unitId}/${firstUnstudied.lessonId}`,
    });
  }

  // Mission 2: Next unstudied ready lesson or Grammar practice
  const nextLesson =
    firstUnstudied && !missions.some((m) => m.route.includes(firstUnstudied.lessonId))
      ? firstUnstudied
      : secondUnstudied ?? readyLessons[0];
  if (nextLesson) {
    missions.push({
      priority: 2,
      badgeEn: 'Explain & Listen',
      titleAr: `درس جديد: ${nextLesson.titleAr}`,
      reasonAr: 'بطاقات قصيرة بالسبورة الملونة وشرح نورا بصوتها القاهري الواضح.',
      route: `#/lesson/${nextLesson.unitId}/${nextLesson.lessonId}`,
    });
  } else {
    missions.push({
      priority: 2,
      badgeEn: 'Smart Sprint',
      titleAr: 'جولة تدريب سريعة على النحو والإملاء',
      reasonAr: 'أسئلة إعراب واستخراج وهمزات عشان إيدك تاخد على نظام الامتحان.',
      route: '#/practice/sprint',
    });
  }

  // Mission 3: Official Unit Exam or Smart Sprint
  if (telemetry.completedLessons >= 2 || telemetry.masteryPct >= 40) {
    missions.push({
      priority: 3,
      badgeEn: 'Unit Exam',
      titleAr: firstExam?.titleAr ?? 'تقييم الوحدة الأولى الرسمي',
      reasonAr: 'امتحان رسمي بالعربي زي ورقة المدرسة بالظبط عشان تقيسي مستواكي بثقة.',
      route: examRoute,
    });
  } else {
    missions.push({
      priority: 3,
      badgeEn: 'Practice Check',
      titleAr: 'تدريب ذكي على أول درس خلصتيه',
      reasonAr: 'نطبّق عملي على الإعراب والاستخراج والهمزة عشان المعلومة ما تتنسيش.',
      route: readyLessons[2] ? `#/practice/${readyLessons[2].lessonId}` : '#/practice/u1-l2b',
    });
  }

  const headlineAr =
    telemetry.pendingExamMistakes > 0
      ? 'خطتك النهارده يا سندريلا: نقفّل نقط الامتحان الأول!'
      : !telemetry.diagnosticCompleted
        ? 'أهلاً يا سندريلا! تعالي نبدأ بخريطة تأسيسك النهارده'
        : `خطتك النهارده جاهزة يا قمر — إتقانك ${telemetry.masteryPct}٪ ومكمّلين للامتياز!`;

  const diagnosisAr =
    telemetry.pendingExamMistakes > 0
      ? `عندك ${telemetry.pendingExamMistakes} نقط من آخر امتحان لسه محتاجين تظبيط. لما نصلّحهم ونكمل الدرس الجديد، درجتك هتطلع فوراً.`
      : !telemetry.diagnosticCompleted
        ? 'لسه ما رسمناش خريطة التأسيس السريعة في العربي. هنبدأ بيها في ٥ دقايق وبعدين ندخل على أول درس بشرح نورا والسبورة الملونة.'
        : `خلصتي ${telemetry.completedLessons} من ${telemetry.totalLessons} دروس متاحة في الجزء الأول. ${
            telemetry.dominantError
              ? ERROR_COACH_EXPLAIN_AR[telemetry.dominantError.code]
              : 'مجهودك جميل جداً، امشي على الـ ٣ خطوات اللي تحت بالترتيب.'
          }`;

  const speakableScriptAr = `${headlineAr}. ${diagnosisAr} ابدئي بأول خطوة تحت ودوسي Start وأنا معاكي خطوة بخطوة.`;

  return {
    source: 'local-adaptive',
    generatedAt: Date.now(),
    headlineAr,
    diagnosisAr,
    speakableScriptAr,
    missions: missions.slice(0, 3),
    telemetry,
  };
}

export async function requestDailyStudyPlan(params: {
  snapshot: LearnerSnapshot;
  kcGraph: Record<string, KcNodeDef>;
  manifest: SubjectPackManifest | null;
  recentMistakes: RecentMistakeRecord[];
}): Promise<DailyStudyPlan> {
  const localPlan = buildLocalDailyStudyPlan(params);
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return localPlan;
  }

  const readyLessons = getReadyLessonsList(params.manifest);
  const unstudiedLessons = readyLessons
    .filter((l) => !params.snapshot.completedLessonIds.includes(l.lessonId))
    .map((l) => ({
      lessonId: l.lessonId,
      titleAr: l.titleAr,
      explainRoute: `#/lesson/${l.unitId}/${l.lessonId}`,
      practiceRoute: `#/practice/${l.lessonId}`,
    }));

  const weakLessons = Object.values(params.kcGraph)
    .filter((k) => k.level === 'prep1' && k.lessonId)
    .map((k) => ({
      kcId: k.kcId,
      titleAr: k.titleAr,
      lessonId: k.lessonId,
      gate: params.snapshot.kcStates[k.kcId]?.gate ?? 'UNSEEN',
      theta: params.snapshot.kcStates[k.kcId]?.theta ?? 0,
    }))
    .filter((k) => k.gate === 'GAP' || k.gate === 'LEARNING')
    .slice(0, 8);

  const availableExams =
    params.manifest?.exams.map((ex) => ({
      examId: ex.examId,
      titleAr: ex.titleAr,
      route: `#/exam/${params.manifest?.subjectId ?? 'arabic-prep1'}/${ex.examId}`,
    })) ?? [];

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 16000);

  try {
    const res = await fetch(apiUrl('/api/coach'), {
      method: 'POST',
      headers: apiHeaders(),
      signal: controller.signal,
      body: JSON.stringify({
        requestKind: 'daily_plan',
        subjectId: params.manifest?.subjectId ?? 'arabic-prep1',
        masteryPct: localPlan.telemetry.masteryPct,
        completedLessons: localPlan.telemetry.completedLessons,
        totalLessons: localPlan.telemetry.totalLessons,
        diagnosticCompleted: localPlan.telemetry.diagnosticCompleted,
        pendingExamMistakes: localPlan.telemetry.pendingExamMistakes,
        weakLessons,
        unstudiedLessons,
        recentMistakes: params.recentMistakes.slice(-6),
        availableExams,
      }),
    });
    window.clearTimeout(timer);

    if (!res.ok) return localPlan;
    const data = (await res.json()) as Partial<{
      fallback: boolean;
      headlineAr: string;
      diagnosisAr: string;
      speakableScriptAr: string;
      missions: DailyPlanMission[];
    }>;

    if (data.fallback || !data.headlineAr || !data.diagnosisAr || !Array.isArray(data.missions) || data.missions.length === 0) {
      return localPlan;
    }

    const safeMissions: DailyPlanMission[] = data.missions.slice(0, 3).map((m, idx) => ({
      titleAr: String(m.titleAr || localPlan.missions[idx]?.titleAr || 'ابدئي المذاكرة'),
      reasonAr: String(m.reasonAr || localPlan.missions[idx]?.reasonAr || 'خطوة مهمة لرفع مستواكي.'),
      route: typeof m.route === 'string' && m.route.startsWith('#/') ? m.route : localPlan.missions[idx]?.route || '#/',
      badgeEn: String(m.badgeEn || localPlan.missions[idx]?.badgeEn || 'Start'),
      priority: ((idx + 1) as 1 | 2 | 3),
    }));

    return {
      source: 'gemini-live',
      generatedAt: Date.now(),
      headlineAr: data.headlineAr,
      diagnosisAr: data.diagnosisAr,
      speakableScriptAr: data.speakableScriptAr || `${data.headlineAr}. ${data.diagnosisAr}`,
      missions: safeMissions,
      telemetry: localPlan.telemetry,
    };
  } catch {
    window.clearTimeout(timer);
    return localPlan;
  }
}

export function buildLocalAskNoraFallback(params: {
  question: string;
  isOfficialExam: boolean;
  currentScreen: string;
  currentLessonTitle?: string;
  currentAudioScript?: string;
  visibleControls: Array<{ label: string; guide: string }>;
}): AskTutorResponse {
  if (params.isOfficialExam) {
    const replyAr =
      'إحنا دلوقتي في وضع الامتحان الرسمي يا سندريلا، فمقدرش أساعد في حل السؤال ولا أدّي تلميحات علمية عشان تقيسي مستواكي الحقيقي بثقة! أقدر بس أشرحلك الزراير اللي قدامك: Next Question للتالي، Previous للي قبله، Zoom لتكبير السبورة، وSubmit Exam في آخر سؤال.';
    return {
      source: 'exam-guard',
      examGuarded: true,
      replyAr,
      speakableScriptAr: replyAr,
      quickTipAr: 'وضع الامتحان الرسمي: شرح الزراير فقط — وبعد التسليم هنراجع كل نقطة سوا.',
      uiControlsExplained:
        params.visibleControls.length > 0
          ? params.visibleControls.slice(0, 5).map((c) => ({ controlLabel: c.label, meaningAr: c.guide }))
          : [
              { controlLabel: 'Next Question / Submit Exam', meaningAr: 'بيحفظ إجابتك وينقلك للسؤال اللي بعده أو يسلّم الامتحان في آخر سؤال.' },
              { controlLabel: 'Previous', meaningAr: 'بيرجعك للسؤال اللي قبله لو حابة تراجعي.' },
              { controlLabel: 'Zoom', meaningAr: 'بيكبّر السبورة أو الشكل التوضيحي.' },
            ],
    };
  }

  const isAskingUi = /زرار|زراير|أزرار|شاشة|أعمل إيه|ازاي|إزاي|button|next|zoom|speak|plan/i.test(params.question);
  if (isAskingUi) {
    const replyAr =
      'بصي يا سندريلا، الزراير اللي قدامك سهلة جداً: Listen بتسمعك شرح نورا بصوتها، Next Card بتنقلك للبطاقة اللي بعدها، Another Way بتشرح نفس الفكرة بمثال مختلف، وZoom بتكبّر السبورة الملونة، و🎤 Speak بتخليكي تقولي إجابتك بصوتك بدل الكتابة.';
    return {
      source: 'local-fallback',
      replyAr,
      speakableScriptAr: replyAr,
      quickTipAr: 'أي زرار مش فاهماه اسألي نورا في أي وقت!',
      uiControlsExplained: params.visibleControls.slice(0, 6).map((c) => ({
        controlLabel: c.label,
        meaningAr: c.guide,
      })),
    };
  }

  const lessonHint = params.currentLessonTitle ? `في درس «${params.currentLessonTitle}»` : 'في الجزء ده';
  const snippet = params.currentAudioScript
    ? params.currentAudioScript.slice(0, 260)
    : 'خدي الفكرة خطوة خطوة: اقري المثال الأول، وشوفي اللون الأخضر للقاعدة الصح والأحمر للفخ اللي بنبعد عنه.';
  const replyAr = `بصي يا سندريلا ${lessonHint}، خليني أبسّطهالك بسرعة: ${snippet} لو حابة مثال تاني مختلف، دوسي على Another Way أو اسأليني على النقطة المحددة اللي وقفت معاكي.`;
  return {
    source: 'local-fallback',
    replyAr,
    speakableScriptAr: replyAr,
    quickTipAr: 'اقري السبورة الملونة واسمعي شرح نورا على سرعة ١.١٥× عشان تثبت فوراً.',
    uiControlsExplained: params.visibleControls.slice(0, 4).map((c) => ({
      controlLabel: c.label,
      meaningAr: c.guide,
    })),
  };
}

export async function requestAskNora(params: {
  subjectId: string;
  question: string;
  isOfficialExam: boolean;
  currentScreen: string;
  currentLessonId?: string;
  currentLessonTitle?: string;
  currentAudioScript?: string;
  visibleControls: Array<{ label: string; guide: string }>;
}): Promise<AskTutorResponse> {
  const localReply = buildLocalAskNoraFallback(params);

  // Enforce deterministic Hermetic Exam Guard immediately on client too
  if (params.isOfficialExam) {
    return localReply;
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return localReply;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 16000);

  try {
    const res = await fetch(apiUrl('/api/coach'), {
      method: 'POST',
      headers: apiHeaders(),
      signal: controller.signal,
      body: JSON.stringify({
        requestKind: 'ask_tutor',
        subjectId: params.subjectId,
        isOfficialExam: params.isOfficialExam,
        question: params.question,
        currentScreen: params.currentScreen,
        currentLessonId: params.currentLessonId ?? '',
        currentLessonTitle: params.currentLessonTitle ?? '',
        currentAudioScript: params.currentAudioScript ?? '',
        visibleControls: params.visibleControls,
      }),
    });
    window.clearTimeout(timer);

    if (!res.ok) return localReply;
    const data = (await res.json()) as Partial<AskTutorResponse & { fallback?: boolean }>;
    if (data.fallback || !data.replyAr) return localReply;

    return {
      source: data.examGuarded ? 'exam-guard' : 'gemini-live',
      examGuarded: Boolean(data.examGuarded),
      replyAr: data.replyAr,
      speakableScriptAr: data.speakableScriptAr || data.replyAr,
      quickTipAr: data.quickTipAr || localReply.quickTipAr,
      uiControlsExplained: Array.isArray(data.uiControlsExplained)
        ? data.uiControlsExplained
        : undefined,
    };
  } catch {
    window.clearTimeout(timer);
    return localReply;
  }
}

export function buildLocalExcellencePlan(
  telemetry: AICoachTelemetry,
  triggerReason: AICoachTriggerReason = 'on_demand'
): AICoachPlan {
  const {
    masteryPct,
    diagnosticCompleted,
    pendingExamMistakes,
    weakestKc,
    dominantError,
    lastExamPct,
  } = telemetry;

  if (pendingExamMistakes > 0) {
    return {
      source: 'local-adaptive',
      triggerReason,
      generatedAt: Date.now(),
      headlineAr: 'أقصر طريق للامتياز دلوقتي: نظبّط نقط آخر امتحان!',
      adviceAr:
        `عندك ${pendingExamMistakes} أسئلة من الامتحان الرسمي لسه محتاجين نثبّتهم. ` +
        (dominantError ? ERROR_COACH_EXPLAIN_AR[dominantError.code] : 'لو ظبّطناهم دلوقتي درجتك هتطلع فوراً.'),
      recommendedAction: {
        labelEn: `Fix ${pendingExamMistakes} Exam Points`,
        route: '#/practice/exam-remediation',
        reasonAr: 'ندخل على النقط اللي محتاجة مراجعة سؤال بسؤال ونقفّلهم ١٠٠٪.',
      },
      roadmapAr: [
        `١) ظبّطي الـ ${pendingExamMistakes} أسئلة اللي فاتوا في الامتحان الرسمي دلوقتي.`,
        weakestKc
          ? `٢) بعدها راجعي درس ${weakestKc.titleAr} في الشرح والسبورة الملونة.`
          : '٢) اعملي تدريب سريع على أهم قواعد النحو والإملاء.',
        '٣) امتحني التقييم الرسمي للوحدة عشان تتأكدي إن درجتك فوق ٩٠٪.',
      ],
      generatedDrills: [],
      telemetry,
    };
  }

  if (!diagnosticCompleted) {
    return {
      source: 'local-adaptive',
      triggerReason,
      generatedAt: Date.now(),
      headlineAr: 'تعالي نرسم خريطتك الأول في ٥ دقايق!',
      adviceAr:
        'لسه ما عملناش خريطة تأسيسك في اللغة العربية. لما نعملها، نورا هتعرف بالظبط إيه القواعد اللي شاطرة فيها وإيه النقط اللي محتاجة تظبيط.',
      recommendedAction: {
        labelEn: 'Start My Map',
        route: '#/diagnostic',
        reasonAr: 'أسئلة خفيفة من غير درجات — بتحدّدلك أسرع خطة للتفوق.',
      },
      roadmapAr: [
        '١) خلّصي My Map دلوقتي (دوسة واحدة لو نقطة مش فاكراها).',
        '٢) ابدئي بأول درس في الوحدة الأولى واسمعي شرح نورا مع السبورة.',
        '٣) حلّي التدريب الذكي وبعده ادخلي Exam U1.',
      ],
      generatedDrills: [],
      telemetry,
    };
  }

  if (weakestKc && weakestKc.lessonId) {
    const isGap = weakestKc.gate === 'GAP';
    const nextRoute = isGap
      ? `#/lesson/u1/${weakestKc.lessonId}`
      : `#/practice/${weakestKc.lessonId}`;

    return {
      source: 'local-adaptive',
      triggerReason,
      generatedAt: Date.now(),
      headlineAr: isGap
        ? `نقطة ${weakestKc.titleAr} محتاجة نظرة سريعة في الشرح`
        : `جاهزة نثبّت ${weakestKc.titleAr} بالتدريب؟`,
      adviceAr:
        `نسبة إتقانك الكلية دلوقتي ${masteryPct}٪. ` +
        (dominantError
          ? ERROR_COACH_EXPLAIN_AR[dominantError.code]
          : `أهم خطوة هترفع مستواكي دلوقتي هي تثبيت ${weakestKc.titleAr}.`),
      recommendedAction: {
        labelEn: isGap ? 'Open Lesson' : 'Practice Topic',
        route: nextRoute,
        reasonAr: isGap
          ? `هنفتح شرح ${weakestKc.titleAr} بالسبورة الملونة وصوت نورا.`
          : `هنحل تدريب ذكي مركز على ${weakestKc.titleAr} عشان نوصله للامتياز.`,
      },
      roadmapAr: [
        isGap
          ? `١) راجعي بطاقات ${weakestKc.titleAr} واسمعي شرح نورا الصوتي.`
          : `١) خلّصي جولة تدريب واحدة على ${weakestKc.titleAr}.`,
        '٢) راجعي المفردات ومواطن الجمال وقواعد الهمزة بهدوء.',
        lastExamPct !== null && lastExamPct >= 90
          ? '٣) جربي Exam U2 عشان تحافظي على مستواكي الممتاز!'
          : '٣) اختبري نفسك في Exam U1 عشان تشوفي درجتك الجديدة.',
      ],
      generatedDrills: [],
      telemetry,
    };
  }

  return {
    source: 'local-adaptive',
    triggerReason,
    generatedAt: Date.now(),
    headlineAr: 'ممتازة يا سندريلا! إنتي جاهزة لتحدّي التقييم الرسمي!',
    adviceAr:
      `نسبة إتقانك وصلت ${masteryPct}٪ وده مستوى متفوق جداً. دلوقتي أحسن خطوة إنك تحلي تقييم الوحدة الأولى بالكامل بالعربي زي ورقة امتحان الوزارة بالظبط.`,
    recommendedAction: {
      labelEn: 'Take Unit 1 Exam',
      route: '#/exam/arabic-prep1/arabic-prep1-exam1',
      reasonAr: 'محاكاة كاملة لامتحان الوحدة الأولى الرسمي باللغة العربية.',
    },
    roadmapAr: [
      '١) ادخلي Exam U1 وجاوبي بهدوء وبخطوات منظمة.',
      '٢) لو فاتك أي سؤال، دوسي Fix Exam Points عشان نقفّله للأبد.',
      '٣) استخدمي My Plan كل ما تفتحي التطبيق عشان تشوفي خطتك المحدثة.',
    ],
    generatedDrills: [],
    telemetry,
  };
}

interface RawGeminiDrill {
  kcId?: string;
  lessonId?: string;
  promptArBefore?: string;
  keyTermEn?: string;
  keyTermArGloss?: string;
  promptArAfter?: string;
  choices?: Array<{
    id?: string;
    textEn?: string;
    isCorrect?: boolean;
    misconceptionAr?: string;
  }>;
  spotlightHintAr?: string;
  explanationAr?: string;
}

function normalizeGeminiDrills(
  rawDrills: RawGeminiDrill[] | undefined,
  fallbackKcId: string,
  fallbackLessonId: string
): PracticeItem[] {
  if (!Array.isArray(rawDrills)) return [];
  const valid: PracticeItem[] = [];
  const stamp = Date.now();

  for (let i = 0; i < rawDrills.length && valid.length < 3; i++) {
    const d = rawDrills[i];
    if (!d || !Array.isArray(d.choices) || d.choices.length < 3) continue;
    const correctCount = d.choices.filter((c) => Boolean(c.isCorrect)).length;
    if (correctCount !== 1) continue;

    const kcId = (d.kcId || fallbackKcId).trim();
    const lessonId = (d.lessonId || fallbackLessonId).trim();
    const termText = (d.keyTermEn || '').trim();
    const termGloss = (d.keyTermArGloss || termText).trim();

    const promptSpans: RichSpan[] = [];
    if (d.promptArBefore?.trim()) {
      promptSpans.push({ t: 'ar', v: `${d.promptArBefore.trim()} ` });
    }
    if (termText) {
      promptSpans.push({ t: 'term', v: termText, arGloss: termGloss });
    }
    if (d.promptArAfter?.trim()) {
      promptSpans.push({ t: 'ar', v: ` ${d.promptArAfter.trim()}` });
    }
    if (promptSpans.length === 0) continue;

    const correctChoice = d.choices.find((c) => c.isCorrect);
    const normalizedChoices = d.choices.slice(0, 4).map((c, cIdx) => ({
      id: c.id || ['a', 'b', 'c', 'd'][cIdx] || String(cIdx),
      label: [{ t: 'ar' as const, v: String(c.textEn || '').trim() }],
      isCorrect: Boolean(c.isCorrect),
      errorCode: c.isCorrect ? undefined : ('CONCEPT' as ErrorCode),
      misconceptionAr: c.misconceptionAr?.trim() || undefined,
    }));

    if (normalizedChoices.some((c) => !c.label[0].v)) continue;

    valid.push({
      itemId: `ai-drill-${stamp}-${i}`,
      lessonId,
      kcId,
      format: 'mcq',
      difficulty: 0.15,
      sourcePage: 1,
      isTransfer: true,
      prompt: promptSpans,
      choices: normalizedChoices,
      interventionCardIds: [],
      spotlightHintAr: d.spotlightHintAr?.trim() || 'ركّزي في القاعدة الأساسية في السؤال.',
      workedSolutionAr: [{ t: 'ar', v: String(correctChoice?.textEn || '') }],
      explanationAr: d.explanationAr?.trim() || 'ممتازة! دي الإجابة الصحيحة.',
    });
  }

  return valid;
}

export async function requestAICoachPlan(params: {
  snapshot: LearnerSnapshot;
  kcGraph: Record<string, KcNodeDef>;
  manifest: SubjectPackManifest | null;
  currentRoute: string;
  triggerReason: AICoachTriggerReason;
  recentMistakes: RecentMistakeRecord[];
  mode?: AICoachMode;
}): Promise<AICoachPlan> {
  const telemetry = collectCoachTelemetry(params.snapshot, params.kcGraph, params.manifest);
  const localPlan = buildLocalExcellencePlan(telemetry, params.triggerReason);

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return localPlan;
  }

  const availableLessons = getReadyLessonsList(params.manifest).map((l) => ({
    lessonId: l.lessonId,
    unitId: l.unitId,
    titleEn: l.titleAr,
  }));

  const resolvedMode: AICoachMode =
    params.mode ?? (params.triggerReason === 'exam_complete' ? 'deep_diagnosis' : 'fast_nudge');

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 20000);

  try {
    const res = await fetch(apiUrl('/api/coach'), {
      method: 'POST',
      headers: apiHeaders(),
      signal: controller.signal,
      body: JSON.stringify({
        subjectId: params.manifest?.subjectId ?? 'arabic-prep1',
        mode: resolvedMode,
        telemetry,
        currentRoute: params.currentRoute,
        triggerReason: params.triggerReason,
        recentMistakes: params.recentMistakes.slice(-6),
        availableLessons,
      }),
    });
    window.clearTimeout(timer);

    if (!res.ok) return localPlan;

    const data = (await res.json()) as Partial<{
      fallback: boolean;
      headlineAr: string;
      adviceAr: string;
      roadmapAr: string[];
      recommendedAction: { labelEn: string; route: string; reasonAr: string };
      generatedDrills: RawGeminiDrill[];
    }>;

    if (data.fallback) return localPlan;

    if (
      typeof data.headlineAr === 'string' &&
      typeof data.adviceAr === 'string' &&
      Array.isArray(data.roadmapAr) &&
      data.roadmapAr.length > 0
    ) {
      let safeRoute =
        data.recommendedAction?.route && data.recommendedAction.route.startsWith('#/')
          ? data.recommendedAction.route
          : localPlan.recommendedAction.route;

      const lessonShortMatch = safeRoute.match(/^#\/lesson\/([^/]+)$/);
      if (lessonShortMatch) {
        const matched = availableLessons.find((l) => l.lessonId === lessonShortMatch[1]);
        if (matched) {
          safeRoute = `#/lesson/${matched.unitId}/${matched.lessonId}`;
        }
      }

      const fallbackKcId = telemetry.weakestKc?.kcId || 'ar.u1.l2.lazim_mutaaddi';
      const fallbackLessonId = telemetry.weakestKc?.lessonId || 'u1-l2b';
      const generatedDrills = normalizeGeminiDrills(
        data.generatedDrills,
        fallbackKcId,
        fallbackLessonId
      );

      return {
        source: 'gemini-live',
        triggerReason: params.triggerReason,
        generatedAt: Date.now(),
        headlineAr: data.headlineAr,
        adviceAr: data.adviceAr,
        recommendedAction: {
          labelEn: data.recommendedAction?.labelEn || localPlan.recommendedAction.labelEn,
          route: safeRoute,
          reasonAr: data.recommendedAction?.reasonAr || localPlan.recommendedAction.reasonAr,
        },
        roadmapAr: data.roadmapAr.slice(0, 4),
        generatedDrills,
        telemetry,
      };
    }
  } catch {
    window.clearTimeout(timer);
  }

  return localPlan;
}

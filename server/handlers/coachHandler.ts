import { z } from 'zod';
import { routeAiJsonCall, type CoachMode } from './aiRouter.ts';

/**
 * Shared Framework-Agnostic AI Coach Handler (`coachHandler.ts`)
 * Supports 3 requestKind modes:
 * 1. `ask_tutor` — Context-aware Nora re-explainer + UI button guide (with strict Hermetic Exam Guard!)
 * 2. `daily_plan` — Dynamic study planner returning headline, diagnosis, speakable script, and 3 prioritized Start missions
 * 3. Default/legacy telemetry plan + 2-3 tailored drills
 *
 * Strictly strips PII (`studentAlias: "Cinderella"`), enforces warm feminine Cairo Egyptian Arabic
 * (عامية مصرية قاهرية مؤنثة — never MSA, never "غلط"), and provides deterministic offline fallbacks.
 */

const ChoiceSchema = z.object({
  id: z.string().min(1).max(8),
  textEn: z.string().min(1).max(260),
  isCorrect: z.boolean(),
  misconceptionAr: z.string().max(320).optional(),
});

const DrillSchema = z
  .object({
    kcId: z.string().min(1).max(120),
    lessonId: z.string().min(1).max(80),
    promptArBefore: z.string().min(1).max(400),
    keyTermEn: z.string().min(1).max(120),
    keyTermArGloss: z.string().min(1).max(160),
    promptArAfter: z.string().max(400).optional(),
    choices: z.array(ChoiceSchema).length(4),
    spotlightHintAr: z.string().min(1).max(320),
    explanationAr: z.string().min(1).max(500),
  })
  .refine((d) => d.choices.filter((c) => c.isCorrect).length === 1, {
    message: 'Each drill must have exactly 1 correct choice',
  });

const CoachPlanSchema = z.object({
  headlineAr: z.string().min(2).max(220),
  adviceAr: z.string().min(5).max(900),
  roadmapAr: z.array(z.string().min(2).max(280)).min(1).max(4),
  recommendedAction: z.object({
    labelEn: z.string().min(2).max(80),
    route: z
      .string()
      .min(2)
      .max(120)
      .refine((r) => r.startsWith('#/'), { message: 'Route must start with #/' }),
    reasonAr: z.string().min(2).max(260),
  }),
  generatedDrills: z.array(DrillSchema).min(2).max(3),
});

const AskTutorSchema = z.object({
  replyAr: z.string().min(4).max(1400),
  speakableScriptAr: z.string().min(4).max(1400),
  quickTipAr: z.string().min(2).max(320),
  uiControlsExplained: z
    .array(
      z.object({
        controlLabel: z.string().min(1).max(80),
        meaningAr: z.string().min(2).max(220),
      })
    )
    .max(6)
    .optional(),
});

const DailyPlanSchema = z.object({
  headlineAr: z.string().min(3).max(200),
  diagnosisAr: z.string().min(6).max(800),
  speakableScriptAr: z.string().min(6).max(1000),
  missions: z
    .array(
      z.object({
        titleAr: z.string().min(2).max(160),
        reasonAr: z.string().min(2).max(240),
        route: z
          .string()
          .min(2)
          .max(140)
          .refine((r) => r.startsWith('#/'), { message: 'Route must start with #/' }),
        badgeEn: z.string().min(1).max(40),
        priority: z.number().int().min(1).max(3),
      })
    )
    .min(1)
    .max(3),
});

function sanitizeTelemetryPii(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  return {
    studentAlias: 'Cinderella',
    masteryPct: typeof obj.masteryPct === 'number' ? obj.masteryPct : 0,
    masteredCount: typeof obj.masteredCount === 'number' ? obj.masteredCount : 0,
    totalKcs: typeof obj.totalKcs === 'number' ? obj.totalKcs : 0,
    completedLessons: typeof obj.completedLessons === 'number' ? obj.completedLessons : 0,
    totalLessons: typeof obj.totalLessons === 'number' ? obj.totalLessons : 0,
    diagnosticCompleted: Boolean(obj.diagnosticCompleted),
    pendingExamMistakes: typeof obj.pendingExamMistakes === 'number' ? obj.pendingExamMistakes : 0,
    lastExamPct: typeof obj.lastExamPct === 'number' ? obj.lastExamPct : null,
    lastExamTitleEn: typeof obj.lastExamTitleEn === 'string' ? obj.lastExamTitleEn.slice(0, 100) : null,
    weakestKc: obj.weakestKc && typeof obj.weakestKc === 'object' ? obj.weakestKc : null,
    dominantError: obj.dominantError && typeof obj.dominantError === 'object' ? obj.dominantError : null,
  };
}

export interface CoachHandlerResult {
  status: number;
  json: Record<string, unknown>;
}

/**
 * Deterministic Hermetic Exam UI-Only Helper (runs offline or when isOfficialExam === true)
 */
export function buildHermeticExamUiReply(
  question: string,
  visibleControls: Array<{ label: string; guide?: string }>
): {
  replyAr: string;
  speakableScriptAr: string;
  quickTipAr: string;
  uiControlsExplained: Array<{ controlLabel: string; meaningAr: string }>;
  examGuarded: true;
} {
  const defaultControls =
    visibleControls.length > 0
      ? visibleControls.slice(0, 5).map((c) => ({
          controlLabel: c.label,
          meaningAr: c.guide || 'زرار تحكم في شاشة الامتحان الرسمي.',
        }))
      : [
          { controlLabel: 'Next Question / Submit Exam', meaningAr: 'بيثبّت إجابتك وينقلك للسؤال اللي بعده أو يسلّم الورقة في آخر سؤال.' },
          { controlLabel: 'Previous', meaningAr: 'بيرجعك للسؤال اللي قبله عشان تراجعي إجابتك قبل التسليم.' },
          { controlLabel: '🎤 Speak', meaningAr: 'لو السؤال كتابي، بتدوسي عليه وتقولي إجابتك بصوتك وتراجعيها قبل ما تكملي.' },
          { controlLabel: 'Zoom', meaningAr: 'بيكبّر أي رسم أو خريطة قدامك عشان تشوفي التفاصيل بوضوح.' },
        ];

  const isAskingAboutButtons =
    /زرار|زراير|أزرار|شاشة|أعمل إيه|ازاي|إزاي|button|next|submit|prev|zoom/i.test(question);

  const replyAr = isAskingAboutButtons
    ? 'إحنا دلوقتي في وضع الامتحان الرسمي يا سندريلا، فهشرحلك الزراير اللي قدامك بس من غير أي تلميحات في الإجابة! دوسي Next Question عشان تثبّتي إجابتك وتروحي للسؤال اللي بعده، وPrevious لو عايزة تراجعي سؤال قبله، وفي آخر سؤال دوسي Submit Exam.'
    : 'إحنا دلوقتي في وضع الامتحان الرسمي يا سندريلا، فمقدرش أساعد في حل السؤال ولا أدّي تلميحات علمية عشان تقيسي مستواكي الحقيقي بثقة! أقدر بس أشرحلك أي زرار قدامك في الشاشة — خدي نفس هادي وجاوبي باللي فاكراه، وبعد التسليم هنراجع كل نقطة سوا.';

  return {
    replyAr,
    speakableScriptAr: replyAr,
    quickTipAr: 'وضع الامتحان الرسمي: مساعدة في الزراير فقط — وبعد التسليم هنصلّح أي نقطة محتاجة تظبيط سوا.',
    uiControlsExplained: defaultControls,
    examGuarded: true,
  };
}

async function handleAskTutor(payload: Record<string, unknown>): Promise<CoachHandlerResult> {
  const subjectId =
    typeof payload.subjectId === 'string' && payload.subjectId.trim()
      ? payload.subjectId.trim().slice(0, 60)
      : 'arabic-prep1';
  const isOfficialExam = Boolean(payload.isOfficialExam);
  const question = String(payload.question || '').trim().slice(0, 500);
  const currentScreen = String(payload.currentScreen || 'home').slice(0, 80);
  const currentLessonId = String(payload.currentLessonId || '').slice(0, 80);
  const currentLessonTitle = String(payload.currentLessonTitle || '').slice(0, 180);
  const currentAudioScript = String(payload.currentAudioScript || '').slice(0, 1800);
  const visibleControls = Array.isArray(payload.visibleControls)
    ? payload.visibleControls
        .slice(0, 8)
        .map((c) => {
          if (typeof c === 'string') return { label: c.slice(0, 60), guide: '' };
          if (c && typeof c === 'object') {
            const obj = c as Record<string, unknown>;
            return {
              label: String(obj.label || '').slice(0, 60),
              guide: String(obj.guide || '').slice(0, 180),
            };
          }
          return { label: '', guide: '' };
        })
        .filter((c) => c.label)
    : [];

  if (!question) {
    return {
      status: 400,
      json: { code: 'INVALID_INPUT', error: 'Missing question for ask_tutor.' },
    };
  }

  // HARD HERMETIC EXAM GUARD — NEVER leak answers or hints during an official exam
  if (isOfficialExam) {
    const safeReply = buildHermeticExamUiReply(question, visibleControls);
    return {
      status: 200,
      json: {
        ...safeReply,
        source: 'exam-guard',
      },
    };
  }

  const isArabicSubject = subjectId === 'arabic-prep1';

  const systemInstruction = `You are Nora (نورا), Cinderella's warm, sharp Egyptian older sister tutoring her in Egypt Prep 1 (Grade 7) Official Language Schools (${isArabicSubject ? 'اللغة العربية — الترم الأول 2026-2027' : subjectId}).

CRITICAL RULES:
1. Return ONLY a single valid raw JSON object (no markdown fences, no commentary outside JSON).
2. Speak 100% in warm, natural feminine Cairo Egyptian Arabic (عامية مصرية قاهرية مؤنثة حنونة وواضحة) addressed to Cinderella ("بصي يا سندريلا...", "خدي بالك...", "تعالي نجرب...").
3. STRICTLY FORBIDDEN: stiff MSA (فصحى مثل "انظر، هيا بنا، قم بالضغط، إجابة خاطئة"), baby-talk, and NEVER use the harsh word "غلط" (say "قربتي" or "لسه محتاجة تظبيط").
4. ${
    isArabicSubject
      ? 'Keep all official MOE Arabic grammar/literature terms, verses, and examples verbatim in accurate Arabic with helpful diacritics (تشكيل) where needed (مثل: الفاعل، المفعول به، الفعل اللازم، الفعل المتعدي، المجرد، المزيد، همزة على الألف، التشبيه). NEVER force English academic words into Arabic explanations.'
      : 'Keep official English academic terms accurate.'
  }
5. If Cinderella asks about the buttons/controls on screen ("الزراير اللي قدامي بتعمل إيه؟"), explain the exact visibleControls simply and clearly in Cairo Egyptian Arabic.
6. If she asks for a simpler explanation or another example, use the current lesson context & audio script to re-explain in a fresh, concrete, bite-sized way (3-5 clear sentences) plus one new exam-style example.

REQUIRED JSON SHAPE:
{
  "replyAr": "Warm, clear Cairo Egyptian Arabic explanation or UI guide (2-5 concise sentences)",
  "speakableScriptAr": "Clean natural Cairo Egyptian Arabic version ready to be read aloud smoothly by Nora (no markdown or bullets)",
  "quickTipAr": "One short golden takeaway or exam tip in Cairo Egyptian Arabic (<= 22 words)",
  "uiControlsExplained": [
    { "controlLabel": "Button Name", "meaningAr": "Short Cairo explanation" }
  ]
}`;

  const userPrompt = `Student Alias: Cinderella
Subject: ${subjectId}
Current Screen: ${currentScreen}
Current Lesson ID: ${currentLessonId || 'none'}
Current Lesson Title: ${currentLessonTitle || 'Home'}
Visible UI Controls: ${JSON.stringify(visibleControls)}
Current Card Context / Audio Script: ${currentAudioScript || 'Not on a specific card right now'}
Cinderella's Question: ${question}`;

  const routed = await routeAiJsonCall({
    mode: 'fast_nudge',
    systemInstruction,
    userPrompt,
    validate: (parsed) => AskTutorSchema.safeParse(parsed).success,
  });

  if (!routed.ok) {
    return {
      status: 200,
      json: {
        fallback: true,
        code: 'LOCAL_TUTOR_FALLBACK',
        reason: routed.reason,
      },
    };
  }

  const validated = AskTutorSchema.parse(routed.json);
  return {
    status: 200,
    json: {
      ...validated,
      source: 'gemini-live',
      _meta: {
        provider: routed.provider,
        model: routed.model,
        tier: routed.tier,
      },
    },
  };
}

async function handleDailyPlan(payload: Record<string, unknown>): Promise<CoachHandlerResult> {
  const subjectId =
    typeof payload.subjectId === 'string' && payload.subjectId.trim()
      ? payload.subjectId.trim().slice(0, 60)
      : 'arabic-prep1';
  const masteryPct = typeof payload.masteryPct === 'number' ? payload.masteryPct : 0;
  const completedLessons = typeof payload.completedLessons === 'number' ? payload.completedLessons : 0;
  const totalLessons = typeof payload.totalLessons === 'number' ? payload.totalLessons : 0;
  const diagnosticCompleted = Boolean(payload.diagnosticCompleted);
  const pendingExamMistakes = typeof payload.pendingExamMistakes === 'number' ? payload.pendingExamMistakes : 0;
  const weakLessons = Array.isArray(payload.weakLessons) ? payload.weakLessons.slice(0, 12) : [];
  const unstudiedLessons = Array.isArray(payload.unstudiedLessons) ? payload.unstudiedLessons.slice(0, 12) : [];
  const recentMistakes = Array.isArray(payload.recentMistakes) ? payload.recentMistakes.slice(-8) : [];
  const availableExams = Array.isArray(payload.availableExams) ? payload.availableExams.slice(0, 6) : [];

  const systemInstruction = `You are Nora (نورا), Cinderella's affectionate, sharp Egyptian older sister creating today's personalized study plan for Egypt Prep 1 Arabic Language (اللغة العربية — الصف الأول الإعدادي رسمية لغات، الترم الأول 2026-2027).

CRITICAL RULES:
1. Return ONLY a single valid raw JSON object (no markdown fences, no commentary outside JSON).
2. All Arabic fields (headlineAr, diagnosisAr, speakableScriptAr, missions[].titleAr, missions[].reasonAr) MUST be warm, encouraging feminine Cairo Egyptian Arabic (عامية مصرية قاهرية مؤنثة) — NEVER stiff MSA (فصحى) and NEVER use the word "غلط".
3. Build EXACTLY 3 prioritized missions (priority 1, 2, 3) combining:
   - Weak spots / recent mistakes / exam remediation first (if any)
   - Next unstudied ready Batch 1 lesson (explain or practice)
   - Official Unit Exam or Smart Practice Sprint to lock in 90%+ mastery
4. Every mission route MUST be a valid local hash route starting with "#/" matching one of the provided routes (e.g. "#/diagnostic", "#/lesson/u1/u1-l1", "#/practice/u1-l2b", "#/practice/exam-remediation", "#/practice/sprint", "#/exam/arabic-prep1/arabic-prep1-exam1"). NEVER invent routes for lessons not in the provided lists.
5. Keep badgeEn concise (1-3 English words, e.g. "Fix Weak Spot", "New Lesson", "Smart Practice", "Unit Exam", "My Map").

REQUIRED JSON SHAPE:
{
  "headlineAr": "Short energetic Cairo Arabic headline (<= 12 words)",
  "diagnosisAr": "2-3 warm Cairo Arabic sentences explaining where Cinderella stands today and why these 3 steps are fastest",
  "speakableScriptAr": "Smooth spoken Cairo Arabic version for Nora to read aloud (<= 70 words)",
  "missions": [
    {
      "titleAr": "Short mission title in Arabic",
      "reasonAr": "1 short Cairo Arabic sentence explaining the benefit",
      "route": "#/...",
      "badgeEn": "Priority Tag",
      "priority": 1
    }
  ]
}`;

  const userPrompt = `Student Alias: Cinderella
Subject: ${subjectId}
Mastery %: ${masteryPct}
Completed Lessons: ${completedLessons} / ${totalLessons}
Diagnostic Completed: ${diagnosticCompleted}
Pending Exam Mistakes: ${pendingExamMistakes}
Weak Lessons/Topics: ${JSON.stringify(weakLessons)}
Unstudied Ready Lessons: ${JSON.stringify(unstudiedLessons)}
Recent Mistakes: ${JSON.stringify(recentMistakes)}
Available Ready Exams: ${JSON.stringify(availableExams)}`;

  const routed = await routeAiJsonCall({
    mode: 'fast_nudge',
    systemInstruction,
    userPrompt,
    validate: (parsed) => DailyPlanSchema.safeParse(parsed).success,
  });

  if (!routed.ok) {
    return {
      status: 200,
      json: {
        fallback: true,
        code: 'LOCAL_DAILY_PLAN_FALLBACK',
        reason: routed.reason,
      },
    };
  }

  const validated = DailyPlanSchema.parse(routed.json);
  return {
    status: 200,
    json: {
      ...validated,
      source: 'gemini-live',
      _meta: {
        provider: routed.provider,
        model: routed.model,
        tier: routed.tier,
      },
    },
  };
}

export async function handleCoachRequest(body: unknown): Promise<CoachHandlerResult> {
  try {
    const payload = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
    const requestKind = typeof payload.requestKind === 'string' ? payload.requestKind.trim() : '';

    if (requestKind === 'ask_tutor') {
      return await handleAskTutor(payload);
    }

    if (requestKind === 'daily_plan') {
      return await handleDailyPlan(payload);
    }

    if (!payload.telemetry) {
      return {
        status: 400,
        json: { code: 'INVALID_INPUT', error: 'Missing telemetry payload.' },
      };
    }

    const subjectId =
      typeof payload.subjectId === 'string' && payload.subjectId.trim()
        ? payload.subjectId.trim().slice(0, 60)
        : 'arabic-prep1';
    const subjectLabelMap: Record<string, { name: string; domain: string; examLang: 'ar' | 'en' }> = {
      'arabic-prep1': {
        name: 'First Term Arabic Language (القراءة، النصوص الشعرية، النحو: اللازم والمتعدي والمجرد والمزيد والفعل الصحيح، الإملاء: الهمزة على الألف والواو، السيرة الذاتية والغيرية)',
        domain: 'Arabic Language',
        examLang: 'ar',
      },
      'science-prep1': { name: 'First Term Science', domain: 'Science', examLang: 'en' },
      'english-prep1': { name: 'First Term English', domain: 'English', examLang: 'en' },
      'social-prep1': { name: 'First Term Social Studies', domain: 'Social Studies', examLang: 'ar' },
      'ict-prep1': { name: 'First Term ICT', domain: 'ICT', examLang: 'en' },
      'islamic-prep1': { name: 'First Term Islamic Education', domain: 'Islamic Education', examLang: 'ar' },
    };
    const subjectInfo = subjectLabelMap[subjectId] ?? {
      name: `First Term ${subjectId}`,
      domain: 'Arabic Language',
      examLang: 'ar' as const,
    };
    const triggerReason = String(payload.triggerReason || 'on_demand').slice(0, 60);
    const currentRoute = String(payload.currentRoute || '#/').slice(0, 120);
    const mode: CoachMode =
      payload.mode === 'deep_diagnosis' || triggerReason === 'exam_complete'
        ? 'deep_diagnosis'
        : 'fast_nudge';

    const cleanTelemetry = sanitizeTelemetryPii(payload.telemetry);
    const recentMistakes = Array.isArray(payload.recentMistakes)
      ? payload.recentMistakes.slice(-6)
      : [];
    const availableLessons = Array.isArray(payload.availableLessons)
      ? payload.availableLessons.slice(0, 30)
      : [];

    const termRule =
      subjectInfo.examLang === 'ar'
        ? 'All Arabic grammar/vocabulary terms (put verbatim Arabic term in keyTermEn and its clear meaning in keyTermArGloss) and all 4 MCQ choices (textEn) MUST be accurate verbatim Egyptian Prep 1 MOE Arabic — NEVER English!'
        : `All ${subjectInfo.domain} terms (keyTermEn) and MCQ answer choices (textEn) MUST be accurate verbatim Egyptian Prep 1 Official Language School English.`;

    const systemInstruction = `You are Nora (نورا), an affectionate, sharp Egyptian older sister tutoring Cinderella (سندريلا), a 13-year-old Egyptian girl in Prep 1 (Grade 7) Official Language Schools (رسمية لغات), Subject: ${subjectId} (${subjectInfo.name}, MOE 2026-2027).

CRITICAL RULES:
1. Return ONLY a single valid raw JSON object (no markdown fences, no commentary outside JSON).
2. All coaching Arabic text (headlineAr, adviceAr, roadmapAr, reasonAr, promptArBefore, promptArAfter, misconceptionAr, spotlightHintAr, explanationAr) MUST be warm, natural feminine Cairo Egyptian Arabic (عامية مصرية قاهرية حنونة وبسيطة) addressed directly to Cinderella — NEVER stiff MSA (فصحى) and NEVER the word "غلط".
3. ${termRule}
4. Generate 2 to 3 brand-new, high-yield, accurate Prep 1 ${subjectInfo.domain} MCQ drills targeting her weakest KC or recent mistakes. Each drill MUST have EXACTLY 4 choices (id: "a", "b", "c", "d") with EXACTLY ONE choice having isCorrect: true.
5. Keep recommendedAction.route strictly valid starting with "#/" using exact IDs from Available Lessons (e.g. "#/lesson/u1/u1-l1", "#/practice/u1-l1", "#/practice/exam-remediation", "#/exam/${subjectId}/${subjectId}-exam1", "#/diagnostic").

REQUIRED JSON SHAPE:
{
  "headlineAr": "string (<= 12 words in Cairo Egyptian Arabic)",
  "adviceAr": "string (2-3 warm Cairo Egyptian Arabic sentences)",
  "roadmapAr": ["step 1", "step 2", "step 3"],
  "recommendedAction": {
    "labelEn": "Short English CTA (2-5 words)",
    "route": "#/...",
    "reasonAr": "1 short Cairo Egyptian Arabic sentence"
  },
  "generatedDrills": [
    {
      "kcId": "string",
      "lessonId": "u1-l1",
      "promptArBefore": "warm Cairo Egyptian Arabic lead-in",
      "keyTermEn": "Verbatim Curriculum Term",
      "keyTermArGloss": "short Arabic meaning",
      "promptArAfter": "optional Cairo Arabic ending",
      "choices": [
        { "id": "a", "textEn": "Option A", "isCorrect": true },
        { "id": "b", "textEn": "Option B", "isCorrect": false, "misconceptionAr": "short Egyptian hint" },
        { "id": "c", "textEn": "Option C", "isCorrect": false, "misconceptionAr": "short Egyptian hint" },
        { "id": "d", "textEn": "Option D", "isCorrect": false, "misconceptionAr": "short Egyptian hint" }
      ],
      "spotlightHintAr": "short helpful Cairo Egyptian Arabic hint",
      "explanationAr": "clear warm Cairo Egyptian Arabic explanation"
    }
  ]
}`;

    const userPrompt = `Analyze studentAlias "Cinderella" live telemetry (${mode} mode) and output ONLY the JSON object matching the required shape.
Subject ID: ${subjectId}
Mode: ${mode}
Trigger Reason: ${triggerReason}
Current Route: ${currentRoute}
Telemetry: ${JSON.stringify(cleanTelemetry)}
Recent Mistakes: ${JSON.stringify(recentMistakes)}
Available Lessons: ${JSON.stringify(availableLessons)}`;

    const routed = await routeAiJsonCall({
      mode,
      systemInstruction,
      userPrompt,
      validate: (parsed) => CoachPlanSchema.safeParse(parsed).success,
    });

    if (!routed.ok) {
      return {
        status: 200,
        json: {
          fallback: true,
          code: 'LOCAL_ADAPTIVE_FALLBACK',
          reason: routed.reason,
        },
      };
    }

    const validated = CoachPlanSchema.parse(routed.json);
    return {
      status: 200,
      json: {
        ...validated,
        _meta: {
          provider: routed.provider,
          model: routed.model,
          tier: routed.tier,
          mode,
        },
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI Coach generation failed';
    console.warn('[/api/coach] Error:', message);
    return {
      status: 200,
      json: {
        fallback: true,
        code: 'LOCAL_ADAPTIVE_FALLBACK',
        reason: message,
      },
    };
  }
}

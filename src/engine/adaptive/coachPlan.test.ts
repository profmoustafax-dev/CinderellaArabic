import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildLocalAskNoraFallback, buildLocalDailyStudyPlan } from './aiCoach';
import { buildHermeticExamUiReply } from '../../../server/handlers/coachHandler';
import type { KcNodeDef, LearnerSnapshot, SubjectPackManifest } from '../types';

test('Hermetic Exam Guard refuses academic hints while still explaining UI buttons', () => {
  const answerAttempt = buildHermeticExamUiReply('إيه إجابة السؤال التالت؟ هل الفعل لازم ولا متعدي؟', []);
  assert.ok(answerAttempt.replyAr.includes('وضع الامتحان الرسمي'));
  assert.equal(answerAttempt.examGuarded, true);
  assert.ok(!answerAttempt.replyAr.includes('متعدي'));

  const uiHelp = buildHermeticExamUiReply('إزاي أستخدم زرار Submit أو التكبير Zoom؟', [
    { label: 'Submit Exam', guide: 'تسليم الورقة' },
  ]);
  assert.ok(uiHelp.replyAr.includes('Submit'));
  assert.ok(uiHelp.replyAr.includes('وضع الامتحان الرسمي'));
});

test('buildLocalAskNoraFallback enforces Hermetic Exam Guard when isOfficialExam is true', () => {
  const reply = buildLocalAskNoraFallback({
    question: 'اشرحيلي الإجابة',
    isOfficialExam: true,
    currentScreen: 'exam',
    visibleControls: [{ label: 'Next Question', guide: 'السؤال التالي' }],
  });
  assert.ok(reply.replyAr.includes('وضع الامتحان الرسمي'));
  assert.equal(reply.examGuarded, true);
});

test('buildLocalDailyStudyPlan returns 3 prioritized 1-tap Start missions using real manifest', () => {
  const packDir = path.resolve(process.cwd(), 'public/subjects/arabic-prep1');
  const manifest = JSON.parse(fs.readFileSync(path.join(packDir, 'manifest.json'), 'utf-8')) as SubjectPackManifest;
  const skills = JSON.parse(fs.readFileSync(path.join(packDir, 'skills.json'), 'utf-8')) as { nodes: KcNodeDef[] };
  const kcGraph: Record<string, KcNodeDef> = {};
  for (const n of skills.nodes) kcGraph[n.kcId] = n;

  const snapshot: LearnerSnapshot = {
    version: 1,
    updatedAt: Date.now(),
    sessionsCompleted: 1,
    sprintsToday: 0,
    lastSprintDayIso: '2026-10-01',
    weeklyActiveDays: ['2026-10-01'],
    diagnosticCompleted: false,
    completedCardIds: [],
    completedLessonIds: [],
    kcStates: {},
    repairStack: [],
    examHistory: [],
    examRemediationQueue: [],
    preferences: {
      theme: 'light',
      coachMuted: false,
      sfxMuted: false,
      examTimerOptIn: false,
    },
  };

  const plan = buildLocalDailyStudyPlan({ snapshot, kcGraph, manifest });

  assert.ok(plan.headlineAr.length > 5);
  assert.ok(plan.diagnosisAr.length > 10);
  assert.equal(plan.missions.length, 3);
  assert.equal(plan.missions[0].route, '#/diagnostic');
  assert.ok(plan.missions[1].route.includes('/lesson/unit-01/u1-l1'));

  const totalReadyLessons = manifest.units.reduce(
    (sum, u) => sum + u.lessons.filter((l) => l.status !== 'coming_batch_2').length,
    0
  );
  assert.equal(totalReadyLessons, 18);

  const afterUnits12: LearnerSnapshot = {
    ...snapshot,
    diagnosticCompleted: true,
    completedLessonIds: [
      ...manifest.units[0].lessons.map((l) => l.lessonId),
      ...manifest.units[1].lessons.map((l) => l.lessonId),
    ],
  };
  const planUnit3 = buildLocalDailyStudyPlan({ snapshot: afterUnits12, kcGraph, manifest });
  assert.ok(planUnit3.missions.some((m) => m.route.includes('/lesson/unit-03/')));
});

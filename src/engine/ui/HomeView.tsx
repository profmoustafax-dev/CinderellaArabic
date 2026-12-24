import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Download,
  Flame,
  Lock,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import { Shell } from './Shell';
import { useEngineStore } from '../store/useEngineStore';
import { sfxEngine, playTapSfx } from '../audio/sfx';
import { audioArbitrator } from '../audio/AudioArbitrator';
import { usePWAInstall } from '../pwa/usePWAInstall';
import { OfflineAudioCard } from './OfflineAudioCard';

/**
 * Main Zero-Scroll Mobile Learning Studio Home — Prep 1 Arabic (اللغة العربية)
 * Clean compact English mobile controls + 100% verbatim MOE Arabic unit & lesson titles
 * Clearly badges Batch 2 lessons & units as "الجزء الثاني قريباً".
 */

export const HomeView: React.FC = () => {
  const { manifest, units, snapshot, offlineUnits, navigate, setActiveScreenContext } = useEngineStore();
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [selectedUnitIdx, setSelectedUnitIdx] = useState(0);
  const [showFinalPicker, setShowFinalPicker] = useState(false);

  useEffect(() => {
    setActiveScreenContext({
      screen: 'home',
      isOfficialExam: false,
      lessonTitle: manifest?.subjectNameAr || 'اللغة العربية — الصف الأول الإعدادي',
    });
  }, [manifest?.subjectNameAr, setActiveScreenContext]);

  if (!manifest) return null;

  const currentUnitMeta = manifest.units[selectedUnitIdx] ?? manifest.units[0];
  const currentUnitData = units[currentUnitMeta.unitId];
  const isUnitReady = currentUnitMeta.status === 'ready' && Boolean(currentUnitData);
  const isUnitOffline = Boolean(offlineUnits[currentUnitMeta.unitId]);
  const readyLessonsCount = currentUnitMeta.lessons.filter(
    (l) => l.status !== 'coming_batch_2'
  ).length;
  const unitExam = isUnitReady
    ? manifest.exams.find(
        (e) => e.unitScope.length === 1 && e.unitScope.includes(currentUnitMeta.unitId)
      )
    : undefined;
  const comprehensiveExams = manifest.exams.filter((e) => e.unitScope.length > 1);
  const comprehensiveExam = comprehensiveExams[0];
  const isArabicSubject = manifest.examLanguage === 'ar';

  const handleStartStudy = () => {
    sfxEngine.unlock();
    audioArbitrator.unlock();
    playTapSfx();
    if (!snapshot.diagnosticCompleted) {
      navigate('#/diagnostic');
      return;
    }
    navigate('#/practice/sprint');
    void audioArbitrator.coachSay('session_welcome', { force: true, eventKind: 'sprint' });
  };

  const unitGridCols =
    manifest.units.length === 3
      ? 'grid-cols-3'
      : manifest.units.length === 2
        ? 'grid-cols-2'
        : 'grid-cols-4';

  return (
    <Shell
      title={isArabicSubject ? 'اللغة العربية' : manifest.subjectNameEn}
      subtitle={`Prep 1 · Term ${manifest.term} · ${manifest.textbookAuthority.editionYear}`}
      stageKey={`home-${currentUnitMeta.unitId}`}
      bottomZone={
        <div className="space-y-1.5" dir="ltr">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleStartStudy}
              data-guide="يبدأ جولتك الذكية اليومية أو خريطة تأسيسك في النحو والقراءة أول مرة"
              className="flex-1 min-h-[46px] px-3 rounded-2xl bg-[var(--brand-primary)] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 tap-tactile min-w-0"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span className="truncate">
                {snapshot.diagnosticCompleted ? 'Start Study (12m)' : 'Start My Map'}
              </span>
            </button>

            {unitExam && (
              <button
                type="button"
                onClick={() => {
                  sfxEngine.unlock();
                  playTapSfx();
                  navigate(`#/exam/${manifest.subjectId}/${unitExam.examId}`);
                }}
                data-guide="يدخلك على التقييم الرسمي للوحدة باللغة العربية بدرجات الوزارة"
                className="min-h-[46px] px-3 rounded-2xl bg-[var(--bg-subtle)] text-[var(--ink-primary)] font-bold text-xs flex items-center gap-1.5 border border-[var(--border-hairline)] tap-tactile shrink-0"
              >
                <ClipboardCheck className="w-4 h-4 text-[var(--brand-rose)] shrink-0" />
                Exam U{currentUnitMeta.officialOrder}
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => {
                playTapSfx();
                navigate('#/diagnostic');
              }}
              data-guide="خريطة التأسيس السريعة على قواعد المراجعة العامة"
              className="min-h-[34px] rounded-xl text-[11px] font-bold text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] flex items-center justify-center gap-1"
            >
              <Compass className="w-3.5 h-3.5 shrink-0" /> My Map
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSfx();
                navigate('#/progress');
              }}
              data-guide="يورّيكِ تقدمك وإعدادات الأوفلاين والنسخة الاحتياطية"
              className="min-h-[34px] rounded-xl text-[11px] font-bold text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] flex items-center justify-center gap-1"
            >
              <Award className="w-3.5 h-3.5 shrink-0" /> Progress
            </button>
            {comprehensiveExam ? (
              <button
                type="button"
                onClick={() => {
                  sfxEngine.unlock();
                  playTapSfx();
                  if (comprehensiveExams.length > 1) {
                    setShowFinalPicker(true);
                  } else {
                    navigate(`#/exam/${manifest.subjectId}/${comprehensiveExam.examId}`);
                  }
                }}
                data-guide="التقييمات الشاملة من كتاب الوزارة الرسمي"
                className="min-h-[34px] rounded-xl text-[11px] font-bold text-[var(--brand-rose)] bg-[var(--brand-rose)]/10 flex items-center justify-center gap-1 tap-tactile"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" /> Final Exam
              </button>
            ) : !isInstalled && isInstallable ? (
              <button
                type="button"
                onClick={() => {
                  playTapSfx();
                  void install();
                }}
                className="min-h-[34px] rounded-xl text-[11px] font-bold text-[var(--brand-primary)] bg-[var(--brand-primary-soft)] flex items-center justify-center gap-1"
              >
                <Download className="w-3.5 h-3.5 shrink-0" /> Install App
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  playTapSfx();
                  navigate('#/practice/sprint');
                }}
                data-guide="جولة تدريب سريعة ومختلطة على أهم أسئلة النحو والقراءة والإملاء"
                className="min-h-[34px] rounded-xl text-[11px] font-bold text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] flex items-center justify-center gap-1"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" /> Quick Practice
              </button>
            )}
          </div>
        </div>
      }
    >
      <div className="w-full space-y-2">
        {/* Warm Cairo Greeting + Status */}
        <div className="flex items-center justify-between px-1 gap-2">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold text-[var(--ink-primary)] leading-tight">
              أهلاً يا سندريلا
            </h2>
            <p className="text-[11px] sm:text-xs text-[var(--ink-secondary)]">
              منهج اللغة العربية الرسمي · ٣ وحدات كاملة + ٣ امتحانات شاملة
            </p>
          </div>
          <div className="text-end text-[11px] font-bold shrink-0" dir="ltr">
            <div className="text-[var(--state-mastery)]">
              {isUnitOffline ? 'Offline Ready ✓' : 'Offline Supported ✓'}
            </div>
            {snapshot.examRemediationQueue.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  playTapSfx();
                  navigate('#/practice/exam-remediation');
                }}
                className="text-[var(--brand-rose)] underline mt-0.5"
              >
                Fix {snapshot.examRemediationQueue.length} Exam Points
              </button>
            )}
          </div>
        </div>

        {/* Unit Selector Tabs (All 3 Official MOE Term 1 Arabic Units) */}
        <div
          dir="ltr"
          className={`grid ${unitGridCols} gap-1.5`}
          role="tablist"
          aria-label="Curriculum Units"
          data-guide="اختاري الوحدة اللي عايزة تذاكريها من منهج اللغة العربية"
        >
          {manifest.units.map((u, idx) => {
            const active = idx === selectedUnitIdx;
            const isBatch2 = u.status === 'coming_batch_2' || u.status === 'pending_pack';
            return (
              <button
                key={u.unitId}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  playTapSfx();
                  setSelectedUnitIdx(idx);
                }}
                className={`min-h-[44px] px-2 py-1.5 rounded-2xl border text-xs font-bold flex flex-col items-center justify-center tap-tactile ${
                  active
                    ? 'bg-[var(--brand-primary)] text-white border-transparent'
                    : 'bg-[var(--bg-surface)] text-[var(--ink-primary)] border-[var(--border-hairline)]'
                }`}
              >
                <span className="tabular-nums">Unit {u.officialOrder}</span>
                {isBatch2 ? (
                  <span className="text-[9.5px] opacity-85 leading-tight">الجزء ٢ قريباً</span>
                ) : (
                  <span className="text-[9.5px] opacity-85 truncate max-w-full leading-tight" dir="rtl">
                    {u.officialOrder === 1 ? 'أنا مصري' : u.officialOrder === 2 ? 'أصنع مستقبلي' : 'مواقف إنسانية'}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Selected Unit Lesson List */}
        <div className="surface-card p-2.5 sm:p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-1.5">
            <div className="min-w-0">
              <div className="text-[10.5px] text-[var(--ink-secondary)] leading-tight" dir="ltr">
                Unit {currentUnitMeta.officialOrder} · Official MOE 2026–2027
              </div>
              <h3 className="text-sm sm:text-base font-extrabold text-[var(--ink-primary)] leading-snug mt-0.5">
                {currentUnitMeta.officialTitleVerbatim}
              </h3>
            </div>
            <span
              dir="ltr"
              className={`text-[11px] font-bold shrink-0 tabular-nums px-2 py-0.5 rounded-lg ${
                isUnitReady
                  ? 'bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]'
                  : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
              }`}
            >
              {isUnitReady
                ? `${readyLessonsCount}/${currentUnitMeta.lessons.length} Ready`
                : 'Batch 2 Soon'}
            </span>
          </div>

          {isUnitReady ? (
            <div className="space-y-1.5">
              {currentUnitMeta.lessons.map((les) => {
                const isComingBatch2 = les.status === 'coming_batch_2';
                const done = snapshot.completedLessonIds.includes(les.lessonId);

                if (isComingBatch2) {
                  return (
                    <div
                      key={les.lessonId}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--bg-subtle)]/45 border border-dashed border-[var(--border-hairline)] px-2.5 py-2 opacity-80"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-7 h-7 rounded-xl shrink-0 flex items-center justify-center bg-[var(--bg-surface)] text-[var(--ink-secondary)] border border-[var(--border-hairline)]">
                          <Lock className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold text-[var(--ink-primary)] leading-snug">
                            {les.officialTitleVerbatim}
                          </div>
                          <div className="text-[10.5px] text-[var(--ink-secondary)] tabular-nums">
                            ص {les.textbookPages[0]}–{les.textbookPages[1]}
                          </div>
                        </div>
                      </div>
                      <span className="px-2 py-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[10.5px] font-bold text-[var(--ink-secondary)] shrink-0">
                        الجزء الثاني قريباً
                      </span>
                    </div>
                  );
                }

                return (
                  <div
                    key={les.lessonId}
                    className="flex items-center justify-between gap-1.5 rounded-2xl bg-[var(--bg-subtle)]/75 px-2.5 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        sfxEngine.unlock();
                        playTapSfx();
                        navigate(`#/lesson/${currentUnitMeta.unitId}/${les.lessonId}`);
                      }}
                      className="flex-1 min-w-0 flex items-center gap-2 text-start min-h-[42px]"
                    >
                      <span
                        className={`w-7 h-7 sm:w-8 sm:h-8 rounded-xl shrink-0 flex items-center justify-center text-xs font-extrabold tabular-nums ${
                          done
                            ? 'bg-[var(--state-mastery)] text-white'
                            : 'bg-[var(--bg-surface)] text-[var(--brand-primary)] border border-[var(--border-hairline)]'
                        }`}
                      >
                        {done ? <CheckCircle2 className="w-4 h-4" /> : les.officialOrder}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-[var(--ink-primary)] leading-snug line-clamp-2">
                          {les.officialTitleVerbatim}
                        </div>
                        <div className="text-[10.5px] text-[var(--ink-secondary)] tabular-nums leading-tight mt-0.5">
                          ص {les.textbookPages[0]}–{les.textbookPages[1]}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0" dir="ltr">
                      <button
                        type="button"
                        onClick={() => {
                          sfxEngine.unlock();
                          playTapSfx();
                          navigate(`#/lesson/${currentUnitMeta.unitId}/${les.lessonId}`);
                        }}
                        aria-label={`Explain ${les.officialTitleVerbatim}`}
                        className="min-h-[38px] px-2.5 rounded-xl bg-[var(--bg-surface)] text-[var(--brand-primary)] text-xs font-bold border border-[var(--border-hairline)] flex items-center gap-1 tap-tactile"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        Explain
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sfxEngine.unlock();
                          playTapSfx();
                          navigate(`#/practice/${les.lessonId}`);
                        }}
                        aria-label={`Practice ${les.officialTitleVerbatim}`}
                        className="min-h-[38px] px-2.5 rounded-xl bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] text-xs font-bold flex items-center gap-1 tap-tactile"
                      >
                        <Flame className="w-3.5 h-3.5" />
                        Practice
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-2 space-y-2.5">
              <div className="rounded-2xl bg-[var(--brand-primary-soft)]/55 border border-[var(--brand-primary)]/20 p-3 text-center space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--brand-primary)]">
                  <Lock className="w-4 h-4" />
                  <span>الجزء الثاني قريباً — فهرس الوحدة الثالثة موثّق</span>
                </div>
                <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                  الوحدة الثالثة «مواقف إنسانية» هتتفتحلك كاملة في الجزء الثاني فور ما نرفع ملفات الصفحات من ص ٩٣ لحد ص ١٢٩.
                </p>
              </div>
              <div className="space-y-1.5">
                {currentUnitMeta.lessons.map((les) => (
                  <div
                    key={les.lessonId}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--bg-subtle)]/45 border border-dashed border-[var(--border-hairline)] px-2.5 py-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[var(--ink-primary)] leading-snug">
                        {les.officialTitleVerbatim}
                      </div>
                      <div className="text-[10.5px] text-[var(--ink-secondary)] tabular-nums">
                        ص {les.textbookPages[0]}–{les.textbookPages[1]}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-lg bg-[var(--bg-surface)] text-[10px] font-bold text-[var(--ink-secondary)] shrink-0">
                      الجزء الثاني قريباً
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Official Comprehensive Term 1 Final Exams Strip */}
        {comprehensiveExams.length > 0 && (
          <div className="surface-card p-2.5 space-y-1.5" dir="ltr">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-extrabold text-[var(--ink-primary)] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[var(--brand-rose)] shrink-0" />
                Official Term 1 Exams
              </div>
              <span className="text-[10px] font-bold text-[var(--ink-secondary)]">MOE Models</span>
            </div>
            <div className={`grid ${comprehensiveExams.length === 3 ? 'grid-cols-3' : 'grid-cols-2'} gap-1.5`}>
              {comprehensiveExams.map((ex, idx) => (
                <button
                  key={ex.examId}
                  type="button"
                  onClick={() => {
                    sfxEngine.unlock();
                    playTapSfx();
                    navigate(`#/exam/${manifest.subjectId}/${ex.examId}`);
                  }}
                  className="min-h-[38px] px-2 rounded-xl bg-[var(--brand-rose)]/10 text-[var(--brand-rose)] border border-[var(--brand-rose)]/25 text-xs font-bold flex items-center justify-center gap-1 tap-tactile"
                >
                  <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                  {ex.titleEn || `Model ${idx + 1}`}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Permanent iOS/PWA Offline Audio Pack */}
        <OfflineAudioCard />
      </div>

      {/* Final Exam Model Picker Modal */}
      {showFinalPicker && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
          onClick={() => setShowFinalPicker(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-[var(--ink-primary)]">
                  التقييمات الرسمية الشاملة
                </h3>
                <p className="text-[11px] text-[var(--ink-secondary)]">
                  نماذج كتاب الوزارة · ١٠٠٪ باللغة العربية
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowFinalPicker(false)}
                className="w-8 h-8 rounded-full bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--ink-secondary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {comprehensiveExams.map((ex) => (
                <button
                  key={ex.examId}
                  type="button"
                  onClick={() => {
                    sfxEngine.unlock();
                    playTapSfx();
                    setShowFinalPicker(false);
                    navigate(`#/exam/${manifest.subjectId}/${ex.examId}`);
                  }}
                  className="w-full min-h-[48px] px-3 py-2.5 rounded-2xl bg-[var(--bg-subtle)] hover:bg-[var(--brand-rose)]/10 border border-[var(--border-hairline)] text-start flex items-center justify-between gap-2 tap-tactile"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[var(--ink-primary)] truncate">
                      {ex.titleAr}
                    </div>
                    <div className="text-[10.5px] text-[var(--ink-secondary)]">
                      محاكاة كاملة لامتحان الوزارة
                    </div>
                  </div>
                  <ClipboardCheck className="w-4 h-4 text-[var(--brand-rose)] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </Shell>
  );
};

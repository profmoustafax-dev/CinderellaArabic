import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarCheck2,
  Loader2,
  RefreshCw,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { useEngineStore } from '../store/useEngineStore';
import { audioArbitrator, type ActiveAudioState } from '../audio/AudioArbitrator';
import { playTapSfx } from '../audio/sfx';

export const MyPlanSheet: React.FC = () => {
  const {
    myPlanOpen,
    setMyPlanOpen,
    dailyPlan,
    dailyPlanLoading,
    refreshDailyPlan,
    navigate,
  } = useEngineStore();

  const [audioState, setAudioState] = useState<ActiveAudioState>(() => ({
    channel: null,
    captionAr: null,
    isLoading: false,
    isPlaying: false,
    readyToTapPlay: false,
    isTranscriptFallback: false,
    playbackMode: null,
    progress: 0,
    playbackRate: audioArbitrator.getPlaybackRate(),
  }));

  useEffect(() => audioArbitrator.subscribe(setAudioState), []);

  if (!myPlanOpen || !dailyPlan) return null;

  const isSpeaking = audioState.channel === 'coach' && (audioState.isPlaying || audioState.isLoading);

  const handleListenPlan = () => {
    audioArbitrator.unlock();
    playTapSfx();
    if (isSpeaking) {
      audioArbitrator.stopAll();
      return;
    }
    void audioArbitrator.speakTextAr(dailyPlan.speakableScriptAr || dailyPlan.diagnosisAr, {
      captionAr: 'خطة نورا للمذاكرة النهارده',
    });
  };

  return (
    <div
      className="fixed inset-0 z-[65] bg-black/50 backdrop-blur-xs flex items-end justify-center p-2.5 sm:p-4"
      onClick={() => {
        audioArbitrator.stopAll();
        setMyPlanOpen(false);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="My Plan"
        className="surface-card w-full max-w-lg max-h-[88dvh] overflow-y-auto p-4 space-y-3 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] flex items-center justify-center shrink-0">
              <CalendarCheck2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap" dir="ltr">
                <span className="text-sm font-extrabold text-[var(--ink-primary)] whitespace-nowrap">My Plan</span>
                <span className="px-2 py-0.5 rounded-lg bg-[var(--state-mastery-soft)] text-[var(--state-mastery)] text-[10px] font-bold whitespace-nowrap">
                  {dailyPlan.source === 'gemini-live' ? 'Live AI' : 'Smart Plan'}
                </span>
              </div>
              <p className="text-[11px] text-[var(--ink-secondary)] truncate">
                خطتك اليومية بتتحدّث تلقائي حسب تقدمك
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0" dir="ltr">
            <button
              type="button"
              disabled={dailyPlanLoading}
              onClick={() => {
                playTapSfx();
                void refreshDailyPlan({ force: true });
              }}
              aria-label="Refresh Plan"
              className="min-h-[36px] px-2.5 rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-primary)] border border-[var(--border-hairline)] text-xs font-bold flex items-center gap-1 tap-tactile disabled:opacity-50 whitespace-nowrap"
            >
              {dailyPlanLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--brand-primary)]" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
              )}
              <span>Refresh</span>
              <span className="hidden sm:inline">Plan</span>
            </button>
            <button
              type="button"
              onClick={() => {
                audioArbitrator.stopAll();
                setMyPlanOpen(false);
              }}
              aria-label="Close My Plan"
              className="min-w-[36px] min-h-[36px] rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-secondary)] flex items-center justify-center tap-tactile"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Compact Telemetry Strip */}
        <div className="grid grid-cols-3 gap-1.5 text-center" dir="ltr">
          <div className="rounded-xl bg-[var(--bg-subtle)] py-2 px-1.5">
            <div className="text-base font-extrabold text-[var(--brand-primary)] tabular-nums">
              {dailyPlan.telemetry.masteryPct}%
            </div>
            <div className="text-[10px] font-semibold text-[var(--ink-secondary)]">Mastery</div>
          </div>
          <div className="rounded-xl bg-[var(--bg-subtle)] py-2 px-1.5">
            <div className="text-base font-extrabold text-[var(--ink-primary)] tabular-nums">
              {dailyPlan.telemetry.completedLessons}/{dailyPlan.telemetry.totalLessons}
            </div>
            <div className="text-[10px] font-semibold text-[var(--ink-secondary)]">Lessons</div>
          </div>
          <div className="rounded-xl bg-[var(--bg-subtle)] py-2 px-1.5">
            <div className="text-base font-extrabold text-[var(--state-mastery)] tabular-nums">
              {dailyPlan.telemetry.lastExamPct !== null ? `${dailyPlan.telemetry.lastExamPct}%` : '—'}
            </div>
            <div className="text-[10px] font-semibold text-[var(--ink-secondary)]">Last Exam</div>
          </div>
        </div>

        {/* Nora's Diagnosis & Listen Button */}
        <div className="rounded-2xl bg-[var(--brand-primary-soft)]/70 border border-[var(--brand-primary)]/20 p-3.5 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[var(--ink-primary)] leading-snug">
              {dailyPlan.headlineAr}
            </h3>
            <button
              type="button"
              dir="ltr"
              onClick={handleListenPlan}
              className="min-h-[34px] px-2.5 rounded-xl bg-[var(--brand-primary)] text-white text-xs font-bold flex items-center gap-1 shrink-0 tap-tactile"
            >
              {audioState.isLoading && audioState.channel === 'coach' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
              {isSpeaking ? 'Stop' : 'Listen'}
            </button>
          </div>
          <p className="text-xs sm:text-sm text-[var(--ink-primary)] leading-relaxed">
            {dailyPlan.diagnosisAr}
          </p>
        </div>

        {/* 3 Prioritized 1-Tap Start Missions */}
        <div className="space-y-2">
          <div className="text-xs font-extrabold text-[var(--ink-secondary)] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
            <span>أهم ٣ خطوات ليكي دلوقتي بالترتيب:</span>
          </div>

          {dailyPlan.missions.map((mission, idx) => (
            <div
              key={`${mission.route}-${idx}`}
              className="rounded-2xl bg-[var(--bg-subtle)]/80 border border-[var(--border-hairline)] p-3 flex items-center justify-between gap-2.5"
            >
              <div className="min-w-0 space-y-0.5 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="w-5 h-5 rounded-lg bg-[var(--brand-primary)] text-white text-[11px] font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <span
                    dir="ltr"
                    className="px-2 py-0.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[10px] font-extrabold text-[var(--brand-primary)]"
                  >
                    {mission.badgeEn}
                  </span>
                </div>
                <div className="text-xs sm:text-sm font-extrabold text-[var(--ink-primary)] leading-snug">
                  {mission.titleAr}
                </div>
                <p className="text-[11px] text-[var(--ink-secondary)] leading-snug">
                  {mission.reasonAr}
                </p>
              </div>

              <button
                type="button"
                dir="ltr"
                onClick={() => {
                  playTapSfx();
                  audioArbitrator.stopAll();
                  setMyPlanOpen(false);
                  navigate(mission.route);
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-[var(--brand-primary)] text-white text-xs font-extrabold flex items-center gap-1 shrink-0 tap-tactile"
              >
                <span>Start</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

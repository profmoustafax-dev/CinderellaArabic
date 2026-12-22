import React, { useEffect, useState } from 'react';
import {
  HelpCircle,
  Loader2,
  MessageCircleHeart,
  Send,
  ShieldCheck,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { useEngineStore } from '../store/useEngineStore';
import { requestAskNora, type AskTutorResponse } from '../adaptive/aiCoach';
import { audioArbitrator, type ActiveAudioState } from '../audio/AudioArbitrator';
import { playTapSfx } from '../audio/sfx';
import { VoiceInputButton } from './VoiceInputButton';

interface AskNoraSheetProps {
  isExamMode?: boolean;
}

function collectVisibleGuideControls(): Array<{ label: string; guide: string }> {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-guide]'));
  const seen = new Set<string>();
  const out: Array<{ label: string; guide: string }> = [];
  for (const el of nodes) {
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    const label = (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 48);
    const guide = (el.getAttribute('data-guide') || '').trim();
    if (!label || !guide || seen.has(label)) continue;
    seen.add(label);
    out.push({ label, guide });
    if (out.length >= 8) break;
  }
  return out;
}

export const AskNoraSheet: React.FC<AskNoraSheetProps> = ({ isExamMode = false }) => {
  const {
    askNoraOpen,
    setAskNoraOpen,
    manifest,
    activeScreenContext,
  } = useEngineStore();

  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [reply, setReply] = useState<AskTutorResponse | null>(null);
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

  useEffect(() => {
    if (!askNoraOpen) {
      setQuestion('');
    }
  }, [askNoraOpen]);

  if (!askNoraOpen) return null;

  const quickChips = isExamMode
    ? [
        'الزراير اللي قدامي بتعمل إيه؟',
        'إزاي أرجع للسؤال اللي قبله؟',
        'إزاي أسلّم ورقة الامتحان؟',
      ]
    : [
        'اشرحيلي النقطة دي تاني بطريقة أبسط',
        'الزراير اللي قدامي بتعمل إيه؟',
        'اديني مثال امتحان تاني على القاعدة دي',
      ];

  const handleAsk = async (rawQ: string) => {
    const cleanQ = rawQ.trim();
    if (!cleanQ || loading) return;
    playTapSfx();
    audioArbitrator.unlock();
    setLoading(true);
    setQuestion(cleanQ);

    const visibleControls =
      activeScreenContext.visibleControls && activeScreenContext.visibleControls.length > 0
        ? activeScreenContext.visibleControls
        : collectVisibleGuideControls();

    try {
      const res = await requestAskNora({
        subjectId: manifest?.subjectId ?? 'arabic-prep1',
        question: cleanQ,
        isOfficialExam: isExamMode || Boolean(activeScreenContext.isOfficialExam),
        currentScreen: activeScreenContext.screen || 'home',
        currentLessonId: activeScreenContext.lessonId,
        currentLessonTitle: activeScreenContext.lessonTitle,
        currentAudioScript: activeScreenContext.audioScript,
        visibleControls,
      });
      setReply(res);
    } finally {
      setLoading(false);
    }
  };

  const isSpeaking = audioState.channel === 'coach' && (audioState.isPlaying || audioState.isLoading);

  const handleListenReply = () => {
    if (!reply || isExamMode) return;
    audioArbitrator.unlock();
    playTapSfx();
    if (isSpeaking) {
      audioArbitrator.stopAll();
      return;
    }
    void audioArbitrator.speakTextAr(reply.speakableScriptAr || reply.replyAr, {
      captionAr: 'رد نورا بالعامية المصرية',
    });
  };

  return (
    <div
      className="fixed inset-0 z-[65] bg-black/50 backdrop-blur-xs flex items-end justify-center p-2.5 sm:p-4"
      onClick={() => {
        audioArbitrator.stopAll();
        setAskNoraOpen(false);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Ask Nora"
        className="surface-card w-full max-w-lg max-h-[88dvh] overflow-y-auto p-4 space-y-3 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isExamMode
                  ? 'bg-[var(--state-mastery-soft)] text-[var(--state-mastery)]'
                  : 'bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]'
              }`}
            >
              {isExamMode ? (
                <ShieldCheck className="w-5 h-5" />
              ) : (
                <MessageCircleHeart className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5" dir="ltr">
                <span className="text-sm font-extrabold text-[var(--ink-primary)]">Ask Nora</span>
                <span
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                    isExamMode
                      ? 'bg-[var(--state-mastery-soft)] text-[var(--state-mastery)]'
                      : 'bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]'
                  }`}
                >
                  {isExamMode ? 'Exam Guard' : 'Live Tutor'}
                </span>
              </div>
              <p className="text-[11px] text-[var(--ink-secondary)] truncate">
                {isExamMode
                  ? 'وضع الامتحان الرسمي — شرح الزراير فقط بدون تلميحات'
                  : activeScreenContext.lessonTitle
                    ? `نورا معاكي في: ${activeScreenContext.lessonTitle}`
                    : 'اسألي نورا على أي قاعدة أو أي زرار قدامك'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              audioArbitrator.stopAll();
              setAskNoraOpen(false);
            }}
            aria-label="Close Ask Nora"
            className="min-w-[38px] min-h-[38px] rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-secondary)] flex items-center justify-center shrink-0 tap-tactile"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Exam Guard Banner */}
        {isExamMode && (
          <div className="rounded-2xl bg-[var(--state-mastery-soft)] border border-[var(--state-mastery)]/30 px-3 py-2 text-xs font-bold text-[var(--ink-primary)] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--state-mastery)] shrink-0" />
            <span>
              وضع الامتحان الرسمي مفعّل: نورا هتشرحلك أزرار الشاشة فقط من غير أي مساعدة في حل الأسئلة.
            </span>
          </div>
        )}

        {/* Quick-Tap Cairo Chips */}
        <div className="flex flex-wrap gap-1.5">
          {quickChips.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={loading}
              onClick={() => void handleAsk(chip)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--brand-primary-soft)] border border-[var(--border-hairline)] text-xs font-bold text-[var(--ink-primary)] text-start tap-tactile"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Free-Text Input + Voice Dictation + Send */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleAsk(question);
          }}
          className="flex items-center gap-1.5"
        >
          <input
            type="text"
            dir="rtl"
            lang="ar"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={
              isExamMode
                ? 'اسألي عن أي زرار في شاشة الامتحان...'
                : 'اكتبي سؤالك لنورا أو دوسي Speak...'
            }
            className="flex-1 min-w-0 w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] focus:border-[var(--brand-primary)] text-sm font-medium text-[var(--ink-primary)] outline-none"
          />
          {!isExamMode && (
            <VoiceInputButton
              language="ar"
              compact
              promptHint={activeScreenContext.lessonTitle || 'اللغة العربية الصف الأول الإعدادي'}
              onTranscript={(text) => setQuestion((prev) => (prev ? `${prev} ${text}` : text))}
            />
          )}
          <button
            type="submit"
            disabled={loading || !question.trim()}
            aria-label="Send question"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[var(--brand-primary)] text-white flex items-center justify-center disabled:opacity-45 tap-tactile shrink-0"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </form>

        {/* Nora's Response Card */}
        {loading && !reply && (
          <div className="rounded-2xl bg-[var(--bg-subtle)] p-4 flex items-center justify-center gap-2 text-xs font-bold text-[var(--ink-secondary)]">
            <Loader2 className="w-4 h-4 animate-spin text-[var(--brand-primary)]" />
            <span>نورا بتجهّزلك أبسط إجابة دلوقتي...</span>
          </div>
        )}

        {reply && (
          <div className="rounded-2xl bg-[var(--bg-subtle)]/80 border border-[var(--border-hairline)] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--brand-primary)]">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>{reply.examGuarded ? 'إرشاد أزرار الامتحان' : 'رد نورا'}</span>
              </div>
              {!isExamMode && (
                <button
                  type="button"
                  dir="ltr"
                  onClick={handleListenReply}
                  className="min-h-[34px] px-2.5 rounded-xl bg-[var(--brand-primary)] text-white text-xs font-bold flex items-center gap-1 tap-tactile"
                >
                  {audioState.isLoading && audioState.channel === 'coach' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                  {isSpeaking ? 'Stop' : 'Listen'}
                </button>
              )}
            </div>

            <p className="text-sm text-[var(--ink-primary)] leading-relaxed font-medium">
              {reply.replyAr}
            </p>

            {reply.quickTipAr && (
              <div className="rounded-xl bg-[var(--brand-primary-soft)] px-3 py-2 text-xs font-bold text-[var(--brand-primary)]">
                💡 {reply.quickTipAr}
              </div>
            )}

            {reply.uiControlsExplained && reply.uiControlsExplained.length > 0 && (
              <div className="space-y-1.5 pt-1 border-t border-[var(--border-hairline)]">
                <div className="text-[11px] font-extrabold text-[var(--ink-secondary)] flex items-center gap-1">
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>شرح الزراير اللي قدامك:</span>
                </div>
                <div className="space-y-1">
                  {reply.uiControlsExplained.map((ctrl, idx) => (
                    <div
                      key={`${ctrl.controlLabel}-${idx}`}
                      className="rounded-xl bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs flex items-start justify-between gap-2"
                    >
                      <span className="text-[var(--ink-primary)] leading-snug">{ctrl.meaningAr}</span>
                      <bdi
                        dir="ltr"
                        className="px-2 py-0.5 rounded-lg bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] font-extrabold text-[11px] shrink-0"
                      >
                        {ctrl.controlLabel}
                      </bdi>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

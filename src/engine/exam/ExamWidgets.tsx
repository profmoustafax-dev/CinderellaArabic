import React, { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Slash, Undo2, Volume2 } from 'lucide-react';
import type { PracticeItem, RigorLevel } from '../types';
import { RichText } from '../bidi/RichText';
import { VisualAnchor } from '../visuals/VisualAnchor';
import { MathUnitKeypad, TermKeyboard } from './CustomKeypads';
import { VoiceInputButton } from '../ui/VoiceInputButton';
import {
  gradeDictation,
  gradeIrabStepper,
  gradeProblemSteps,
  gradeRubric,
  gradeTapCorrect,
  gradeTapExtract,
  gradeTextMatch,
  gradeTrueFalseCorrection,
  gradeWrittenExpression,
  type GradeResult,
} from '../grading/normalizer';
import { playTapSfx } from '../audio/sfx';
import { audioArbitrator } from '../audio/AudioArbitrator';
import { safeCommitGate } from '../adaptive/SafeCommitGate';

/**
 * All 15 Mobile-Native Question Widgets (Prep 1 Arabic + Core Formats)
 * - Arabic-native RTL inputs + 🎤 Speak (`VoiceInputButton`, language="ar") for Arabic items
 * - NEVER forces English-only keypads on Arabic-taught items
 * - Blank submissions strictly evaluate to isReady=false & partialCredit=0
 */

export interface WidgetSubmission {
  grade: GradeResult;
  rawSummary: string;
}

interface ExamWidgetProps {
  item: PracticeItem;
  rigor: RigorLevel;
  packBasePath?: string;
  disabled?: boolean;
  onTermTap?: (term: { v: string; arGloss: string; termKcId: string }) => void;
  onReadyChange?: (ready: boolean, getSubmission: () => WidgetSubmission) => void;
}

const ARABIC_CHAR_RE = /[\u0600-\u06FF]/;

function detectArabicItem(item: PracticeItem): boolean {
  if (
    item.format === 'irab_stepper' ||
    item.format === 'tap_extract' ||
    item.format === 'tap_correct' ||
    item.format === 'dictation' ||
    item.format === 'written_expression'
  ) {
    return true;
  }
  if (item.prompt?.some((sp) => sp.t === 'ar' && ARABIC_CHAR_RE.test(sp.v))) return true;
  if (item.acceptedAnswers?.some((a) => ARABIC_CHAR_RE.test(a))) return true;
  if (item.tfStatementTokens?.some((t) => ARABIC_CHAR_RE.test(t))) return true;
  if (item.compareLeftTitle && ARABIC_CHAR_RE.test(item.compareLeftTitle)) return true;
  if (item.choices?.some((c) => c.label.some((sp) => sp.t === 'ar' && ARABIC_CHAR_RE.test(sp.v)))) return true;
  return false;
}

function renderHighlightedSentence(sentence: string, targetWord?: string): React.ReactNode {
  if (!targetWord || !sentence.includes(targetWord)) {
    return <span>{sentence}</span>;
  }
  const idx = sentence.indexOf(targetWord);
  const before = sentence.slice(0, idx);
  const after = sentence.slice(idx + targetWord.length);
  return (
    <>
      <span>{before}</span>
      <span className="inline-block px-1.5 py-0.5 mx-0.5 rounded-lg bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] font-extrabold underline decoration-2 underline-offset-4">
        {targetWord}
      </span>
      <span>{after}</span>
    </>
  );
}

export const ExamWidget: React.FC<ExamWidgetProps> = ({
  item,
  rigor,
  packBasePath,
  disabled = false,
  onTermTap,
  onReadyChange,
}) => {
  const isExam = rigor === 'EXAM_LEVEL';
  const isArabic = useMemo(() => detectArabicItem(item), [item]);
  const dirAttr: 'rtl' | 'ltr' = isArabic ? 'rtl' : 'ltr';

  // 1. MCQ state
  const [mcqSelected, setMcqSelected] = useState<string | null>(null);
  const [crossedOut, setCrossedOut] = useState<string[]>([]);

  // 2 & 3. Complete / Scientific Term / Dictation state
  const [textVal, setTextVal] = useState('');
  const [showKeypad, setShowKeypad] = useState(false);

  // 4. True / False + Correction state
  const [tfTruth, setTfTruth] = useState<boolean | null>(null);
  const [tfWrongIdx, setTfWrongIdx] = useState<number | undefined>(undefined);
  const [tfCorrection, setTfCorrection] = useState('');

  // 5. Give Reason state
  const [reasonText, setReasonText] = useState('');
  const [selectedClauses, setSelectedClauses] = useState<string[]>([]);

  // 6. What Happens If state
  const [chosenDir, setChosenDir] = useState<string | null>(null);
  const [consequenceText, setConsequenceText] = useState('');

  // 7. Compare Between state
  const [compareAspectIdx, setCompareAspectIdx] = useState(0);
  const [compareAnswers, setCompareAnswers] = useState<Record<string, { left: string; right: string }>>({});

  // 8. Match state
  const [activeLeftId, setActiveLeftId] = useState<string | null>(null);
  const [matchMap, setMatchMap] = useState<Record<string, string>>({});

  // 9. Diagram Labeling state
  const [selectedHotspot, setSelectedHotspot] = useState<string | null>(null);
  const [diagramLabels, setDiagramLabels] = useState<Record<string, string>>({});

  // 10. Multi-step Problem state
  const [activeStepId, setActiveStepId] = useState<string>(item.problemSteps?.[0]?.stepId ?? '');
  const [stepAnswers, setStepAnswers] = useState<Record<string, { value: string; unit?: string }>>({});

  // 11. Arabic I'rab Stepper state
  const [irabRole, setIrabRole] = useState('');
  const [irabSign, setIrabSign] = useState('');
  const [irabFullText, setIrabFullText] = useState('');

  // 12. Arabic Tap-to-Extract state
  const [extractIdx, setExtractIdx] = useState<number | undefined>(undefined);

  // 13. Arabic Tap-Wrong-Word Correction state
  const [tapWrongIdx, setTapWrongIdx] = useState<number | undefined>(undefined);
  const [tapCorrection, setTapCorrection] = useState('');

  // 15. Written Expression state
  const [writtenText, setWrittenText] = useState('');
  const [checkedChecklist, setCheckedChecklist] = useState<number[]>([]);

  useEffect(() => {
    setMcqSelected(null);
    setCrossedOut([]);
    setTextVal('');
    setShowKeypad(false);
    setTfTruth(null);
    setTfWrongIdx(undefined);
    setTfCorrection('');
    setReasonText('');
    setSelectedClauses([]);
    setChosenDir(null);
    setConsequenceText('');
    setCompareAspectIdx(0);
    setCompareAnswers({});
    setActiveLeftId(null);
    setMatchMap({});
    setSelectedHotspot(item.diagramHotspots?.[0]?.id ?? null);
    setDiagramLabels({});
    setActiveStepId(item.problemSteps?.[0]?.stepId ?? '');
    setStepAnswers({});
    setIrabRole('');
    setIrabSign('');
    setIrabFullText('');
    setExtractIdx(undefined);
    setTapWrongIdx(undefined);
    setTapCorrection('');
    setWrittenText('');
    setCheckedChecklist([]);
  }, [item.itemId]);

  useEffect(() => {
    const evaluateNow = (): WidgetSubmission => {
      if (item.format === 'mcq') {
        const ch = item.choices?.find((c) => c.id === mcqSelected);
        if (!ch) {
          return {
            grade: { correct: false, partialCredit: 0, errorCode: 'INCOMPLETE', feedbackAr: 'اختاري إجابة الأول يا سندريلا.' },
            rawSummary: '',
          };
        }
        return {
          grade: {
            correct: ch.isCorrect,
            partialCredit: ch.isCorrect ? 1 : 0,
            errorCode: ch.isCorrect ? undefined : ch.errorCode ?? 'CONCEPT',
            feedbackAr: ch.isCorrect
              ? 'برافو عليكِ يا سندريلا! اختيار دقيق ومظبوط.'
              : ch.misconceptionAr ?? 'قربتي جداً! راجعي القاعدة تاني بهدوء.',
          },
          rawSummary: ch.id,
        };
      }

      if (item.format === 'complete' || item.format === 'scientific_term') {
        const g = gradeTextMatch(
          textVal,
          item.acceptedAnswers ?? [],
          !isArabic && item.keypadMode === 'math',
          Boolean(item.strictSpelling)
        );
        return { grade: g, rawSummary: textVal };
      }

      if (item.format === 'tf_correct') {
        if (tfTruth === null) {
          return {
            grade: {
              correct: false,
              partialCredit: 0,
              errorCode: 'INCOMPLETE',
              feedbackAr: 'اختاري صح أو خطأ الأول يا سندريلا.',
            },
            rawSummary: '',
          };
        }
        const g = gradeTrueFalseCorrection(item, {
          chosenTruth: tfTruth,
          wrongTokenIdx: tfWrongIdx,
          correctionText: tfCorrection,
        });
        return { grade: g, rawSummary: `${tfTruth}:${tfWrongIdx ?? ''}:${tfCorrection}` };
      }

      if (item.format === 'give_reason') {
        const composed =
          rigor === 'SUPPORT_LEVEL' && selectedClauses.length > 0
            ? selectedClauses
                .map((id) => item.supportClauseChips?.find((c) => c.id === id)?.text ?? '')
                .join(' ')
            : reasonText;
        const g = item.rubric
          ? gradeRubric(composed, item.rubric)
          : gradeTextMatch(composed, item.acceptedAnswers ?? []);
        return { grade: g, rawSummary: composed };
      }

      if (item.format === 'what_happens') {
        if (chosenDir === null && !consequenceText.trim()) {
          return {
            grade: {
              correct: false,
              partialCredit: 0,
              errorCode: 'INCOMPLETE',
              feedbackAr: 'اختاري النتيجة الأول يا سندريلا.',
            },
            rawSummary: '',
          };
        }
        const dirOk = chosenDir !== null && chosenDir === item.correctDirection;
        const rubricRes = item.rubric ? gradeRubric(consequenceText || chosenDir || '', item.rubric) : null;
        if (dirOk && (!rubricRes || rubricRes.partialCredit >= 0.5)) {
          return {
            grade: { correct: true, partialCredit: 1, feedbackAr: 'ممتازة! توقعتِ النتيجة والسبب صح.' },
            rawSummary: `${chosenDir} ${consequenceText}`,
          };
        }
        return {
          grade: {
            correct: false,
            partialCredit: dirOk ? 0.5 : 0,
            errorCode: dirOk ? 'INCOMPLETE' : 'CONCEPT',
            feedbackAr: dirOk
              ? 'النتيجة صح، بس وضحي السبب كمان.'
              : 'ركّزي في الفكرة قبل ما تختاري النتيجة.',
          },
          rawSummary: `${chosenDir ?? ''} ${consequenceText}`,
        };
      }

      if (item.format === 'compare') {
        const aspects = item.compareAspects ?? [];
        let earned = 0;
        const total = aspects.length * 2;
        for (const asp of aspects) {
          const ans = compareAnswers[asp.aspectId] ?? { left: '', right: '' };
          if (gradeTextMatch(ans.left, asp.leftAccepted).correct) earned += 1;
          if (gradeTextMatch(ans.right, asp.rightAccepted).correct) earned += 1;
        }
        const ratio = total > 0 ? earned / total : 0;
        return {
          grade: {
            correct: ratio >= 0.85,
            partialCredit: ratio,
            errorCode: ratio >= 0.85 ? undefined : ratio > 0 ? 'INCOMPLETE' : 'CONCEPT',
            feedbackAr:
              ratio >= 0.85
                ? 'مقارنة منظمة ودقيقة ١٠٠٪!'
                : `جاوبتي ${earned} من ${total} خانات صح — راجعي باقي المقارنة.`,
          },
          rawSummary: JSON.stringify(compareAnswers),
        };
      }

      if (item.format === 'match') {
        const expected = item.matchPairs ?? {};
        const keys = Object.keys(expected);
        let right = 0;
        for (const k of keys) {
          if (matchMap[k] === expected[k]) right += 1;
        }
        const ratio = keys.length > 0 ? right / keys.length : 0;
        return {
          grade: {
            correct: ratio === 1,
            partialCredit: ratio,
            errorCode: ratio === 1 ? undefined : 'CONCEPT',
            feedbackAr:
              ratio === 1
                ? 'كل التوصيلات مظبوطة تماماً!'
                : `وصّلتي ${right} من ${keys.length} صح — راجعي الباقي.`,
          },
          rawSummary: JSON.stringify(matchMap),
        };
      }

      if (item.format === 'diagram_label') {
        const hs = item.diagramHotspots ?? [];
        let right = 0;
        for (const h of hs) {
          if (gradeTextMatch(diagramLabels[h.id] ?? '', h.accepted).correct) right += 1;
        }
        const ratio = hs.length > 0 ? right / hs.length : 0;
        return {
          grade: {
            correct: ratio === 1,
            partialCredit: ratio,
            errorCode: ratio === 1 ? undefined : 'REPRESENTATION',
            feedbackAr:
              ratio === 1
                ? 'ممتازة! كل بيانات الخريطة مظبوطة.'
                : `عرفتِ ${right} من ${hs.length} خانات على الخريطة — راجعي الباقي.`,
          },
          rawSummary: JSON.stringify(diagramLabels),
        };
      }

      if (item.format === 'problem') {
        return {
          grade: gradeProblemSteps(item, stepAnswers),
          rawSummary: JSON.stringify(stepAnswers),
        };
      }

      if (item.format === 'irab_stepper') {
        const g = gradeIrabStepper(item, {
          role: irabRole,
          sign: irabSign,
          fullText: irabFullText,
        });
        return { grade: g, rawSummary: `${irabRole} | ${irabSign} | ${irabFullText}`.trim() };
      }

      if (item.format === 'tap_extract') {
        const g = gradeTapExtract(item, extractIdx);
        const token = typeof extractIdx === 'number' ? item.passageTokens?.[extractIdx] ?? '' : '';
        return { grade: g, rawSummary: token };
      }

      if (item.format === 'tap_correct') {
        const g = gradeTapCorrect(item, {
          wrongTokenIdx: tapWrongIdx,
          correctionText: tapCorrection,
        });
        return { grade: g, rawSummary: `${tapWrongIdx ?? ''}:${tapCorrection}` };
      }

      if (item.format === 'dictation') {
        const g = gradeDictation(item, textVal);
        return { grade: g, rawSummary: textVal };
      }

      if (item.format === 'written_expression') {
        const g = gradeWrittenExpression(item, writtenText);
        return { grade: g, rawSummary: writtenText };
      }

      return {
        grade: { correct: false, partialCredit: 0, errorCode: 'AMBIGUOUS', feedbackAr: '' },
        rawSummary: '',
      };
    };

    const isReady = (() => {
      if (item.format === 'mcq') return mcqSelected !== null;
      if (item.format === 'complete' || item.format === 'scientific_term' || item.format === 'dictation') {
        return textVal.trim().length > 0;
      }
      if (item.format === 'tf_correct') {
        if (tfTruth === null) return false;
        if (tfTruth === true) return true;
        return tfWrongIdx !== undefined && tfCorrection.trim().length > 0;
      }
      if (item.format === 'give_reason') return reasonText.trim().length > 2 || selectedClauses.length > 0;
      if (item.format === 'what_happens') return chosenDir !== null;
      if (item.format === 'compare') {
        return Object.values(compareAnswers).some((v) => v.left.trim().length > 0 || v.right.trim().length > 0);
      }
      if (item.format === 'match') return Object.keys(matchMap).length >= Object.keys(item.matchPairs ?? {}).length;
      if (item.format === 'diagram_label') return Object.values(diagramLabels).some((v) => v.trim().length > 0);
      if (item.format === 'problem') return Object.values(stepAnswers).some((v) => v.value.trim().length > 0);
      if (item.format === 'irab_stepper') {
        return (irabRole.length > 0 && irabSign.length > 0) || irabFullText.trim().length > 2;
      }
      if (item.format === 'tap_extract') return typeof extractIdx === 'number';
      if (item.format === 'tap_correct') return typeof tapWrongIdx === 'number' && tapCorrection.trim().length > 0;
      if (item.format === 'written_expression') return writtenText.trim().length >= 3;
      return false;
    })();

    onReadyChange?.(isReady, evaluateNow);
  }, [
    item,
    rigor,
    isArabic,
    mcqSelected,
    textVal,
    tfTruth,
    tfWrongIdx,
    tfCorrection,
    reasonText,
    selectedClauses,
    chosenDir,
    consequenceText,
    compareAnswers,
    matchMap,
    diagramLabels,
    stepAnswers,
    irabRole,
    irabSign,
    irabFullText,
    extractIdx,
    tapWrongIdx,
    tapCorrection,
    writtenText,
    onReadyChange,
  ]);

  const figureBanner = item.figureAsset ? (
    <VisualAnchor
      imageAsset={item.figureAsset}
      packBasePath={packBasePath}
      zoomable
      altAr={item.figureAlt || 'الشكل التوضيحي للسؤال'}
    />
  ) : null;

  // 1. MCQ WIDGET
  if (item.format === 'mcq') {
    const arabicLetters = ['أ', 'ب', 'ج', 'د'];
    return (
      <div className="space-y-2 w-full" dir={dirAttr}>
        {figureBanner}
        {(item.choices ?? []).map((c, idx) => {
          const isSelected = mcqSelected === c.id;
          const isCrossed = crossedOut.includes(c.id);
          return (
            <div key={c.id} className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  playTapSfx();
                  setMcqSelected(c.id);
                }}
                data-guide={idx === 0 ? 'اضغطي على الاختيار الصحيح ثم أكّدي من تحت' : undefined}
                className={`flex-1 min-h-[52px] px-3.5 py-2.5 rounded-2xl border text-start flex items-center gap-3 tap-tactile ${
                  isSelected
                    ? 'bg-[var(--brand-primary-soft)] border-[var(--brand-primary)] text-[var(--ink-primary)] font-bold'
                    : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--ink-primary)]'
                } ${isCrossed ? 'opacity-45 line-through' : ''}`}
              >
                <span
                  className={`w-7 h-7 rounded-xl shrink-0 flex items-center justify-center text-xs font-bold tabular-nums ${
                    isSelected
                      ? 'bg-[var(--brand-primary)] text-white'
                      : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {isArabic ? arabicLetters[idx] ?? idx + 1 : String.fromCharCode(65 + idx)}
                </span>
                <span className="text-sm leading-snug">
                  <RichText spans={c.label} onTermTap={onTermTap} />
                </span>
              </button>
              {rigor === 'SUPPORT_LEVEL' && (
                <button
                  type="button"
                  disabled={disabled}
                  aria-label="Eliminate option"
                  onClick={() => {
                    playTapSfx();
                    setCrossedOut((prev) =>
                      prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                    );
                  }}
                  className="min-w-[44px] min-h-[52px] rounded-2xl bg-[var(--bg-subtle)] text-[var(--ink-secondary)] flex items-center justify-center border border-[var(--border-hairline)]"
                >
                  <Slash className="w-4 h-4" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  // 2 & 3. COMPLETE & SCIENTIFIC TERM WIDGETS
  if (item.format === 'complete' || item.format === 'scientific_term') {
    const isMath = !isArabic && item.keypadMode === 'math';
    if (isArabic) {
      return (
        <div className="space-y-2.5 w-full" dir="rtl">
          {figureBanner}
          <div className="w-full min-h-[52px] px-3 py-2 rounded-2xl bg-[var(--bg-surface)] border-2 border-[var(--brand-primary)]/45 flex items-center gap-2">
            <input
              type="text"
              dir="rtl"
              lang="ar"
              inputMode="text"
              autoComplete="off"
              disabled={disabled}
              value={textVal}
              onChange={(e) => setTextVal(e.target.value)}
              onFocus={() => {
                safeCommitGate.acquireLock('INPUT_FOCUSED');
                audioArbitrator.setTypingActive(true);
              }}
              onBlur={() => {
                safeCommitGate.releaseLock('INPUT_FOCUSED');
                audioArbitrator.setTypingActive(false);
              }}
              placeholder={
                item.strictSpelling
                  ? 'اكتبي الكلمة بالهمزة المظبوطة...'
                  : 'اكتبي إجابتك بالعربي هنا أو دوسي Speak...'
              }
              className="flex-1 min-w-0 bg-transparent outline-none text-base font-bold text-[var(--ink-primary)]"
            />
            {!disabled && (
              <VoiceInputButton
                compact
                language="ar"
                promptHint={item.promptHintAr}
                onTranscript={(spoken) => setTextVal(spoken)}
              />
            )}
            {textVal && !disabled && (
              <button
                type="button"
                dir="ltr"
                onClick={() => {
                  playTapSfx();
                  setTextVal('');
                }}
                className="text-xs font-bold text-[var(--ink-secondary)] shrink-0 px-1.5"
              >
                Clear
              </button>
            )}
          </div>

          {rigor === 'SUPPORT_LEVEL' && item.supportBank && item.supportBank.length > 0 && (
            <div dir="rtl" className="flex flex-wrap gap-1.5 justify-start">
              {item.supportBank.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    playTapSfx();
                    setTextVal(chip);
                  }}
                  className={`min-h-[44px] px-3.5 rounded-xl border text-sm font-bold tap-tactile ${
                    textVal === chip
                      ? 'bg-[var(--brand-primary)] text-white border-transparent'
                      : 'bg-[var(--bg-surface)] text-[var(--ink-primary)] border-[var(--border-hairline)]'
                  }`}
                >
                  {chip}
                </button>
              ))}
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="space-y-2.5 w-full">
        {figureBanner}
        <div
          onClick={() => {
            playTapSfx();
            setShowKeypad(true);
          }}
          className="w-full min-h-[52px] px-4 py-2.5 rounded-2xl bg-[var(--bg-surface)] border-2 border-[var(--brand-primary)]/45 flex items-center justify-between gap-2 cursor-text"
        >
          <input
            type="text"
            dir="ltr"
            inputMode="none"
            autoComplete="off"
            spellCheck={false}
            readOnly={showKeypad}
            disabled={disabled}
            value={textVal}
            onChange={(e) => setTextVal(e.target.value)}
            onFocus={() => {
              setShowKeypad(true);
              safeCommitGate.acquireLock('INPUT_FOCUSED');
              audioArbitrator.setTypingActive(true);
            }}
            onBlur={() => {
              safeCommitGate.releaseLock('INPUT_FOCUSED');
              audioArbitrator.setTypingActive(false);
            }}
            placeholder={
              item.format === 'scientific_term'
                ? 'Write the exact term...'
                : 'Type or tap answer...'
            }
            className="w-full bg-transparent outline-none text-base font-bold text-[var(--brand-primary)] tabular-nums"
          />
          {textVal && !disabled && (
            <button
              type="button"
              dir="ltr"
              onClick={(e) => {
                e.stopPropagation();
                playTapSfx();
                setTextVal('');
              }}
              className="text-xs font-bold text-[var(--ink-secondary)] shrink-0 px-2"
            >
              Clear
            </button>
          )}
        </div>

        {rigor === 'SUPPORT_LEVEL' && item.supportBank && item.supportBank.length > 0 && (
          <div dir="ltr" className="flex flex-wrap gap-1.5 justify-center">
            {item.supportBank.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={disabled}
                onClick={() => {
                  playTapSfx();
                  setTextVal(chip);
                }}
                className={`min-h-[44px] px-3.5 rounded-xl border text-sm font-bold tap-tactile ${
                  textVal === chip
                    ? 'bg-[var(--brand-primary)] text-white border-transparent'
                    : 'bg-[var(--bg-surface)] text-[var(--ink-primary)] border-[var(--border-hairline)]'
                }`}
              >
                {chip}
              </button>
            ))}
          </div>
        )}

        {(isExam || showKeypad) && !disabled && (
          isMath ? (
            <MathUnitKeypad
              onInsert={(tok) => setTextVal((v) => v + tok)}
              onBackspace={() => setTextVal((v) => v.slice(0, -1))}
              onClear={() => setTextVal('')}
            />
          ) : (
            <TermKeyboard
              onChar={(ch) => setTextVal((v) => v + ch)}
              onBackspace={() => setTextVal((v) => v.slice(0, -1))}
              onSpace={() => setTextVal((v) => v + ' ')}
            />
          )
        )}
      </div>
    );
  }

  // 4. TRUE / FALSE + CORRECTION WIDGET
  if (item.format === 'tf_correct') {
    const tokens = item.tfStatementTokens ?? [];
    return (
      <div className="space-y-3 w-full" dir={dirAttr}>
        {figureBanner}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              playTapSfx();
              setTfTruth(true);
              setTfWrongIdx(undefined);
              setTfCorrection('');
            }}
            className={`min-h-[52px] rounded-2xl border font-bold text-sm sm:text-base tap-tactile ${
              tfTruth === true
                ? 'bg-[var(--state-mastery)] text-white border-transparent'
                : 'bg-[var(--bg-surface)] text-[var(--ink-primary)] border-[var(--border-hairline)]'
            }`}
          >
            {isArabic ? 'صح ✓' : 'True ✓'}
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              playTapSfx();
              setTfTruth(false);
            }}
            className={`min-h-[52px] rounded-2xl border font-bold text-sm sm:text-base tap-tactile ${
              tfTruth === false
                ? 'bg-[var(--state-retry)] text-white border-transparent'
                : 'bg-[var(--bg-surface)] text-[var(--ink-primary)] border-[var(--border-hairline)]'
            }`}
          >
            {isArabic ? 'خطأ ✗ (صوّبي)' : 'False ✗ (Correct)'}
          </button>
        </div>

        {tfTruth === false && (
          <div className="surface-card p-3 space-y-2.5">
            <p className="text-xs font-bold text-[var(--ink-secondary)]">
              {isArabic ? '١) دوسي على الكلمة اللي محتاجة تصويب في الجملة:' : '1) Tap the wrong word in the statement:'}
            </p>
            <div dir={dirAttr} className="flex flex-wrap gap-1.5">
              {tokens.map((tok, i) => (
                <button
                  key={`${tok}-${i}`}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    playTapSfx();
                    setTfWrongIdx(i);
                  }}
                  className={`min-h-[42px] px-3 rounded-xl text-sm font-semibold border tap-tactile ${
                    tfWrongIdx === i
                      ? 'bg-[var(--state-retry)] text-white border-transparent'
                      : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)] border-[var(--border-hairline)]'
                  }`}
                >
                  {tok}
                </button>
              ))}
            </div>

            {tfWrongIdx !== undefined && (
              <div className="space-y-2 pt-1">
                <p className="text-xs font-bold text-[var(--ink-secondary)]">
                  {isArabic ? '٢) اكتبي أو اختاري التصويب الصحيح:' : '2) Write the correct word:'}
                </p>
                {rigor === 'SUPPORT_LEVEL' && (item.tfSupportCorrections ?? []).length > 0 ? (
                  <div dir={dirAttr} className="flex flex-wrap gap-1.5">
                    {(item.tfSupportCorrections ?? []).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          playTapSfx();
                          setTfCorrection(opt);
                        }}
                        className={`min-h-[44px] px-3.5 rounded-xl border text-sm font-bold tap-tactile ${
                          tfCorrection === opt
                            ? 'bg-[var(--brand-primary)] text-white border-transparent'
                            : 'bg-[var(--bg-surface)] text-[var(--ink-primary)] border-[var(--border-hairline)]'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      dir={dirAttr}
                      lang={isArabic ? 'ar' : 'en'}
                      disabled={disabled}
                      autoComplete="off"
                      value={tfCorrection}
                      onChange={(e) => setTfCorrection(e.target.value)}
                      placeholder={isArabic ? 'اكتبي الكلمة الصحيحة...' : 'Type the correct word...'}
                      className="flex-1 min-w-0 min-h-[46px] px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--brand-primary)]/40 text-sm font-bold text-[var(--ink-primary)]"
                    />
                    {isArabic && !disabled && (
                      <VoiceInputButton
                        compact
                        language="ar"
                        promptHint={item.promptHintAr}
                        onTranscript={(spoken) => setTfCorrection(spoken)}
                      />
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // 5. GIVE REASON / COMPREHENSION EXPLAIN WIDGET
  if (item.format === 'give_reason') {
    return (
      <div className="space-y-2.5 w-full" dir={dirAttr}>
        {figureBanner}
        <div className="surface-card p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-[var(--brand-primary)]">
              {item.reasonFramePrefix ?? (isArabic ? 'لأن ...' : 'Because ...')}
            </div>
            {isArabic && !disabled && (
              <VoiceInputButton
                compact
                language="ar"
                promptHint={item.promptHintAr}
                onTranscript={(spoken) => setReasonText((prev) => (prev ? `${prev} ${spoken}` : spoken))}
              />
            )}
          </div>
          {rigor === 'SUPPORT_LEVEL' && (item.supportClauseChips ?? []).length > 0 ? (
            <div className="space-y-2">
              <div className="min-h-[44px] p-2.5 rounded-xl bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-primary)] leading-relaxed">
                {selectedClauses.length > 0
                  ? selectedClauses
                      .map((id) => item.supportClauseChips?.find((c) => c.id === id)?.text)
                      .join(' ')
                  : isArabic
                    ? 'اختاري الأسباب الصحيحة من الأزرار تحت...'
                    : 'Tap the correct cause chips below...'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(item.supportClauseChips ?? []).map((chip) => {
                  const active = selectedClauses.includes(chip.id);
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        playTapSfx();
                        setSelectedClauses((prev) =>
                          prev.includes(chip.id) ? prev.filter((x) => x !== chip.id) : [...prev, chip.id]
                        );
                      }}
                      className={`min-h-[44px] px-3 py-1.5 rounded-xl border text-xs font-semibold text-start tap-tactile ${
                        active
                          ? 'bg-[var(--brand-primary)] text-white border-transparent'
                          : 'bg-[var(--bg-surface)] text-[var(--ink-primary)] border-[var(--border-hairline)]'
                      }`}
                    >
                      {chip.text}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <textarea
              dir={dirAttr}
              lang={isArabic ? 'ar' : 'en'}
              rows={3}
              disabled={disabled}
              value={reasonText}
              onChange={(e) => setReasonText(e.target.value)}
              onFocus={() => {
                safeCommitGate.acquireLock('INPUT_FOCUSED');
                audioArbitrator.setTypingActive(true);
              }}
              onBlur={() => {
                safeCommitGate.releaseLock('INPUT_FOCUSED');
                audioArbitrator.setTypingActive(false);
              }}
              placeholder={isArabic ? 'اكتبي إجابتك بجملة عربية واضحة أو دوسي Speak...' : 'Write your reason clearly...'}
              className="w-full p-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm font-medium text-[var(--ink-primary)] outline-none focus:border-[var(--brand-primary)]"
            />
          )}
        </div>
      </div>
    );
  }

  // 6. WHAT HAPPENS IF WIDGET
  if (item.format === 'what_happens') {
    const dirs = item.directionOptions ?? (isArabic ? ['تزيد', 'تقل', 'تظل ثابتة'] : ['Increases', 'Decreases', 'Remains constant']);
    return (
      <div className="space-y-2.5 w-full" dir={dirAttr}>
        {figureBanner}
        <p className="text-xs font-bold text-[var(--ink-secondary)]">
          {isArabic ? 'اختاري النتيجة الصحيحة:' : 'Choose the main outcome:'}
        </p>
        <div className="grid grid-cols-2 gap-2">
          {dirs.map((d) => (
            <button
              key={d}
              type="button"
              disabled={disabled}
              onClick={() => {
                playTapSfx();
                setChosenDir(d);
              }}
              className={`min-h-[48px] px-3 rounded-2xl border text-sm font-bold tap-tactile ${
                chosenDir === d
                  ? 'bg-[var(--brand-primary)] text-white border-transparent'
                  : 'bg-[var(--bg-surface)] text-[var(--ink-primary)] border-[var(--border-hairline)]'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            dir={dirAttr}
            lang={isArabic ? 'ar' : 'en'}
            disabled={disabled}
            value={consequenceText}
            onChange={(e) => setConsequenceText(e.target.value)}
            placeholder={isArabic ? 'وضّحي السبب باختصار (اختياري)...' : 'Add brief explanation...'}
            className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-sm text-[var(--ink-primary)]"
          />
          {isArabic && !disabled && (
            <VoiceInputButton
              compact
              language="ar"
              promptHint={item.promptHintAr}
              onTranscript={(spoken) => setConsequenceText(spoken)}
            />
          )}
        </div>
      </div>
    );
  }

  // 7. COMPARE BETWEEN WIDGET
  if (item.format === 'compare') {
    const aspects = item.compareAspects ?? [];
    const current = aspects[compareAspectIdx];
    if (!current) return null;
    const ans = compareAnswers[current.aspectId] ?? { left: '', right: '' };

    const setSide = (side: 'left' | 'right', val: string) => {
      setCompareAnswers((prev) => ({
        ...prev,
        [current.aspectId]: { ...(prev[current.aspectId] ?? { left: '', right: '' }), [side]: val },
      }));
    };

    return (
      <div className="surface-card p-3 space-y-2.5 w-full" dir={dirAttr}>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={compareAspectIdx === 0}
            aria-label="Previous aspect"
            onClick={() => {
              playTapSfx();
              setCompareAspectIdx((i) => Math.max(0, i - 1));
            }}
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[var(--bg-subtle)] flex items-center justify-center disabled:opacity-35"
          >
            {isArabic ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
          <div className="text-center">
            <div className="text-xs text-[var(--ink-secondary)] tabular-nums">
              {isArabic ? `وجه المقارنة ${compareAspectIdx + 1} من ${aspects.length}` : `Aspect ${compareAspectIdx + 1} of ${aspects.length}`}
            </div>
            <div className="text-sm font-extrabold text-[var(--brand-primary)]">
              {current.aspectLabel}
            </div>
          </div>
          <button
            type="button"
            disabled={compareAspectIdx >= aspects.length - 1}
            aria-label="Next aspect"
            onClick={() => {
              playTapSfx();
              setCompareAspectIdx((i) => Math.min(aspects.length - 1, i + 1));
            }}
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[var(--bg-subtle)] flex items-center justify-center disabled:opacity-35"
          >
            {isArabic ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-center text-[var(--ink-primary)]">
              {item.compareLeftTitle}
            </div>
            {rigor === 'SUPPORT_LEVEL' ? (
              <div className="flex flex-col gap-1.5">
                {current.supportChips.map((chip) => (
                  <button
                    key={`l-${chip}`}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      playTapSfx();
                      setSide('left', chip);
                    }}
                    className={`min-h-[42px] px-2 py-1 rounded-xl border text-xs font-semibold tap-tactile ${
                      ans.left === chip
                        ? 'bg-[var(--brand-primary)] text-white border-transparent'
                        : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)] border-[var(--border-hairline)]'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            ) : (
              <input
                type="text"
                dir={dirAttr}
                lang={isArabic ? 'ar' : 'en'}
                disabled={disabled}
                value={ans.left}
                onChange={(e) => setSide('left', e.target.value)}
                placeholder={isArabic ? 'اكتبي هنا...' : 'Write value...'}
                className="w-full min-h-[44px] px-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-bold"
              />
            )}
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-bold text-center text-[var(--ink-primary)]">
              {item.compareRightTitle}
            </div>
            {rigor === 'SUPPORT_LEVEL' ? (
              <div className="flex flex-col gap-1.5">
                {current.supportChips.map((chip) => (
                  <button
                    key={`r-${chip}`}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      playTapSfx();
                      setSide('right', chip);
                    }}
                    className={`min-h-[42px] px-2 py-1 rounded-xl border text-xs font-semibold tap-tactile ${
                      ans.right === chip
                        ? 'bg-[var(--brand-rose)] text-white border-transparent'
                        : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)] border-[var(--border-hairline)]'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            ) : (
              <input
                type="text"
                dir={dirAttr}
                lang={isArabic ? 'ar' : 'en'}
                disabled={disabled}
                value={ans.right}
                onChange={(e) => setSide('right', e.target.value)}
                placeholder={isArabic ? 'اكتبي هنا...' : 'Write value...'}
                className="w-full min-h-[44px] px-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-xs font-bold"
              />
            )}
          </div>
        </div>
      </div>
    );
  }

  // 8. MATCH WIDGET
  if (item.format === 'match') {
    const leftList = item.matchLeft ?? [];
    const rightList = item.matchRight ?? [];
    const pairIndexOfRight = (rightId: string): number => {
      const idx = leftList.findIndex((l) => matchMap[l.id] === rightId);
      return idx >= 0 ? idx + 1 : 0;
    };

    return (
      <div className="space-y-2 w-full" dir={dirAttr}>
        <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)]">
          <span>{isArabic ? 'دوسي على عنصر من العمود (أ) ثم وصّليه بمقابله في (ب)' : 'Tap an item in (A), then its match in (B)'}</span>
          {Object.keys(matchMap).length > 0 && !disabled && (
            <button
              type="button"
              dir="ltr"
              onClick={() => {
                playTapSfx();
                setMatchMap({});
                setActiveLeftId(null);
              }}
              className="flex items-center gap-1 text-[var(--brand-rose)] font-bold shrink-0"
            >
              <Undo2 className="w-3.5 h-3.5" /> Reset
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1.5">
            {leftList.map((l, idx) => {
              const paired = Boolean(matchMap[l.id]);
              const isAct = activeLeftId === l.id;
              return (
                <button
                  key={l.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    playTapSfx();
                    setActiveLeftId(l.id);
                  }}
                  className={`w-full min-h-[48px] px-2.5 py-2 rounded-2xl border text-xs font-bold text-start flex items-center gap-2 tap-tactile ${
                    isAct
                      ? 'bg-[var(--brand-primary)] text-white border-transparent'
                      : paired
                        ? 'bg-[var(--state-mastery-soft)] border-[var(--state-mastery)] text-[var(--ink-primary)]'
                        : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--ink-primary)]'
                  }`}
                >
                  <span className="w-5 h-5 rounded-md bg-black/10 flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <span className="min-w-0 leading-snug">
                    <RichText spans={l.label} onTermTap={onTermTap} />
                  </span>
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5">
            {rightList.map((r) => {
              const linkedNum = pairIndexOfRight(r.id);
              return (
                <button
                  key={r.id}
                  type="button"
                  disabled={disabled || !activeLeftId}
                  onClick={() => {
                    if (!activeLeftId) return;
                    playTapSfx();
                    setMatchMap((prev) => ({ ...prev, [activeLeftId]: r.id }));
                    setActiveLeftId(null);
                  }}
                  className={`w-full min-h-[48px] px-2.5 py-2 rounded-2xl border text-xs font-semibold text-start flex items-center justify-between gap-1.5 tap-tactile ${
                    linkedNum > 0
                      ? 'bg-[var(--state-mastery-soft)] border-[var(--state-mastery)] text-[var(--ink-primary)]'
                      : activeLeftId
                        ? 'bg-[var(--bg-surface)] border-[var(--brand-primary)]/45 text-[var(--ink-primary)]'
                        : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--ink-secondary)]'
                  }`}
                >
                  <span className="min-w-0 leading-snug">
                    <RichText spans={r.label} onTermTap={onTermTap} />
                  </span>
                  {linkedNum > 0 && (
                    <span className="w-5 h-5 rounded-md bg-[var(--state-mastery)] text-white text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                      {linkedNum}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // 9. DIAGRAM LABELING WIDGET
  if (item.format === 'diagram_label') {
    const hsList = item.diagramHotspots ?? [];
    const activeHs = hsList.find((h) => h.id === selectedHotspot) ?? hsList[0];

    return (
      <div className="space-y-2 w-full" dir={dirAttr}>
        {item.diagramVisual && (
          <VisualAnchor
            primitive={item.diagramVisual.imageAsset ? undefined : 'LabeledDiagram'}
            params={item.diagramVisual.params}
            imageAsset={item.diagramVisual.imageAsset}
            packBasePath={packBasePath}
            zoomable={item.diagramVisual.zoomable ?? true}
            overlayHotspots={item.diagramVisual.hotspots}
            altAr={item.diagramVisual.altAr}
            selectedHotspotId={activeHs?.id}
            labeledMap={diagramLabels}
            onHotspotSelect={(id) => setSelectedHotspot(id)}
          />
        )}

        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {hsList.map((h) => {
            const val = diagramLabels[h.id];
            const isSel = activeHs?.id === h.id;
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => {
                  playTapSfx();
                  setSelectedHotspot(h.id);
                }}
                className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold tabular-nums tap-tactile ${
                  isSel
                    ? 'bg-[var(--brand-rose)] text-white border-transparent'
                    : val
                      ? 'bg-[var(--state-mastery-soft)] border-[var(--state-mastery)] text-[var(--ink-primary)]'
                      : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--ink-primary)]'
                }`}
              >
                ({h.labelNum}) {val ? `✓ ${val}` : '؟'}
              </button>
            );
          })}
        </div>

        {activeHs && (
          <div className="surface-card p-2.5 space-y-2">
            <div className="text-xs font-bold text-[var(--ink-secondary)]">
              {isArabic ? `البيان رقم (${activeHs.labelNum}):` : `Label for part (${activeHs.labelNum}):`}
            </div>
            {rigor === 'SUPPORT_LEVEL' || activeHs.supportOptions.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {activeHs.supportOptions.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      playTapSfx();
                      setDiagramLabels((prev) => ({ ...prev, [activeHs.id]: opt }));
                    }}
                    className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold tap-tactile ${
                      diagramLabels[activeHs.id] === opt
                        ? 'bg-[var(--brand-primary)] text-white border-transparent'
                        : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)] border-[var(--border-hairline)]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            ) : (
              <input
                type="text"
                dir={dirAttr}
                disabled={disabled}
                autoComplete="off"
                value={diagramLabels[activeHs.id] ?? ''}
                onChange={(e) =>
                  setDiagramLabels((prev) => ({ ...prev, [activeHs.id]: e.target.value }))
                }
                placeholder={isArabic ? `اكتبي البيان رقم ${activeHs.labelNum}...` : `Type label #${activeHs.labelNum}...`}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--brand-primary)]/40 text-sm font-bold"
              />
            )}
          </div>
        )}
      </div>
    );
  }

  // 10. MULTI-STEP PROBLEM WIDGET
  if (item.format === 'problem') {
    const steps = item.problemSteps ?? [];
    const currentStep = steps.find((s) => s.stepId === activeStepId) ?? steps[0];
    const currentAns = currentStep ? (stepAnswers[currentStep.stepId] ?? { value: '', unit: '' }) : { value: '', unit: '' };

    const updateCurrent = (patch: Partial<{ value: string; unit?: string }>) => {
      if (!currentStep) return;
      setStepAnswers((prev) => ({
        ...prev,
        [currentStep.stepId]: { ...(prev[currentStep.stepId] ?? { value: '' }), ...patch },
      }));
    };

    return (
      <div className="space-y-2 w-full" dir="ltr">
        {figureBanner}
        <div className="flex items-center gap-1.5">
          {steps.map((st, idx) => {
            const filled = Boolean(stepAnswers[st.stepId]?.value);
            const active = currentStep?.stepId === st.stepId;
            return (
              <button
                key={st.stepId}
                type="button"
                onClick={() => {
                  playTapSfx();
                  setActiveStepId(st.stepId);
                }}
                className={`flex-1 min-h-[44px] px-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 tap-tactile ${
                  active
                    ? 'bg-[var(--brand-primary)] text-white border-transparent'
                    : filled
                      ? 'bg-[var(--state-mastery-soft)] border-[var(--state-mastery)] text-[var(--ink-primary)]'
                      : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--ink-secondary)]'
                }`}
              >
                <span className="truncate">{idx + 1}. {st.labelEn}</span>
                {filled && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>

        {currentStep && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[var(--bg-surface)] border-2 border-[var(--brand-primary)]/40">
              <span className="text-xs font-bold text-[var(--ink-secondary)] shrink-0">
                {currentStep.labelEn}:
              </span>
              <input
                type="text"
                dir="ltr"
                disabled={disabled}
                value={currentAns.value}
                onChange={(e) => updateCurrent({ value: e.target.value })}
                placeholder="Answer"
                className="flex-1 bg-transparent text-end font-bold text-base text-[var(--brand-primary)] tabular-nums outline-none"
              />
            </div>
            {rigor === 'SUPPORT_LEVEL' && (
              <p dir="rtl" className="text-[11px] text-[var(--ink-secondary)] px-1">{currentStep.hintAr}</p>
            )}
          </div>
        )}
      </div>
    );
  }

  // 11. ARABIC-NATIVE FORMAT 1: I'RAB STEPPER (أعرب ما تحته خط)
  if (item.format === 'irab_stepper') {
    const roleOptions = item.irabRoleOptions ?? [];
    const signOptions = item.irabSignOptions ?? [];
    return (
      <div className="space-y-3 w-full" dir="rtl">
        {figureBanner}

        {item.irabSentenceAr && (
          <div className="surface-card p-3.5 text-base font-bold leading-loose text-[var(--ink-primary)] text-center border-2 border-[var(--brand-primary)]/25">
            {renderHighlightedSentence(item.irabSentenceAr, item.irabTargetWord)}
          </div>
        )}

        {/* Step 1: Grammatical Role (الموقع الإعرابي) */}
        {roleOptions.length > 0 && (
          <div className="surface-card p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[var(--brand-primary)]">
                ١) الموقع الإعرابي:
              </span>
              {irabRole && (
                <span className="text-[11px] font-bold text-[var(--state-mastery)] flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> {irabRole}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {roleOptions.map((opt) => {
                const sel = irabRole === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      playTapSfx();
                      setIrabRole(opt);
                    }}
                    className={`min-h-[46px] px-3 py-2 rounded-xl border text-xs font-bold tap-tactile ${
                      sel
                        ? 'bg-[var(--brand-primary)] text-white border-transparent'
                        : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)] border-[var(--border-hairline)]'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 2: Case & Sign (الحالة والعلامة) */}
        {signOptions.length > 0 && (
          <div className="surface-card p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[var(--brand-primary)]">
                ٢) الحالة وعلامة الإعراب:
              </span>
              {irabSign && (
                <span className="text-[11px] font-bold text-[var(--state-mastery)] flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> تم الاختيار
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {signOptions.map((opt) => {
                const sel = irabSign === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      playTapSfx();
                      setIrabSign(opt);
                    }}
                    className={`min-h-[46px] px-3 py-2 rounded-xl border text-xs font-bold text-start tap-tactile ${
                      sel
                        ? 'bg-[var(--state-mastery)] text-white border-transparent'
                        : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)] border-[var(--border-hairline)]'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Optional typed/spoken full I'rab */}
        <div className="flex items-center gap-2">
          <input
            type="text"
            dir="rtl"
            lang="ar"
            disabled={disabled}
            value={irabFullText}
            onChange={(e) => setIrabFullText(e.target.value)}
            placeholder="أو اكتبي / قولي الإعراب كامل هنا (اختياري)..."
            className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--ink-primary)]"
          />
          {!disabled && (
            <VoiceInputButton
              compact
              language="ar"
              promptHint={item.promptHintAr || 'مبتدأ خبر فاعل مفعول به مرفوع منصوب مجرور الضمة الفتحة الكسرة'}
              onTranscript={(spoken) => setIrabFullText(spoken)}
            />
          )}
        </div>
      </div>
    );
  }

  // 12. ARABIC-NATIVE FORMAT 2: TAP-TO-EXTRACT (استخرج من الفقرة)
  if (item.format === 'tap_extract') {
    const tokens = item.passageTokens ?? [];
    return (
      <div className="space-y-3 w-full" dir="rtl">
        {figureBanner}
        {item.extractRuleLabelAr && (
          <div className="px-3.5 py-2 rounded-xl bg-[var(--brand-primary-soft)] border border-[var(--brand-primary)]/25 text-xs font-extrabold text-[var(--brand-primary)]">
            المطلوب استخراجه: {item.extractRuleLabelAr}
          </div>
        )}
        <div className="surface-card p-3.5 space-y-2">
          <p className="text-[11px] font-bold text-[var(--ink-secondary)]">
            دوسي على الكلمة المطلوبة مباشرة من الفقرة:
          </p>
          <div className="flex flex-wrap gap-2 leading-loose">
            {tokens.map((tok, i) => {
              const selected = extractIdx === i;
              return (
                <button
                  key={`${tok}-${i}`}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    playTapSfx();
                    setExtractIdx(i);
                  }}
                  className={`min-h-[44px] px-3 py-1.5 rounded-xl border text-sm font-bold tap-tactile ${
                    selected
                      ? 'bg-[var(--brand-primary)] text-white border-transparent shadow-sm'
                      : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)] border-[var(--border-hairline)]'
                  }`}
                >
                  {tok}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // 13. ARABIC-NATIVE FORMAT 3: TAP-WRONG-WORD CORRECTION (صوّب الخطأ)
  if (item.format === 'tap_correct') {
    const tokens = item.passageTokens ?? [];
    return (
      <div className="space-y-3 w-full" dir="rtl">
        {figureBanner}
        <div className="surface-card p-3.5 space-y-2.5">
          <p className="text-xs font-extrabold text-[var(--brand-primary)]">
            ١) دوسي على الكلمة اللي فيها خطأ نحوي أو إملائي:
          </p>
          <div className="flex flex-wrap gap-2">
            {tokens.map((tok, i) => {
              const selected = tapWrongIdx === i;
              return (
                <button
                  key={`${tok}-${i}`}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    playTapSfx();
                    setTapWrongIdx(i);
                  }}
                  className={`min-h-[44px] px-3 py-1.5 rounded-xl border text-sm font-bold tap-tactile ${
                    selected
                      ? 'bg-[var(--state-retry)] text-white border-transparent'
                      : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)] border-[var(--border-hairline)]'
                  }`}
                >
                  {tok}
                </button>
              );
            })}
          </div>

          {tapWrongIdx !== undefined && (
            <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
              <p className="text-xs font-extrabold text-[var(--state-mastery)]">
                ٢) صوّبي كلمة «{tokens[tapWrongIdx]}»:
              </p>
              {rigor === 'SUPPORT_LEVEL' && (item.supportCorrections ?? []).length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {(item.supportCorrections ?? []).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        playTapSfx();
                        setTapCorrection(opt);
                      }}
                      className={`min-h-[44px] px-3.5 rounded-xl border text-sm font-bold tap-tactile ${
                        tapCorrection === opt
                          ? 'bg-[var(--brand-primary)] text-white border-transparent'
                          : 'bg-[var(--bg-surface)] text-[var(--ink-primary)] border-[var(--border-hairline)]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  dir="rtl"
                  lang="ar"
                  disabled={disabled}
                  autoComplete="off"
                  value={tapCorrection}
                  onChange={(e) => setTapCorrection(e.target.value)}
                  placeholder="اكتبي التصويب الصح هنا..."
                  className="flex-1 min-w-0 min-h-[46px] px-3 rounded-xl bg-[var(--bg-subtle)] border-2 border-[var(--brand-primary)]/40 text-sm font-bold text-[var(--ink-primary)]"
                />
                {!disabled && (
                  <VoiceInputButton
                    compact
                    language="ar"
                    promptHint={item.promptHintAr}
                    onTranscript={(spoken) => setTapCorrection(spoken)}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 14. ARABIC-NATIVE FORMAT 4: DICTATION & HAMZA SPELLING (الإملاء)
  if (item.format === 'dictation') {
    const speakDictation = () => {
      playTapSfx();
      const phrase = item.dictationSpeechAr || item.dictationPromptHintAr || '';
      if (phrase) {
        void audioArbitrator.playGuideLine(phrase);
      }
    };

    return (
      <div className="space-y-3 w-full" dir="rtl">
        {figureBanner}
        <div className="surface-card p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[var(--brand-primary)]">
              الإملاء والهمزات (التصحيح يدقق شكل الهمزة أ / إ / ؤ):
            </span>
            {!isExam && item.dictationSpeechAr && (
              <button
                type="button"
                dir="ltr"
                onClick={speakDictation}
                className="min-h-[38px] px-3 rounded-xl bg-[var(--brand-primary)] text-white text-xs font-bold flex items-center gap-1.5 tap-tactile shrink-0"
              >
                <Volume2 className="w-3.5 h-3.5" /> Listen
              </button>
            )}
          </div>

          {item.dictationPromptHintAr && (
            <div className="p-2.5 rounded-xl bg-[var(--bg-subtle)] text-sm font-bold text-[var(--ink-primary)] leading-relaxed">
              {item.dictationPromptHintAr}
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              type="text"
              dir="rtl"
              lang="ar"
              inputMode="text"
              autoComplete="off"
              disabled={disabled}
              value={textVal}
              onChange={(e) => setTextVal(e.target.value)}
              onFocus={() => {
                safeCommitGate.acquireLock('INPUT_FOCUSED');
                audioArbitrator.setTypingActive(true);
              }}
              onBlur={() => {
                safeCommitGate.releaseLock('INPUT_FOCUSED');
                audioArbitrator.setTypingActive(false);
              }}
              placeholder="اكتبي الكلمة بالهمزة الصحيحة..."
              className="flex-1 min-w-0 min-h-[48px] px-3.5 rounded-xl bg-[var(--bg-surface)] border-2 border-[var(--brand-primary)]/45 text-base font-bold text-[var(--ink-primary)] outline-none"
            />
            {textVal && !disabled && (
              <button
                type="button"
                dir="ltr"
                onClick={() => {
                  playTapSfx();
                  setTextVal('');
                }}
                className="text-xs font-bold text-[var(--ink-secondary)] px-2"
              >
                Clear
              </button>
            )}
          </div>

          {rigor === 'SUPPORT_LEVEL' && (item.dictationWordBank ?? []).length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {(item.dictationWordBank ?? []).map((w) => (
                <button
                  key={w}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    playTapSfx();
                    setTextVal(w);
                  }}
                  className={`min-h-[44px] px-3.5 rounded-xl border text-sm font-bold tap-tactile ${
                    textVal === w
                      ? 'bg-[var(--brand-primary)] text-white border-transparent'
                      : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)] border-[var(--border-hairline)]'
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 15. ARABIC-NATIVE FORMAT 5: WRITTEN EXPRESSION & COMPREHENSION (التعبير الكتابي / القراءة المتحررة)
  if (item.format === 'written_expression') {
    const checklist = item.writingChecklistAr ?? [];
    const wordCount = writtenText.trim() ? writtenText.trim().split(/\s+/).filter(Boolean).length : 0;
    const minWords = item.minWords ?? 6;

    return (
      <div className="space-y-3 w-full" dir="rtl">
        {figureBanner}

        {checklist.length > 0 && (
          <div className="surface-card p-3 space-y-1.5">
            <div className="text-[11px] font-extrabold text-[var(--brand-primary)]">
              عناصر الإجابة المطلوبة (علّمي على كل عنصر تكتبيه):
            </div>
            <div className="flex flex-wrap gap-1.5">
              {checklist.map((c, idx) => {
                const done = checkedChecklist.includes(idx);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      playTapSfx();
                      setCheckedChecklist((prev) =>
                        prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]
                      );
                    }}
                    className={`min-h-[38px] px-2.5 py-1 rounded-xl border text-xs font-bold flex items-center gap-1.5 tap-tactile ${
                      done
                        ? 'bg-[var(--state-mastery-soft)] border-[var(--state-mastery)] text-[var(--state-mastery)]'
                        : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-primary)]'
                    }`}
                  >
                    <Check className={`w-3.5 h-3.5 ${done ? 'opacity-100' : 'opacity-30'}`} />
                    <span>{c}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="surface-card p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--ink-secondary)] tabular-nums">
              عدد الكلمات: {wordCount} {minWords ? `(الحد الأدنى ${minWords})` : ''}
            </span>
            {!disabled && (
              <VoiceInputButton
                compact
                language="ar"
                promptHint={item.promptHintAr}
                onTranscript={(spoken) =>
                  setWrittenText((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
                }
              />
            )}
          </div>
          <textarea
            dir="rtl"
            lang="ar"
            rows={4}
            disabled={disabled}
            value={writtenText}
            onChange={(e) => setWrittenText(e.target.value)}
            onFocus={() => {
              safeCommitGate.acquireLock('INPUT_FOCUSED');
              audioArbitrator.setTypingActive(true);
            }}
            onBlur={() => {
              safeCommitGate.releaseLock('INPUT_FOCUSED');
              audioArbitrator.setTypingActive(false);
            }}
            placeholder="اكتبي إجابتك أو فقرتك هنا بجمل عربية مرتبة، أو دوسي Speak عشان تتكلمي وتعدّلي النص..."
            className="w-full p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm font-medium text-[var(--ink-primary)] leading-relaxed outline-none focus:border-[var(--brand-primary)]"
          />
        </div>
      </div>
    );
  }

  return null;
};

import type { AtomicCard, PracticeItem, RichSpan } from '../../src/engine/types';

export const ar = (v: string): RichSpan => ({ t: 'ar', v });
export const term = (v: string, arGloss: string): RichSpan => ({ t: 'term', v, arGloss });

export interface CardSeed {
  cardId: string;
  lessonId: string;
  kcId: string;
  kind: AtomicCard['kind'];
  sourcePage: number;
  titleAr: string;
  bodyAr: string;
  imageAsset: string;
  altAr: string;
  speechAr: string;
  textbookQuoteAr?: AtomicCard['textbookQuoteAr'];
  vocabPills?: AtomicCard['vocabPills'];
  beautySpots?: AtomicCard['beautySpots'];
  checkPromptAr: string;
  checkChoices: Array<{
    id: string;
    labelAr: string;
    isCorrect: boolean;
    feedbackAr: string;
  }>;
  alt1TitleAr: string;
  alt1BodyAr: string;
  alt1SpeechAr: string;
  alt2TitleAr: string;
  alt2BodyAr: string;
  alt2SpeechAr: string;
}

export function buildCardWithAlts(seed: CardSeed): {
  card: AtomicCard;
  alts: Record<string, AtomicCard>;
} {
  const alt1Id = `${seed.cardId}-alt1`;
  const alt2Id = `${seed.cardId}-alt2`;

  const estDuration = Math.max(35, Math.min(180, Math.round(seed.speechAr.split(/\s+/).length * 0.62)));

  const card: AtomicCard = {
    cardId: seed.cardId,
    lessonId: seed.lessonId,
    kcId: seed.kcId,
    newAtoms: 1,
    kind: seed.kind,
    sourcePage: seed.sourcePage,
    estLines: 5,
    title: [ar(seed.titleAr)],
    body: [ar(seed.bodyAr)],
    textbookQuoteAr: seed.textbookQuoteAr,
    vocabPills: seed.vocabPills,
    beautySpots: seed.beautySpots,
    visual: {
      imageAsset: seed.imageAsset,
      zoomable: true,
      altAr: seed.altAr,
    },
    microCheck: {
      kind: 'pick_one',
      prompt: [ar(seed.checkPromptAr)],
      choices: seed.checkChoices.map((c) => ({
        id: c.id,
        label: [ar(c.labelAr)],
        isCorrect: c.isCorrect,
        errorTag: c.isCorrect ? undefined : 'CONCEPT',
        feedbackAr: c.feedbackAr,
      })),
    },
    deepAudio: {
      src: `audio/${seed.cardId}.m4a`,
      durationSec: estDuration,
      speechAr: seed.speechAr,
      transcript: [ar(seed.speechAr)],
    },
    altCardIds: [alt1Id, alt2Id],
  };

  const alt1: AtomicCard = {
    ...card,
    cardId: alt1Id,
    kind: 'alt',
    title: [ar(seed.alt1TitleAr)],
    body: [ar(seed.alt1BodyAr)],
    deepAudio: {
      src: `audio/${alt1Id}.m4a`,
      durationSec: 45,
      speechAr: seed.alt1SpeechAr,
      transcript: [ar(seed.alt1SpeechAr)],
    },
    altCardIds: [alt2Id, seed.cardId],
  };

  const alt2: AtomicCard = {
    ...card,
    cardId: alt2Id,
    kind: 'alt',
    title: [ar(seed.alt2TitleAr)],
    body: [ar(seed.alt2BodyAr)],
    deepAudio: {
      src: `audio/${alt2Id}.m4a`,
      durationSec: 45,
      speechAr: seed.alt2SpeechAr,
      transcript: [ar(seed.alt2SpeechAr)],
    },
    altCardIds: [seed.cardId, alt1Id],
  };

  return {
    card,
    alts: {
      [alt1Id]: alt1,
      [alt2Id]: alt2,
    },
  };
}

export function packLessonCards(seeds: CardSeed[]): {
  cards: AtomicCard[];
  altCards: Record<string, AtomicCard>;
} {
  const cards: AtomicCard[] = [];
  const altCards: Record<string, AtomicCard> = {};
  for (const s of seeds) {
    const built = buildCardWithAlts(s);
    cards.push(built.card);
    Object.assign(altCards, built.alts);
  }
  return { cards, altCards };
}

export function mcqItem(cfg: {
  itemId: string;
  lessonId: string;
  kcId: string;
  sourcePage: number;
  difficulty?: number;
  isDiagnostic?: boolean;
  isTransfer?: boolean;
  figureAsset?: string;
  figureAlt?: string;
  promptAr: string;
  choices: Array<{ id: string; labelAr: string; isCorrect: boolean; misconceptionAr?: string }>;
  interventionCardIds: string[];
  spotlightHintAr: string;
  workedSolutionAr: string;
  explanationAr: string;
}): PracticeItem {
  return {
    itemId: cfg.itemId,
    lessonId: cfg.lessonId,
    kcId: cfg.kcId,
    format: 'mcq',
    difficulty: cfg.difficulty ?? 0,
    sourcePage: cfg.sourcePage,
    isDiagnostic: cfg.isDiagnostic,
    isTransfer: cfg.isTransfer,
    figureAsset: cfg.figureAsset,
    figureAlt: cfg.figureAlt,
    prompt: [ar(cfg.promptAr)],
    choices: cfg.choices.map((c) => ({
      id: c.id,
      label: [ar(c.labelAr)],
      isCorrect: c.isCorrect,
      errorCode: c.isCorrect ? undefined : 'CONCEPT',
      misconceptionAr: c.misconceptionAr,
    })),
    interventionCardIds: cfg.interventionCardIds,
    spotlightHintAr: cfg.spotlightHintAr,
    workedSolutionAr: [ar(cfg.workedSolutionAr)],
    explanationAr: cfg.explanationAr,
  };
}

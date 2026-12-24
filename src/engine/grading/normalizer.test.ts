import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  gradeDictation,
  gradeIrabStepper,
  gradeRubric,
  gradeTapCorrect,
  gradeTapExtract,
  gradeTextMatch,
  gradeTrueFalseCorrection,
  gradeWrittenExpression,
  normalizeArabic,
  normalizeArabicStrict,
} from './normalizer';
import {
  ExamBlueprintSchema,
  SubjectPackManifestSchema,
  UnitPackSchema,
} from '../validation/schemas';
import type { PracticeItem } from '../types';

test('normalizeArabic vs normalizeArabicStrict Hamza sensitivity', () => {
  assert.equal(normalizeArabic('إِبْرَاهِيم'), normalizeArabic('ابراهيم'));
  assert.notEqual(normalizeArabicStrict('إبراهيم'), normalizeArabicStrict('أبراهيم'));
  assert.equal(normalizeArabicStrict('إِبْرَاهِيم'), normalizeArabicStrict('إبراهيم'));
  assert.notEqual(normalizeArabicStrict('مسؤول'), normalizeArabicStrict('مسئول'));
});

test('strictSpelling grading rejects wrong Hamza form while awarding partial alert', () => {
  const ok = gradeTextMatch('يسأل', ['يسأل'], false, true);
  assert.equal(ok.correct, true);
  assert.equal(ok.partialCredit, 1);

  const wrongHamza = gradeTextMatch('يسال', ['يسأل'], false, true);
  assert.equal(wrongHamza.correct, false);
  assert.equal(wrongHamza.spellingAlert, true);

  const blank = gradeTextMatch('   ', ['يسأل'], false, true);
  assert.equal(blank.correct, false);
  assert.equal(blank.partialCredit, 0);
});

test('gradeIrabStepper supports 0.5 partial credit & blank = 0', () => {
  const item: PracticeItem = {
    itemId: 't-irab',
    lessonId: 'u1-l2b',
    kcId: 'kc-u1-lazim-mutaadi',
    format: 'irab_stepper',
    difficulty: 0,
    sourcePage: 21,
    prompt: [{ t: 'ar', v: 'أعربي' }],
    irabSentenceAr: 'جمع الفلاح المحصول',
    irabTargetWord: 'المحصول',
    irabRoleOptions: ['مفعول به', 'فاعل'],
    irabCorrectRole: 'مفعول به',
    irabSignOptions: ['منصوب وعلامة نصبه الفتحة', 'مرفوع وعلامة رفعه الضمة'],
    irabCorrectSign: 'منصوب وعلامة نصبه الفتحة',
    irabFullAccepted: ['مفعول به منصوب وعلامة نصبه الفتحة'],
    interventionCardIds: ['u1-l2b-c1'],
    spotlightHintAr: '',
    workedSolutionAr: [{ t: 'ar', v: '' }],
    explanationAr: '',
  };

  assert.equal(gradeIrabStepper(item, {}).partialCredit, 0);
  assert.equal(gradeIrabStepper(item, { role: 'مفعول به', sign: 'مرفوع وعلامة رفعه الضمة' }).partialCredit, 0.5);
  const full = gradeIrabStepper(item, { role: 'مفعول به', sign: 'منصوب وعلامة نصبه الفتحة' });
  assert.equal(full.correct, true);
  assert.equal(full.partialCredit, 1);
});

test('gradeTapExtract, gradeTapCorrect, gradeDictation, gradeWrittenExpression blank = 0 invariant', () => {
  const extractItem: PracticeItem = {
    itemId: 't-ext',
    lessonId: 'u1-l2b',
    kcId: 'kc-u1-lazim-mutaadi',
    format: 'tap_extract',
    difficulty: 0,
    sourcePage: 22,
    prompt: [{ t: 'ar', v: 'استخرجي' }],
    passageTokens: ['نشأ', 'البطل', 'وضبط', 'الأسلحة'],
    extractTargetIndices: [2],
    interventionCardIds: ['u1-l2b-c1'],
    spotlightHintAr: '',
    workedSolutionAr: [{ t: 'ar', v: '' }],
    explanationAr: '',
  };
  assert.equal(gradeTapExtract(extractItem, undefined).partialCredit, 0);
  assert.equal(gradeTapExtract(extractItem, 2).correct, true);

  const corrItem: PracticeItem = {
    ...extractItem,
    itemId: 't-corr',
    format: 'tap_correct',
    strictSpelling: true,
    wrongTokenIndex: 0,
    acceptedCorrections: ['إبراهيم'],
  };
  assert.equal(gradeTapCorrect(corrItem, {}).partialCredit, 0);
  assert.equal(gradeTapCorrect(corrItem, { wrongTokenIdx: 0, correctionText: 'إبراهيم' }).correct, true);
  assert.equal(gradeTapCorrect(corrItem, { wrongTokenIdx: 0, correctionText: 'ابراهيم' }).correct, false);

  const dictItem: PracticeItem = {
    ...extractItem,
    itemId: 't-dict',
    format: 'dictation',
    strictSpelling: true,
    acceptedAnswers: ['مسؤول'],
  };
  assert.equal(gradeDictation(dictItem, '').partialCredit, 0);
  assert.equal(gradeDictation(dictItem, 'مسؤول').correct, true);
  assert.equal(gradeDictation(dictItem, 'مسئول').correct, false);

  const writeItem: PracticeItem = {
    ...extractItem,
    itemId: 't-write',
    format: 'written_expression',
    minWords: 5,
    rubric: {
      requiredGroups: [
        { labelAr: 'ضمير المتكلم', any: ['انا', 'ولدت'] },
        { labelAr: 'الحلم', any: ['حلم', 'مصر', 'علم'] },
      ],
      modelAnswerEn: '',
      modelAnswerAr: 'أنا طالبة ولدت في مصر وأحلم بالعلم.',
    },
  };
  assert.equal(gradeWrittenExpression(writeItem, '   ').partialCredit, 0);
  assert.equal(gradeWrittenExpression(writeItem, 'أنا طالبة وُلدتُ في مصر وأحلم بخدمة العلم').correct, true);
});

test('gradeRubric & gradeTrueFalseCorrection handle Arabic answers cleanly', () => {
  const tfItem: PracticeItem = {
    itemId: 't-tf',
    lessonId: 'u1-l2a',
    kcId: 'kc-u1-mansi-heroism',
    format: 'tf_correct',
    difficulty: 0,
    sourcePage: 17,
    prompt: [{ t: 'ar', v: 'صح أو خطأ' }],
    tfStatementTokens: ['استشهد', 'منسي', 'في', 'الشيخ', 'زويد'],
    tfIsTrue: false,
    tfWrongTokenIndex: 3,
    tfAcceptedCorrections: ['البرث'],
    interventionCardIds: ['u1-l2a-c3'],
    spotlightHintAr: '',
    workedSolutionAr: [{ t: 'ar', v: '' }],
    explanationAr: '',
  };
  assert.equal(gradeTrueFalseCorrection(tfItem, { chosenTruth: true }).correct, false);
  assert.equal(gradeTrueFalseCorrection(tfItem, { chosenTruth: false, wrongTokenIdx: 3, correctionText: 'البرث' }).correct, true);

  const rub = gradeRubric('', {
    requiredGroups: [{ labelAr: 'فكرة', any: ['علم'] }],
    modelAnswerEn: '',
    modelAnswerAr: 'العلم',
  });
  assert.equal(rub.partialCredit, 0);
});

test('Full Term 1 Arabic curriculum pack (Batch 2 of 2) passes Zod schemas & completeness invariants', () => {
  const packDir = path.resolve(process.cwd(), 'public/subjects/arabic-prep1');
  const manifestRaw = fs.readFileSync(path.join(packDir, 'manifest.json'), 'utf-8');
  const lockRaw = fs.readFileSync(path.join(packDir, 'curriculum.lock.json'), 'utf-8');
  assert.equal(manifestRaw.includes('coming_batch_2'), false);
  assert.equal(lockRaw.includes('coming_batch_2'), false);

  const manifest = SubjectPackManifestSchema.parse(JSON.parse(manifestRaw));
  assert.equal(manifest.subjectId, 'arabic-prep1');
  assert.equal(manifest.examLanguage, 'ar');
  assert.equal(manifest.units.length, 3);
  assert.equal(manifest.units.every((u) => u.status === 'ready'), true);
  assert.equal(manifest.exams.length, 6);

  const u1 = UnitPackSchema.parse(JSON.parse(fs.readFileSync(path.join(packDir, 'unit-01.json'), 'utf-8')));
  const u2 = UnitPackSchema.parse(JSON.parse(fs.readFileSync(path.join(packDir, 'unit-02.json'), 'utf-8')));
  const u3 = UnitPackSchema.parse(JSON.parse(fs.readFileSync(path.join(packDir, 'unit-03.json'), 'utf-8')));
  assert.equal(u1.lessons.length, 6);
  assert.equal(u2.lessons.length, 6);
  assert.equal(u3.lessons.length, 6);

  // Verify all 66 primary card .m4a clips exist (>= 20 KB)
  let totalCards = 0;
  for (const u of [u1, u2, u3]) {
    for (const l of u.lessons) {
      totalCards += l.cards.length;
      for (const c of l.cards) {
        const audioPath = path.join(packDir, c.deepAudio.src);
        assert.equal(fs.existsSync(audioPath), true, `Missing audio: ${c.deepAudio.src}`);
        assert.ok(fs.statSync(audioPath).size >= 20000, `Audio too small: ${c.deepAudio.src}`);
      }
    }
  }
  assert.equal(totalCards, 66);

  const examSpecs: Array<[string, number]> = [
    ['arabic-prep1-exam1.json', 20],
    ['arabic-prep1-exam2.json', 20],
    ['arabic-prep1-exam3.json', 20],
    ['arabic-prep1-final-a.json', 30],
    ['arabic-prep1-final-b.json', 30],
    ['arabic-prep1-final-c.json', 30],
  ];
  for (const [file, expectedMarks] of examSpecs) {
    const ex = ExamBlueprintSchema.parse(
      JSON.parse(fs.readFileSync(path.join(packDir, 'exam', file), 'utf-8'))
    );
    assert.equal(ex.totalMarks, expectedMarks);
    const computed = ex.sections.reduce((s, sec) => s + sec.marksPerItem * sec.items.length, 0);
    assert.equal(computed, expectedMarks, `Section sum mismatch in ${file}`);
  }

  // Blank Final Exam Model A must score exact 0 / 30
  const finalA = JSON.parse(
    fs.readFileSync(path.join(packDir, 'exam/arabic-prep1-final-a.json'), 'utf-8')
  );
  let blankScore = 0;
  for (const sec of finalA.sections) {
    for (const rawItem of sec.items) {
      const item = rawItem as PracticeItem;
      let pct = 0;
      if (item.format === 'written_expression') pct = gradeWrittenExpression(item, '').partialCredit;
      else if (item.format === 'irab_stepper') pct = gradeIrabStepper(item, {}).partialCredit;
      else if (item.format === 'tap_extract') pct = gradeTapExtract(item, undefined).partialCredit;
      else if (item.format === 'tap_correct') pct = gradeTapCorrect(item, {}).partialCredit;
      else if (item.format === 'dictation') pct = gradeDictation(item, '').partialCredit;
      else if (item.format === 'tf_correct') pct = 0;
      else if (item.rubric) pct = gradeRubric('', item.rubric).partialCredit;
      else if (item.acceptedAnswers) pct = gradeTextMatch('', item.acceptedAnswers, false, item.strictSpelling).partialCredit;
      blankScore += pct * sec.marksPerItem;
    }
  }
  assert.equal(blankScore, 0);

  // Zero leftover old subject folders or PDFs in public/
  assert.equal(fs.existsSync(path.resolve(process.cwd(), 'public/subjects/math-prep1')), false);
  assert.equal(fs.existsSync(path.resolve(process.cwd(), 'public/subjects/science-prep1')), false);
  assert.equal(fs.existsSync(path.resolve(process.cwd(), 'public/assets/aistudio')), false);
});

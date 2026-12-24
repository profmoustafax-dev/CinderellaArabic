import fs from 'fs';
import path from 'path';
import {
  ExamBlueprintSchema,
  SubjectPackManifestSchema,
  UnitPackSchema,
} from '../src/engine/validation/schemas';
import { generateAllWhiteboards } from './arabic-data/whiteboards';
import { buildUnit1 } from './arabic-data/unit1';
import { buildUnit2 } from './arabic-data/unit2';
import { buildUnit3 } from './arabic-data/unit3';
import { buildExam1, buildExam2, buildExam3 } from './arabic-data/exams';
import { buildFinalExamA, buildFinalExamB, buildFinalExamC } from './arabic-data/finalExams';

const PACK_DIR = path.resolve(process.cwd(), 'public/subjects/arabic-prep1');
const ART_DIR = path.join(PACK_DIR, 'art');
const EXAM_DIR = path.join(PACK_DIR, 'exam');

function main() {
  fs.mkdirSync(PACK_DIR, { recursive: true });
  fs.mkdirSync(ART_DIR, { recursive: true });
  fs.mkdirSync(EXAM_DIR, { recursive: true });

  // 1. Generate all 72 RTL SVG Whiteboards
  const svgs = generateAllWhiteboards(ART_DIR);
  console.log(`Generated ${svgs.length} RTL Arabic SVG whiteboards in ${ART_DIR}`);

  // 2. Write & Zod-validate unit-01.json, unit-02.json, unit-03.json
  const u1 = UnitPackSchema.parse(buildUnit1());
  const u2 = UnitPackSchema.parse(buildUnit2());
  const u3 = UnitPackSchema.parse(buildUnit3());
  fs.writeFileSync(path.join(PACK_DIR, 'unit-01.json'), JSON.stringify(u1, null, 2), 'utf-8');
  fs.writeFileSync(path.join(PACK_DIR, 'unit-02.json'), JSON.stringify(u2, null, 2), 'utf-8');
  fs.writeFileSync(path.join(PACK_DIR, 'unit-03.json'), JSON.stringify(u3, null, 2), 'utf-8');

  // 3. Write & Zod-validate all 6 Official Exams (3 Unit + 3 Final Term 1 Models)
  const exams = [
    { file: 'arabic-prep1-exam1.json', data: ExamBlueprintSchema.parse(buildExam1()) },
    { file: 'arabic-prep1-exam2.json', data: ExamBlueprintSchema.parse(buildExam2()) },
    { file: 'arabic-prep1-exam3.json', data: ExamBlueprintSchema.parse(buildExam3()) },
    { file: 'arabic-prep1-final-a.json', data: ExamBlueprintSchema.parse(buildFinalExamA()) },
    { file: 'arabic-prep1-final-b.json', data: ExamBlueprintSchema.parse(buildFinalExamB()) },
    { file: 'arabic-prep1-final-c.json', data: ExamBlueprintSchema.parse(buildFinalExamC()) },
  ];
  for (const ex of exams) {
    // Assert section marks sum exactly to totalMarks
    const computedTotal = ex.data.sections.reduce(
      (sum, sec) => sum + sec.marksPerItem * sec.items.length,
      0
    );
    if (computedTotal !== ex.data.totalMarks) {
      console.error(`EXAM MARK MISMATCH in ${ex.file}: computed=${computedTotal} != totalMarks=${ex.data.totalMarks}`);
      process.exit(1);
    }
    fs.writeFileSync(path.join(EXAM_DIR, ex.file), JSON.stringify(ex.data, null, 2), 'utf-8');
  }

  // 4. Zod-validate manifest.json and assert ZERO coming_batch_2 anywhere
  const manifestRaw = fs.readFileSync(path.join(PACK_DIR, 'manifest.json'), 'utf-8');
  const lockRaw = fs.readFileSync(path.join(PACK_DIR, 'curriculum.lock.json'), 'utf-8');
  if (manifestRaw.includes('coming_batch_2') || lockRaw.includes('coming_batch_2')) {
    console.error('ERROR: coming_batch_2 placeholder still present in manifest.json or curriculum.lock.json!');
    process.exit(1);
  }
  const manifest = SubjectPackManifestSchema.parse(JSON.parse(manifestRaw));
  const skills = JSON.parse(fs.readFileSync(path.join(PACK_DIR, 'skills.json'), 'utf-8'));
  const glossary = JSON.parse(fs.readFileSync(path.join(PACK_DIR, 'glossary.json'), 'utf-8'));

  // 5. Verify every referenced SVG imageAsset & figureAsset exists on disk
  const missingAssets: string[] = [];
  let totalCards = 0;
  let totalAltCards = 0;
  let totalPractice = 0;

  for (const unit of [u1, u2, u3]) {
    for (const lesson of unit.lessons) {
      totalCards += lesson.cards.length;
      totalAltCards += Object.keys(lesson.altCards).length;
      totalPractice += lesson.practiceItems.length;
      for (const c of lesson.cards) {
        if (c.visual.imageAsset && !fs.existsSync(path.join(PACK_DIR, c.visual.imageAsset))) {
          missingAssets.push(`${c.cardId}:${c.visual.imageAsset}`);
        }
      }
      for (const p of lesson.practiceItems) {
        if (p.figureAsset && !fs.existsSync(path.join(PACK_DIR, p.figureAsset))) {
          missingAssets.push(`${p.itemId}:${p.figureAsset}`);
        }
      }
    }
  }
  for (const ex of exams) {
    for (const sec of ex.data.sections) {
      for (const item of sec.items) {
        if (item.figureAsset && !fs.existsSync(path.join(PACK_DIR, item.figureAsset))) {
          missingAssets.push(`${item.itemId}:${item.figureAsset}`);
        }
      }
    }
  }

  if (missingAssets.length > 0) {
    console.error('MISSING SVG ASSETS:', missingAssets);
    process.exit(1);
  }

  // 6. Auto-sync public/sw.js CORE_PRECACHE with exact full Term 1 arabic-prep1 assets
  const precacheList = [
    './',
    './index.html',
    './manifest.webmanifest',
    './icon.svg',
    './pwa-192x192.png',
    './apple-touch-icon.png',
    './subjects/arabic-prep1/manifest.json',
    './subjects/arabic-prep1/curriculum.lock.json',
    './subjects/arabic-prep1/skills.json',
    './subjects/arabic-prep1/glossary.json',
    './subjects/arabic-prep1/coach-phrases.json',
    './subjects/arabic-prep1/unit-01.json',
    './subjects/arabic-prep1/unit-02.json',
    './subjects/arabic-prep1/unit-03.json',
    ...exams.map((ex) => `./subjects/arabic-prep1/exam/${ex.file}`),
    ...svgs.sort().map((f) => `./subjects/arabic-prep1/art/${f}`),
  ];

  const swPath = path.resolve(process.cwd(), 'public/sw.js');
  let swCode = fs.readFileSync(swPath, 'utf-8');
  swCode = swCode
    .replace(/const SHELL_CACHE = '[^']+';/, "const SHELL_CACHE = 'cinderella-arabic-shell-v2';")
    .replace(/const PACK_CACHE = '[^']+';/, "const PACK_CACHE = 'cinderella-arabic-packs-v2';")
    .replace(/const AUDIO_CACHE = '[^']+';/, "const AUDIO_CACHE = 'cinderella-audio-v8';")
    .replace(/const TTS_CACHE = '[^']+';/, "const TTS_CACHE = 'cinderella-tts-v6';")
    .replace(
      /const CORE_PRECACHE = \[[\s\S]*?\];/,
      `const CORE_PRECACHE = [\n${precacheList.map((u) => `  '${u}'`).join(',\n')}\n];`
    );
  fs.writeFileSync(swPath, swCode, 'utf-8');

  const totalLessons = u1.lessons.length + u2.lessons.length + u3.lessons.length;
  console.log(
    `VALIDATED FULL TERM 1 PACK OK: subject=${manifest.subjectId}, units=${manifest.units.length}/3 ready, ` +
      `lessons=${totalLessons}, cards=${totalCards}, altCards=${totalAltCards}, ` +
      `practiceItems=${totalPractice}, exams=${exams.length} (3 Unit + 3 Final), ` +
      `skills=${skills.nodes.length}, glossary=${glossary.entries.length}, svgs=${svgs.length}`
  );
}

main();

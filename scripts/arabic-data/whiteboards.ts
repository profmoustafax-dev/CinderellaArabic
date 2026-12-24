import fs from 'fs';
import path from 'path';

/**
 * Generates 38 color-coded Annotated RTL Visual Whiteboards (viewBox="0 0 360 220")
 * for 100% of Prep 1 Arabic Batch 1 lesson cards (36) + 2 visual official exam diagrams.
 *
 * Ergonomic invariants:
 * - Portrait mobile 358px friendly (viewBox 0 0 360 220)
 * - Top-right corner (x >= 272, y <= 38) kept strictly clear for the `Zoom` pill (`top-2 right-2`)
 * - Semantic color system: Indigo (#4F46E5), Emerald (#059669), Amber (#D97706), Coral (#E11D48)
 * - Zero overlapping Arabic text (fixed geometric bands & concise labels)
 */

const FONT = "'Cairo', 'Tajawal', 'Noto Sans Arabic', system-ui, sans-serif";

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Dynamically scales SVG font-size for long Arabic strings (ignoring combining diacritics)
 * so text always sits comfortably inside its rounded box with clean padding.
 */
function fitFont(text: string, maxWidthPx: number, baseSize: number, minSize = 7.4): string {
  const visibleLen = Math.max(1, text.replace(/[\u064B-\u065F\u0670\u0640]/g, '').length);
  const estWidth = visibleLen * baseSize * 0.49;
  if (estWidth <= maxWidthPx) return String(baseSize);
  const scaled = Math.max(minSize, (maxWidthPx / (visibleLen * 0.49)));
  return scaled.toFixed(1);
}

function wrapSvg(titleAr: string, badgeAr: string, bodySvg: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 220" width="360" height="220" role="img" aria-label="${esc(titleAr)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FAF9FF"/>
      <stop offset="100%" stop-color="#F1F5FF"/>
    </linearGradient>
  </defs>
  <rect x="0" y="0" width="360" height="220" rx="16" fill="url(#bg)"/>
  <rect x="1" y="1" width="358" height="218" rx="15" fill="none" stroke="#E2E8F0" stroke-width="1.5"/>
  <!-- Header kept left of x=268 so top-right Zoom pill (x:276..352) NEVER overlaps -->
  <rect x="12" y="10" width="252" height="28" rx="10" fill="#4F46E5"/>
  <text x="138" y="29" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(titleAr, 232, 11.5, 8.5)}" font-weight="800" fill="#FFFFFF">${esc(titleAr)}</text>
  <rect x="12" y="42" width="144" height="18" rx="9" fill="#EEF2FF" stroke="#C7D2FE" stroke-width="1"/>
  <text x="84" y="54.5" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(badgeAr, 130, 9.5, 7.6)}" font-weight="700" fill="#4338CA">${esc(badgeAr)}</text>
  ${bodySvg}
</svg>`;
}

/** Layout 1: Two-Column Contrast (e.g. اللازم vs المتعدي، الخبري vs الإنشائي، الذاتية vs الغيرية) */
function twoColSvg(cfg: {
  titleAr: string;
  badgeAr: string;
  rightTitle: string;
  rightSub: string;
  rightLines: [string, string, string];
  leftTitle: string;
  leftSub: string;
  leftLines: [string, string, string];
  footerTip: string;
}): string {
  const body = `
  <!-- Right Column (Emerald) -->
  <rect x="184" y="66" width="164" height="114" rx="12" fill="#ECFDF5" stroke="#34D399" stroke-width="1.5"/>
  <rect x="184" y="66" width="164" height="26" rx="12" fill="#059669"/>
  <text x="266" y="83" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(cfg.rightTitle, 148, 11.5, 8.4)}" font-weight="800" fill="#FFFFFF">${esc(cfg.rightTitle)}</text>
  <text x="266" y="106" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(cfg.rightSub, 148, 9.5, 7.6)}" font-weight="700" fill="#065F46">${esc(cfg.rightSub)}</text>
  <text x="266" y="128" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(cfg.rightLines[0], 148, 9.5, 7.6)}" font-weight="700" fill="#0F172A">${esc(cfg.rightLines[0])}</text>
  <text x="266" y="148" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(cfg.rightLines[1], 148, 9.5, 7.6)}" font-weight="700" fill="#0F172A">${esc(cfg.rightLines[1])}</text>
  <text x="266" y="168" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(cfg.rightLines[2], 148, 9.5, 7.6)}" font-weight="700" fill="#047857">${esc(cfg.rightLines[2])}</text>

  <!-- Left Column (Indigo/Rose) -->
  <rect x="12" y="66" width="164" height="114" rx="12" fill="#FFF1F2" stroke="#FDA4AF" stroke-width="1.5"/>
  <rect x="12" y="66" width="164" height="26" rx="12" fill="#E11D48"/>
  <text x="94" y="83" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(cfg.leftTitle, 148, 11.5, 8.4)}" font-weight="800" fill="#FFFFFF">${esc(cfg.leftTitle)}</text>
  <text x="94" y="106" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(cfg.leftSub, 148, 9.5, 7.6)}" font-weight="700" fill="#9F1239">${esc(cfg.leftSub)}</text>
  <text x="94" y="128" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(cfg.leftLines[0], 148, 9.5, 7.6)}" font-weight="700" fill="#0F172A">${esc(cfg.leftLines[0])}</text>
  <text x="94" y="148" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(cfg.leftLines[1], 148, 9.5, 7.6)}" font-weight="700" fill="#0F172A">${esc(cfg.leftLines[1])}</text>
  <text x="94" y="168" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(cfg.leftLines[2], 148, 9.5, 7.6)}" font-weight="700" fill="#BE123C">${esc(cfg.leftLines[2])}</text>

  <!-- Footer Golden Tip -->
  <rect x="12" y="186" width="336" height="24" rx="10" fill="#FFFBEB" stroke="#F59E0B" stroke-width="1.2"/>
  <text x="180" y="201.5" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(cfg.footerTip, 314, 10.2, 7.4)}" font-weight="800" fill="#92400E">${esc(cfg.footerTip)}</text>
  `;
  return wrapSvg(cfg.titleAr, cfg.badgeAr, body);
}

/** Layout 2: Three Pillar Cards (RTL: Card 1 Right, Card 2 Middle, Card 3 Left) */
function threePillarsSvg(cfg: {
  titleAr: string;
  badgeAr: string;
  pillars: Array<{ head: string; line1: string; line2: string; color: string; bg: string; border: string }>;
  footerTip: string;
}): string {
  const xs = [242, 127, 12]; // Right -> Middle -> Left (RTL order!)
  const cards = cfg.pillars
    .slice(0, 3)
    .map((p, i) => {
      const x = xs[i];
      const cx = x + 53;
      return `
  <rect x="${x}" y="66" width="106" height="112" rx="12" fill="${p.bg}" stroke="${p.border}" stroke-width="1.5"/>
  <rect x="${x}" y="66" width="106" height="26" rx="12" fill="${p.color}"/>
  <text x="${cx}" y="83" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(p.head, 94, 11, 8.0)}" font-weight="800" fill="#FFFFFF">${esc(p.head)}</text>
  <text x="${cx}" y="114" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(p.line1, 94, 10.2, 7.5)}" font-weight="800" fill="#0F172A">${esc(p.line1)}</text>
  <line x1="${x + 14}" y1="126" x2="${x + 92}" y2="126" stroke="${p.border}" stroke-width="1" stroke-dasharray="3 2"/>
  <text x="${cx}" y="148" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(p.line2, 94, 9.8, 7.4)}" font-weight="700" fill="#334155">${esc(p.line2)}</text>
  <circle cx="${cx}" cy="166" r="8" fill="${p.color}" opacity="0.18"/>
  <text x="${cx}" y="170" text-anchor="middle" font-family="${FONT}" font-size="10" font-weight="800" fill="${p.color}">${i + 1}</text>`;
    })
    .join('\n');

  const body = `
  ${cards}
  <rect x="12" y="186" width="336" height="24" rx="10" fill="#ECFDF5" stroke="#34D399" stroke-width="1.2"/>
  <text x="180" y="201.5" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(cfg.footerTip, 314, 10.2, 7.4)}" font-weight="800" fill="#065F46">${esc(cfg.footerTip)}</text>
  `;
  return wrapSvg(cfg.titleAr, cfg.badgeAr, body);
}

/** Layout 3: 3-Step RTL Pipeline (Step 1 Right -> Step 2 Mid -> Step 3 Left) + Example Bar */
function pipelineSvg(cfg: {
  titleAr: string;
  badgeAr: string;
  steps: [
    { num: string; head: string; sub: string },
    { num: string; head: string; sub: string },
    { num: string; head: string; sub: string },
  ];
  exampleAr: string;
  trapAr: string;
}): string {
  const xs = [246, 130, 14];
  const colors = ['#4F46E5', '#0D9488', '#059669'];
  const boxes = cfg.steps
    .map((s, i) => {
      const x = xs[i];
      const cx = x + 50;
      return `
  <rect x="${x}" y="68" width="100" height="68" rx="12" fill="#FFFFFF" stroke="${colors[i]}" stroke-width="1.8"/>
  <circle cx="${x + 86}" cy="82" r="10" fill="${colors[i]}"/>
  <text x="${x + 86}" y="86" text-anchor="middle" font-family="${FONT}" font-size="10" font-weight="800" fill="#FFFFFF">${esc(s.num)}</text>
  <text x="${cx - 4}" y="99" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(s.head, 82, 10.2, 7.5)}" font-weight="800" fill="#0F172A">${esc(s.head)}</text>
  <text x="${cx}" y="121" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(s.sub, 90, 9.2, 7.4)}" font-weight="700" fill="#475569">${esc(s.sub)}</text>`;
    })
    .join('\n');

  const body = `
  ${boxes}
  <!-- RTL Arrows (pointing left) -->
  <path d="M244 102 L233 102 M237 98 L232 102 L237 106" fill="none" stroke="#6366F1" stroke-width="2" stroke-linecap="round"/>
  <path d="M128 102 L117 102 M121 98 L116 102 L121 106" fill="none" stroke="#0D9488" stroke-width="2" stroke-linecap="round"/>

  <!-- Example Bar -->
  <rect x="12" y="144" width="336" height="30" rx="10" fill="#EEF2FF" stroke="#A5B4FC" stroke-width="1.2"/>
  <text x="180" y="162.5" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(cfg.exampleAr, 314, 10.6, 7.5)}" font-weight="800" fill="#312E81">${esc(cfg.exampleAr)}</text>

  <!-- Trap Bar -->
  <rect x="12" y="182" width="336" height="28" rx="10" fill="#FFF1F2" stroke="#FDA4AF" stroke-width="1.2"/>
  <text x="180" y="199.5" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(cfg.trapAr, 314, 10.2, 7.4)}" font-weight="800" fill="#9F1239">${esc(cfg.trapAr)}</text>
  `;
  return wrapSvg(cfg.titleAr, cfg.badgeAr, body);
}

/** Layout 4: Poetry / Sentence Annotation Card (Highlighted Phrase + 4 Pillars/Tags) */
function annotatedQuoteSvg(cfg: {
  titleAr: string;
  badgeAr: string;
  quoteLine1: string;
  quoteLine2?: string;
  tags: Array<{ label: string; value: string; color: string; bg: string }>;
  footerTip: string;
}): string {
  const cols = cfg.tags.slice(0, 4);
  const w = 164;
  const positions = [
    { x: 184, y: 118 },
    { x: 12, y: 118 },
    { x: 184, y: 152 },
    { x: 12, y: 152 },
  ];
  const tagSvg = cols
    .map((t, i) => {
      const p = positions[i];
      const fullTag = `${t.label}: ${t.value}`;
      return `
  <rect x="${p.x}" y="${p.y}" width="${w}" height="28" rx="9" fill="${t.bg}" stroke="${t.color}" stroke-width="1.2"/>
  <text x="${p.x + w / 2}" y="${p.y + 18}" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(fullTag, 148, 9.2, 7.4)}" font-weight="800" fill="${t.color}">${esc(t.label)}: <tspan fill="#0F172A" font-weight="700">${esc(t.value)}</tspan></text>`;
    })
    .join('\n');

  const body = `
  <rect x="12" y="64" width="336" height="46" rx="12" fill="#FFFFFF" stroke="#818CF8" stroke-width="1.6"/>
  <text x="180" y="${cfg.quoteLine2 ? 84 : 92}" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(cfg.quoteLine1, 314, 11.8, 7.8)}" font-weight="800" fill="#1E1B4B">${esc(cfg.quoteLine1)}</text>
  ${cfg.quoteLine2 ? `<text x="180" y="102" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(cfg.quoteLine2, 314, 11.2, 7.6)}" font-weight="700" fill="#4338CA">${esc(cfg.quoteLine2)}</text>` : ''}
  ${tagSvg}
  <rect x="12" y="186" width="336" height="24" rx="10" fill="#FFFBEB" stroke="#F59E0B" stroke-width="1.2"/>
  <text x="180" y="201.5" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(cfg.footerTip, 314, 10.2, 7.4)}" font-weight="800" fill="#92400E">${esc(cfg.footerTip)}</text>
  `;
  return wrapSvg(cfg.titleAr, cfg.badgeAr, body);
}

/** Layout 5: 4-Node Hub/Timeline Grid (RTL 2x2) */
function fourGridSvg(cfg: {
  titleAr: string;
  badgeAr: string;
  cells: Array<{ head: string; detail: string; color: string; bg: string }>;
  footerTip: string;
}): string {
  const pos = [
    { x: 184, y: 66 },
    { x: 12, y: 66 },
    { x: 184, y: 124 },
    { x: 12, y: 124 },
  ];
  const items = cfg.cells
    .slice(0, 4)
    .map((c, i) => {
      const p = pos[i];
      return `
  <rect x="${p.x}" y="${p.y}" width="164" height="50" rx="11" fill="${c.bg}" stroke="${c.color}" stroke-width="1.4"/>
  <text x="${p.x + 82}" y="${p.y + 20}" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(c.head, 148, 10.5, 7.8)}" font-weight="800" fill="${c.color}">${esc(c.head)}</text>
  <text x="${p.x + 82}" y="${p.y + 39}" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(c.detail, 148, 9.2, 7.4)}" font-weight="700" fill="#0F172A">${esc(c.detail)}</text>`;
    })
    .join('\n');

  const body = `
  ${items}
  <rect x="12" y="184" width="336" height="26" rx="10" fill="#EEF2FF" stroke="#818CF8" stroke-width="1.2"/>
  <text x="180" y="200.5" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(cfg.footerTip, 314, 10.2, 7.4)}" font-weight="800" fill="#312E81">${esc(cfg.footerTip)}</text>
  `;
  return wrapSvg(cfg.titleAr, cfg.badgeAr, body);
}

/** Layout 6: Visual Exam Numbered Whiteboard (for official Exam diagram/figure questions) */
function examMapSvg(cfg: {
  titleAr: string;
  badgeAr: string;
  centerLabel: string;
  nodes: Array<{ num: string; label: string; sub: string; color: string }>;
  footerTip: string;
}): string {
  const pos = [
    { x: 242, y: 112 },
    { x: 127, y: 112 },
    { x: 12, y: 112 },
  ];
  const nodeSvg = cfg.nodes
    .slice(0, 3)
    .map((n, i) => {
      const p = pos[i];
      const cx = p.x + 53;
      return `
  <line x1="180" y1="96" x2="${cx}" y2="112" stroke="#94A3B8" stroke-width="1.8" stroke-dasharray="3 2"/>
  <rect x="${p.x}" y="${p.y}" width="106" height="64" rx="12" fill="#FFFFFF" stroke="${n.color}" stroke-width="1.8"/>
  <circle cx="${cx}" cy="${p.y + 16}" r="10" fill="${n.color}"/>
  <text x="${cx}" y="${p.y + 20}" text-anchor="middle" font-family="${FONT}" font-size="10.5" font-weight="800" fill="#FFFFFF">${esc(n.num)}</text>
  <text x="${cx}" y="${p.y + 41}" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(n.label, 94, 10.2, 7.5)}" font-weight="800" fill="#0F172A">${esc(n.label)}</text>
  <text x="${cx}" y="${p.y + 56}" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(n.sub, 94, 9.2, 7.4)}" font-weight="700" fill="#475569">${esc(n.sub)}</text>`;
    })
    .join('\n');

  const body = `
  <rect x="86" y="64" width="188" height="32" rx="12" fill="#4F46E5"/>
  <text x="180" y="84" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(cfg.centerLabel, 172, 11.5, 8.2)}" font-weight="800" fill="#FFFFFF">${esc(cfg.centerLabel)}</text>
  ${nodeSvg}
  <rect x="12" y="184" width="336" height="26" rx="10" fill="#ECFDF5" stroke="#34D399" stroke-width="1.2"/>
  <text x="180" y="200.5" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="${FONT}" font-size="${fitFont(cfg.footerTip, 314, 10.2, 7.4)}" font-weight="800" fill="#065F46">${esc(cfg.footerTip)}</text>
  `;
  return wrapSvg(cfg.titleAr, cfg.badgeAr, body);
}

export function generateAllWhiteboards(outDir: string): string[] {
  fs.mkdirSync(outDir, { recursive: true });

  const svgs: Record<string, string> = {
    // ================= UNIT 1 =================
    // u1-l1: مصر مهد العلم (3 cards)
    'u1-l1-zewail-profile.svg': fourGridSvg({
      titleAr: 'د. أحمد زويل — بطاقة العالِم',
      badgeAr: 'وحدة ١ · نص استماع',
      cells: [
        { head: 'الميلاد والنشأة', detail: 'محافظة البحيرة ١٩٤٦م', color: '#4F46E5', bg: '#EEF2FF' },
        { head: 'جائزة نوبل', detail: 'الكيمياء عام ١٩٩٩م', color: '#059669', bg: '#ECFDF5' },
        { head: 'أشهر مؤلفاته', detail: 'عصر العلم · الزمن · الحضارات', color: '#D97706', bg: '#FFFBEB' },
        { head: 'رسالته للشباب', detail: 'إلهام الأجيال للسباق مع الزمن', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'توفي د. زويل عام ٢٠١٦م وظل فخراً لمصر والعالم',
    }),
    'u1-l1-nobel-isis.svg': annotatedQuoteSvg({
      titleAr: 'ميدالية نوبل وقصة إيزيس',
      badgeAr: 'وحدة ١ · د. أحمد زويل',
      quoteLine1: '«تَظْهَرُ عَلَى المِيدَالِيَةِ إِيزِيسُ تَرْفَعُ الحِجَابَ عَنْ وَجْهِ الطَّبِيعَةِ»',
      tags: [
        { label: 'إيزيس', value: 'رمز الحكمة والعلوم', color: '#4F46E5', bg: '#EEF2FF' },
        { label: 'رفع الحجاب', value: 'العلم يكشف الأسرار', color: '#059669', bg: '#ECFDF5' },
        { label: 'المناسبة', value: 'تسلّم جائزة نوبل', color: '#D97706', bg: '#FFFBEB' },
        { label: 'الأثر', value: 'فخر زويل بحضارة مصر', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'العلاقة في الامتحان: العلم يكشف أسرار الطبيعة الخفية',
    }),
    'u1-l1-egypt-science.svg': threePillarsSvg({
      titleAr: 'ريادة مصر العلمية عبر التاريخ',
      badgeAr: 'وحدة ١ · مصر مهد العلم',
      pillars: [
        { head: 'بزوغ الحضارة', line1: 'منذ ٦٠٠٠ سنة', line2: 'بداية تاريخ العلم', color: '#4F46E5', bg: '#EEF2FF', border: '#A5B4FC' },
        { head: 'التقاويم الفلكية', line1: 'دقة علمية مذهلة', line2: 'سبقت العالم القديم', color: '#059669', bg: '#ECFDF5', border: '#6EE7B7' },
        { head: 'مكانة العلماء', line1: 'تقدير واحترام كبير', line2: 'دفع للتقدم والسباق', color: '#D97706', bg: '#FFFBEB', border: '#FCD34D' },
      ],
      footerTip: 'الفكرة العامة: مصر كانت ولا تزال مهداً للعلم والعلماء',
    }),

    // u1-l2a: البطل أحمد منسي (4 cards)
    'u1-l2a-mansi-birth.svg': fourGridSvg({
      titleAr: 'البطل أحمد منسي — النشأة والتربية',
      badgeAr: 'وحدة ١ · قراءة ص ١٥',
      cells: [
        { head: 'تاريخ الميلاد', detail: '٤ أكتوبر ١٩٧٨م', color: '#4F46E5', bg: '#EEF2FF' },
        { head: 'محل الميلاد', detail: 'بني قريش · منيا القمح · الشرقية', color: '#059669', bg: '#ECFDF5' },
        { head: 'دور الأسرة', detail: 'غرست القيم الدينية وحب الوطن', color: '#D97706', bg: '#FFFBEB' },
        { head: 'المبدأ الذهبي', detail: 'إنساناً قبل أن يكون جندياً', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'الانتماء ليس كلمات تُقال بل مواقف وتضحيات حقيقية',
    }),
    'u1-l2a-mansi-traits.svg': threePillarsSvg({
      titleAr: 'التسلّح بالعلم وصفات القائد',
      badgeAr: 'وحدة ١ · أحمد منسي',
      pillars: [
        { head: 'العلم العسكري', line1: 'الكلية الحربية', line2: 'صاعقة + ماجستير', color: '#4F46E5', bg: '#EEF2FF', border: '#A5B4FC' },
        { head: 'إنسانية القائد', line1: 'تواضع وإخوة', line2: 'لا يأكل قبل جنوده', color: '#059669', bg: '#ECFDF5', border: '#6EE7B7' },
        { head: 'البر والعطاء', line1: 'بارّ بوالديه', line2: 'خير عون للمحتاج', color: '#D97706', bg: '#FFFBEB', border: '#FCD34D' },
      ],
      footerTip: 'القائد الناجح يجمع بين الشجاعة والعلم لخدمة وطنه',
    }),
    'u1-l2a-mansi-battles.svg': twoColSvg({
      titleAr: 'بطولات منسي في سيناء',
      badgeAr: 'وحدة ١ · مواقف البطولة',
      rightTitle: 'تطهير الشيخ زويد',
      rightSub: 'عملية عسكرية ناجحة',
      rightLines: ['القضاء على قيادات إرهابية', 'ضبط أسلحة ومتفجرات', 'حماية أمن سيناء'],
      leftTitle: 'كمين البرث برفح',
      leftSub: '٧ يوليو ٢٠١٧م (٤ ساعات)',
      leftLines: ['هجوم إرهابي غادر', 'صعد سطح المبنى ليشغلهم', 'منح جنوده فرصة للإنقاذ'],
      footerTip: 'استشهد بطلاً وهو يحمي جنوده ووطنه بشجاعة نادرة',
    }),
    'u1-l2a-mansi-vocab.svg': fourGridSvg({
      titleAr: 'مفاتيح مفردات «أسطورة مصرية»',
      badgeAr: 'وحدة ١ · لغويات الامتحان',
      cells: [
        { head: 'تجلّت / اتّسمت', detail: 'تجلّت: ظهرت · اتسمت: اتصفت', color: '#4F46E5', bg: '#EEF2FF' },
        { head: 'خاض / يتسلّح', detail: 'خاض: دخل وشارك (ض: انسحب)', color: '#059669', bg: '#ECFDF5' },
        { head: 'يمنح / غادر', detail: 'يمنح: يعطي · غادر: مفاجئ', color: '#D97706', bg: '#FFFBEB' },
        { head: 'الجموع والمفرد', detail: 'بؤر (بؤرة) · مرمى (مرامي)', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'أهم سؤال في التقييم: «أسفرت عن» معناها «أدّت إلى»',
    }),

    // u1-l2b: اللازم والمتعدي + الهمزة على الألف + السيرة الذاتية (4 cards)
    'u1-l2b-lazim-mutaadi.svg': twoColSvg({
      titleAr: 'الفعل اللازم والفعل المتعدي',
      badgeAr: 'وحدة ١ · نحو ص ٢١',
      rightTitle: 'الفعل اللازم',
      rightSub: 'يكتفي بفاعله فقط',
      rightLines: ['لا يحتاج مفعولاً به', 'نَشَأَ البطلُ في الشرقية', 'زَادَت المشروعاتُ في مصر'],
      leftTitle: 'الفعل المتعدي',
      leftSub: 'يحتاج مفعولاً به',
      leftLines: ['يتعدّى الفاعل لمفعول به', 'جَمَعَ الفلاحُ المحصولَ', 'خَدَمَ العالِمُ بلادَهُ'],
      footerTip: 'حيلة نورا: جرّبي الهاء (جمعَه ✓ متعدٍ) — (نشأَه ✗ لازم)',
    }),
    'u1-l2b-test-trick.svg': pipelineSvg({
      titleAr: 'اختبار ٣ خطوات: لازم ولا متعدٍ؟',
      badgeAr: 'وحدة ١ · مهارة الإعراب',
      steps: [
        { num: '١', head: 'حدّدي الفعل', sub: 'اسألي: مَن فَعَل؟' },
        { num: '٢', head: 'اسألي «ماذا؟»', sub: 'هل فيه إجابة؟' },
        { num: '٣', head: 'اختبار «الهاء»', sub: 'قَبِل «ـه» = متعدٍ' },
      ],
      exampleAr: 'مثال: «ضَبَطَ كمياتٍ» ← ماذا ضبط؟ كميات (مفعول به) ← متعدٍ ✓',
      trapAr: 'خدي بالك: الجار والمجرور (في/على/عن) مش مفعول به!',
    }),
    'u1-l2b-hamza-alif.svg': threePillarsSvg({
      titleAr: 'كتابة الهمزة على الألف (أ / إ)',
      badgeAr: 'وحدة ١ · إملاء ص ٢٣',
      pillars: [
        { head: 'أول الكلمة', line1: 'أَ / أُ فوق الألف', line2: 'إِ تحت الألف', color: '#4F46E5', bg: '#EEF2FF', border: '#A5B4FC' },
        { head: 'وسط الكلمة', line1: 'سَأل · يَسْأل', line2: 'رَأس · مَأمَن', color: '#059669', bg: '#ECFDF5', border: '#6EE7B7' },
        { head: 'آخر الكلمة', line1: 'بعد حرف مفتوح', line2: 'نشَأ · قرَأ · مبدَأ', color: '#D97706', bg: '#FFFBEB', border: '#FCD34D' },
      ],
      footerTip: 'القاعدة الذهبية: الفتحة تكتب الهمزة على ألف، والكسرة أول الكلمة تحت الألف',
    }),
    'u1-l2b-autobio.svg': fourGridSvg({
      titleAr: 'عناصر كتابة السيرة الذاتية',
      badgeAr: 'وحدة ١ · تعبير كتابي ص ٢٥',
      cells: [
        { head: 'ضمير المتكلم', detail: 'أنا · وُلدتُ · نشأتُ · حققتُ', color: '#4F46E5', bg: '#EEF2FF' },
        { head: 'العنوان والمقدمة', detail: 'عنوان جذاب وتعريف سريع بنفسك', color: '#059669', bg: '#ECFDF5' },
        { head: 'الموضوع', detail: 'الميلاد · التعليم · التحديات · الإنجازات', color: '#D97706', bg: '#FFFBEB' },
        { head: 'الخاتمة والطول', detail: 'رسالة وحكمة · من ١٣٠ إلى ١٧٠ كلمة', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'نماذج الكتاب: باقي زكي يوسف (أكتوبر ٧٣) ولطفية النادي (أول طيارة)',
    }),

    // u1-l3a: رسالة إلى المرأة المصرية (3 cards)
    'u1-l3a-woman-nile.svg': threePillarsSvg({
      titleAr: 'طابع وادي النيل في المرأة المصرية',
      badgeAr: 'وحدة ١ · قراءة ص ٢٩',
      pillars: [
        { head: 'من النيل', line1: 'الوفاء والكرم', line2: 'عطاء بلا مقابل', color: '#4F46E5', bg: '#EEF2FF', border: '#A5B4FC' },
        { head: 'من الأرض', line1: 'الخصب والإنتاج', line2: 'عمل وبناء مستمر', color: '#059669', bg: '#ECFDF5', border: '#6EE7B7' },
        { head: 'من الصحراء', line1: 'الصبر والشموخ', line2: 'عزة وإباء وقوة', color: '#D97706', bg: '#FFFBEB', border: '#FCD34D' },
      ],
      footerTip: 'الكاتبة: نعمات أحمد فؤاد (ولدت بمغاغة ١٩٢٤م — كتاب «إلى ابنتي»)',
    }),
    'u1-l3a-woman-strength.svg': annotatedQuoteSvg({
      titleAr: 'قوة الشخصية ومعالم الكفاح',
      badgeAr: 'وحدة ١ · تحليل النص',
      quoteLine1: '«لَمْ تَخْدَعْهَا الأَضْوَاءُ، فَظَلَّتْ سَلِيمَةً نَقِيَّةً كَالمَعْدِنِ الكَرِيمِ»',
      tags: [
        { label: 'علاقة الجملة', value: 'نتيجة لما قبلها', color: '#4F46E5', bg: '#EEF2FF' },
        { label: 'لوّحت الشمس', value: 'سمرة آسرة بالطيبة', color: '#059669', bg: '#ECFDF5' },
        { label: 'عرقت الأرض', value: 'يدان بمعالم الكفاح', color: '#D97706', bg: '#FFFBEB' },
        { label: 'ضوى الجفاف', value: 'شموخ إلهام للفن', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'أعطت أضعاف ما أخذت فكانت أقوى من الفقر والزمن',
    }),
    'u1-l3a-woman-vocab.svg': fourGridSvg({
      titleAr: 'مفردات «رسالة إلى المرأة المصرية»',
      badgeAr: 'وحدة ١ · لغويات مهمة',
      cells: [
        { head: 'آسر / النفيس', detail: 'آسر: جذاب · النفيس: الثمين (ض: الرخيص)', color: '#4F46E5', bg: '#EEF2FF' },
        { head: 'لوّحت / ضوى', detail: 'لوّحت: غيّرت · ضوى: أنحف وأضعف', color: '#059669', bg: '#ECFDF5' },
        { head: 'أُسدي / الشروق', detail: 'أُسدي: أقدّم · الشروق (ض: الغروب)', color: '#D97706', bg: '#FFFBEB' },
        { head: 'الجموع والمفرد', detail: 'كرائم (كريمة) · فطرة (فِطَر) · سنابل (سنبلة)', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'ركّزي على التضاد في الفقرة: «تأخذ ≠ تعطي» و«أعطت ≠ أخذت»',
    }),

    // u1-l3b: المجرد والمزيد (4 cards)
    'u1-l3b-root-key.svg': pipelineSvg({
      titleAr: 'المفتاح الذهبي للمجرد والمزيد',
      badgeAr: 'وحدة ١ · نحو ص ٣٣',
      steps: [
        { num: '١', head: 'الماضي مع «هو»', sub: 'يخدمون ← خدم' },
        { num: '٢', head: 'احذفي الزوائد', sub: 'أنيت · ت · الضمائر' },
        { num: '٣', head: 'عدّي الحروف', sub: 'أصلية ولا زائدة؟' },
      ],
      exampleAr: 'مثال: «خَدَمَتْ» ← مع «هو»: خَدَمَ (٣ حروف أصلية) ← مجرد ثلاثي ✓',
      trapAr: 'فخ الامتحان: حروف «أنيت» وتاء التأنيث والضمائر مش من أحرف الزيادة!',
    }),
    'u1-l3b-mujarrad.svg': twoColSvg({
      titleAr: 'أنواع الفعل المجرد',
      badgeAr: 'وحدة ١ · كل حروفه أصلية',
      rightTitle: 'مجرد ثلاثي (٣ حروف)',
      rightSub: 'الأكثر شيوعاً في اللغة',
      rightLines: ['جَمَعَ · خَدَمَ · شَرَحَ', 'حَصَلَ · عَمِلَ · نَالَ', 'لا يُحذف منه حرف'],
      leftTitle: 'مجرد رباعي (٤ حروف)',
      leftSub: '٤ حروف أصلية ثابتة',
      leftLines: ['زَلْزَلَ · دَحْرَجَ', 'طَمْأَنَ · زَخْرَفَ', 'حذف أي حرف يفسد المعنى'],
      footerTip: 'أشهر أمثلة التقييم: شَرَحَ، حَصَلَ، عَمِلَ (مجرد ثلاثي)',
    }),
    'u1-l3b-mazid.svg': threePillarsSvg({
      titleAr: 'الفعل المزيد الثلاثي وأحرف الزيادة',
      badgeAr: 'وحدة ١ · ١ أو ٢ أو ٣ حروف',
      pillars: [
        { head: 'مزيد بحرف', line1: 'أدرك (أ) · علّم (ـّ)', line2: 'شارك (ا)', color: '#4F46E5', bg: '#EEF2FF', border: '#A5B4FC' },
        { head: 'مزيد بحرفين', line1: 'انطلق (ا،ن) · انتقل (ا،ت)', line2: 'تقدّم (ت،ـّ) · تسامى', color: '#059669', bg: '#ECFDF5', border: '#6EE7B7' },
        { head: 'مزيد بـ ٣ حروف', line1: 'استخرج · استطاع', line2: 'الزيادة: (أ، س، ت)', color: '#E11D48', bg: '#FFF1F2', border: '#FDA4AF' },
      ],
      footerTip: 'المزيد الرباعي: بحرف (تزلزل) أو بحرفين (اطمأنّ)',
    }),
    'u1-l3b-lutfiya-hamza.svg': twoColSvg({
      titleAr: 'تطبيقات: لطفية النادي + الهمزة',
      badgeAr: 'وحدة ١ · تقييمات ص ٢٠–٢٣',
      rightTitle: 'سيرة لطفية النادي',
      rightSub: 'أول طيارة مصرية ١٩٣٣م',
      rightLines: ['ولدت بالقاهرة ١٩٠٧م', 'تدربت ٦٧ يوماً فقط', 'قادت طائرة بين القاهرة وإسكندرية'],
      leftTitle: 'تدريب الهمزة على الألف',
      leftSub: 'سبب الرسم بدقة',
      leftLines: ['أقام / أدرك: أول الكلمة مفتوحة', 'إن / إنجازات: أول الكلمة مكسورة', 'مسألة: مفتوحة بعد ساكن'],
      footerTip: '«سجّلت» مزيد بالتضعيف (حرف واحد) — انتبهي للشدّة!',
    }),

    // u1-l4: نص وجه الوطن + التشبيه (4 cards)
    'u1-l4-poem-1-4.svg': annotatedQuoteSvg({
      titleAr: 'وجه الوطن (الأبيات ١–٤) — فاروق جويدة',
      badgeAr: 'وحدة ١ · نص شعري ص ٤٠',
      quoteLine1: 'رَسَمْنَا عَلَى القَلْبِ وَجْهَ الوَطَنْ .. نَخِيلًا وَنِيلًا وَشَعْبًا أَصِيلَا',
      quoteLine2: 'عَلَى كُلِّ أَرْضٍ تَرَكْنَا عَلَامَةْ .. قِلَاعًا مِنَ النُّورِ تَحْمِي الكَرَامَةْ',
      tags: [
        { label: 'صُنّاك', value: 'حفظناك (ض: ضيّعناك)', color: '#4F46E5', bg: '#EEF2FF' },
        { label: 'الكنانة', value: 'مصر (ج: الكنائن)', color: '#059669', bg: '#ECFDF5' },
        { label: 'رسمنا على القلب', value: 'تصوير للحب العميق', color: '#D97706', bg: '#FFFBEB' },
        { label: 'قلاعاً من النور', value: 'تعبير عن الحضارة والعلم', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'الأبيات ١–٤ تتحدث عن حب الوطن وارتباط مصر بعروبتها',
    }),
    'u1-l4-poem-5-8.svg': annotatedQuoteSvg({
      titleAr: 'وجه الوطن (الأبيات ٥–٨) — النيل والنصر',
      badgeAr: 'وحدة ١ · نص شعري ص ٤١',
      quoteLine1: 'وَتَنْسَابُ يَا نِيلُ حُرًّا طَلِيقَا .. لِتَحْكِي ضِفَافُكَ مَعْنَى النِّضَالْ',
      quoteLine2: 'يَدُ اللَّهِ يَا مِصْرُ تَرْعَى سَمَاكِ .. وَفِي سَاحَةِ الحَقِّ يَعْلُو نِدَاكِ',
      tags: [
        { label: 'تنساب', value: 'تجري بسهولة', color: '#4F46E5', bg: '#EEF2FF' },
        { label: 'طليقاً', value: 'حراً (ض: مقيّداً)', color: '#059669', bg: '#ECFDF5' },
        { label: 'لتحكي ضفافك', value: 'شبه الضفاف بإنسان يحكي', color: '#D97706', bg: '#FFFBEB' },
        { label: 'ترعى / الدهر', value: 'تحفظ / الزمن (ج: الدهور)', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'مصر محفوظة بعناية الله وبصدق قلوب شعبها وعزم جيشها',
    }),
    'u1-l4-tashbih-4.svg': annotatedQuoteSvg({
      titleAr: 'التشبيه وأركانه الأربعة',
      badgeAr: 'وحدة ١ · تذوق جمالي ص ٤٥',
      quoteLine1: '«الجُنْدِيُّ شُجَاعٌ كَالأَسَدِ»',
      quoteLine2: '«تَبْقَى مَدَى الدَّهْرِ حِصْنًا عَرِيقًا» (تشبيه بليغ)',
      tags: [
        { label: '١. المشبّه', value: 'الجندي (ركن أساسي)', color: '#4F46E5', bg: '#EEF2FF' },
        { label: '٢. المشبّه به', value: 'الأسد (ركن أساسي)', color: '#059669', bg: '#ECFDF5' },
        { label: '٣. أداة التشبيه', value: 'الكاف / مثل / كأن', color: '#D97706', bg: '#FFFBEB' },
        { label: '٤. وجه الشبه', value: 'الشجاعة (الصفة المشتركة)', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'المشبّه والمشبّه به ركنان أساسيان لا يُحذفان في التشبيه',
    }),
    'u1-l4-beauty-spots.svg': twoColSvg({
      titleAr: 'مواطن الجمال الذهبية في «وجه الوطن»',
      badgeAr: 'وحدة ١ · ليلة الامتحان',
      rightTitle: 'التشبيهات في النص',
      rightSub: 'صوّر الشاعر بوضوح',
      rightLines: ['تبقى حصناً عريقاً (الوطن كالحصن)', 'قلاعاً من النور (الإبداع كالقلاع)', 'يا مصر أنتِ لنا أم (مصر كالأم)'],
      leftTitle: 'التعبيرات الجميلة',
      leftSub: 'النداء والتشخيص',
      leftLines: ['يا مصر / يا نيل: نداء للتعظيم', 'لتحكي ضفافك: تشخيص للضفاف', 'يد الله ترعى: حفظ ورعاية إلهية'],
      footerTip: 'أثر التشبيه في المعنى: يوضّح الفكرة ويقوّي المشاعر الوطنية',
    }),

    // ================= UNIT 2 (BATCH 1 READY) =================
    // u2-l1: المتحف المصري الكبير (3 cards)
    'u2-l1-gem-vision.svg': threePillarsSvg({
      titleAr: 'المتحف المصري الكبير — رؤية وطنية',
      badgeAr: 'وحدة ٢ · نص استماع ص ٥١',
      pillars: [
        { head: 'ربط الزمن', line1: 'الحاضر بالماضي', line2: 'أساس لبناء المستقبل', color: '#4F46E5', bg: '#EEF2FF', border: '#A5B4FC' },
        { head: 'قيمة سياحية', line1: 'جذب ملايين الزوار', line2: 'دعم الاقتصاد الوطني', color: '#059669', bg: '#ECFDF5', border: '#6EE7B7' },
        { head: 'رسالة ثقافية', line1: 'صرح حضاري عالمي', line2: 'أكبر متحف لآثار مصر', color: '#D97706', bg: '#FFFBEB', border: '#FCD34D' },
      ],
      footerTip: 'تاريخنا ليس مجرد ذكريات بل أساس قوي نصنع به مستقبلنا',
    }),
    'u2-l1-gem-triangle.svg': twoColSvg({
      titleAr: 'التصميم المثلث والبرامج التعليمية',
      badgeAr: 'وحدة ٢ · المتحف المصري الكبير',
      rightTitle: 'التصميم المعماري',
      rightSub: 'إبداع هندسي مصري',
      rightLines: ['واجهة مثلثة الأشكال', 'ترمز لأهرامات الجيزة', 'موقع فريد يطل على الأهرام'],
      leftTitle: 'البرامج التفاعلية',
      leftSub: 'للشباب والأطفال',
      leftLines: ['تكنولوجيا عرض حديثة', 'أنشطة تعليمية وتفاعلية', 'تعميق الانتماء والوعي'],
      footerTip: 'المتحف يجمع بين عراقة الأهرامات وتكنولوجيا المستقبل',
    }),
    'u2-l1-gem-credibility.svg': pipelineSvg({
      titleAr: 'مهارة الاستماع والمصداقية',
      badgeAr: 'وحدة ٢ · استيعاب المسموع',
      steps: [
        { num: '١', head: 'الإنصات الجيد', sub: 'تحديد الفكرة العامة' },
        { num: '٢', head: 'المصداقية', sub: 'التحقق من المعلومات' },
        { num: '٣', head: 'نقل المعرفة', sub: 'بأمانة ودقة ووضوح' },
      ],
      exampleAr: 'المصداقية في نقل المعلومات تحمي تاريخنا وتبني ثقة العالم فينا',
      trapAr: 'انتبهي: لا ننقل أي معلومة تاريخية قبل التأكد من مصدرها الموثوق!',
    }),

    // u2-l2a: أشياء صنعت مني كاتباً (العقاد) + الخبري والإنشائي (4 cards)
    'u2-l2a-aqqad-profile.svg': fourGridSvg({
      titleAr: 'عباس محمود العقاد — «أشياء صنعت مني كاتباً»',
      badgeAr: 'وحدة ٢ · قراءة ص ٥٥',
      cells: [
        { head: 'الميلاد والوفاة', detail: 'وُلد بأسوان ١٨٨٩م · توفي ١٩٦٤م', color: '#4F46E5', bg: '#EEF2FF' },
        { head: 'مصدر النص', detail: 'من كتابه الشهير «أنا»', color: '#059669', bg: '#ECFDF5' },
        { head: 'شغف القراءة', detail: 'كان يشتري الكتب بمصروفه القليل', color: '#D97706', bg: '#FFFBEB' },
        { head: 'الأثر', detail: 'صار من أعظم كُتّاب ومفكري مصر', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'موهبة العقاد بدأت من الطفولة بالمثابرة وحب القراءة',
    }),
    'u2-l2a-success-pillars.svg': threePillarsSvg({
      titleAr: 'أركان النجاح الثلاثة عند العقاد',
      badgeAr: 'وحدة ٢ · وصفة التميز',
      pillars: [
        { head: '١. التشجيع', line1: 'كلمة صادقة تُلهم', line2: 'تشعل الثقة بالنفس', color: '#4F46E5', bg: '#EEF2FF', border: '#A5B4FC' },
        { head: '٢. الظروف المساعدة', line1: 'البيئة والكتب', line2: 'فرص للتعلم والنمو', color: '#059669', bg: '#ECFDF5', border: '#6EE7B7' },
        { head: '٣. الرغبة والمثابرة', line1: 'الإرادة الداخلية', line2: 'اجتهاد لا يستسلم', color: '#E11D48', bg: '#FFF1F2', border: '#FDA4AF' },
      ],
      footerTip: 'الركن الأهم: الرغبة الكامنة والمثابرة المستمرة مهما كانت الصعاب',
    }),
    'u2-l2a-imam-abduh.svg': annotatedQuoteSvg({
      titleAr: 'زيارة الإمام محمد عبده لمدرسة أسوان',
      badgeAr: 'وحدة ٢ · نقطة التحول',
      quoteLine1: '«مَا أَجْدَرَ هَذَا أَنْ يَكُونَ كَاتِبًا بَعْدُ!»',
      quoteLine2: 'شهادة الإمام محمد عبده في كراسة العقاد التلميذ',
      tags: [
        { label: 'دور المعلم', value: 'أستاذ العربية قدّم كراسته', color: '#4F46E5', bg: '#EEF2FF' },
        { label: 'أسلوب المقولة', value: 'أسلوب تعجب (إنشائي)', color: '#059669', bg: '#ECFDF5' },
        { label: 'معنى أجدر', value: 'أحقّ وأولى', color: '#D97706', bg: '#FFFBEB' },
        { label: 'الأثر النفسي', value: 'أعطت العقاد ثقة وطموحاً', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'كلمة تشجيع واحدة في الوقت الصح قد تصنع كاتباً عظيماً',
    }),
    'u2-l2a-khabari-inshai.svg': twoColSvg({
      titleAr: 'الأسلوب الخبري والأسلوب الإنشائي',
      badgeAr: 'وحدة ٢ · تذوق جمالي ص ٥٩',
      rightTitle: 'الأسلوب الخبري',
      rightSub: 'يحتمل الصدق أو الكذب',
      rightLines: ['يعرض معلومة أو حقيقة', 'وُلد العقاد في أسوان', 'غرضه: التقرير والتوكيد'],
      leftTitle: 'الأسلوب الإنشائي',
      leftSub: 'طلب أو شعور (لا يُكذَّب)',
      leftLines: ['أمر · نهي · استفهام', 'نداء · تعجب (ما أجدر!)', 'غرضه: جذب الانتباه والإثارة'],
      footerTip: 'حيلة نورا: لو الجملة فيها (؟ أو ! أو يا أو افعل/لا تفعل) ← إنشائي فوراً!',
    }),

    // u2-l2b: أنواع الفعل الصحيح + الهمزة على الواو + السيرة الغيرية (4 cards)
    'u2-l2b-sahih-types.svg': threePillarsSvg({
      titleAr: 'أنواع الفعل الصحيح (بدون ا · و · ي)',
      badgeAr: 'وحدة ٢ · نحو ص ٦١',
      pillars: [
        { head: '١. سالم', line1: 'بلا همزة أو تضعيف', line2: 'صَنَعَ · كَتَبَ · جَهِلَ', color: '#059669', bg: '#ECFDF5', border: '#6EE7B7' },
        { head: '٢. مهموز', line1: 'أحد أصوله همزة', line2: 'أَمَرَ · سَأَلَ · نَشَأَ', color: '#4F46E5', bg: '#EEF2FF', border: '#A5B4FC' },
        { head: '٣. مضعّف', line1: 'ثلاثي: مَدَّ · حَبَّ', line2: 'رباعي: زَلْزَلَ · وَسْوَسَ', color: '#D97706', bg: '#FFFBEB', border: '#FCD34D' },
      ],
      footerTip: 'أول خطوة دايماً: رجّعي الفعل للماضي مع «هو» قبل ما تحكمي!',
    }),
    'u2-l2b-sahih-trap.svg': pipelineSvg({
      titleAr: 'إزاي تتأكدي إن الفعل صحيح؟',
      badgeAr: 'وحدة ٢ · منع فخ الامتحان',
      steps: [
        { num: '١', head: 'الماضي مع هو', sub: 'يقرؤون ← قَرَأَ' },
        { num: '٢', head: 'تأكدي من العلة', sub: 'مافيش ا / و / ي؟' },
        { num: '٣', head: 'حدّدي النوع', sub: 'مهموز / مضعف / سالم' },
      ],
      exampleAr: '«يَكْتُبُونَ» ← كَتَبَ (سالم) · «يَأْخُذُ» ← أَخَذَ (مهموز) · «يَمُدُّ» ← مَدَّ (مضعّف)',
      trapAr: 'فخ شهير: «أَكْرَمَ» أصله «كَرُمَ» (سالم) — الهمزة هنا زائدة مش أصلية!',
    }),
    'u2-l2b-hamza-waw.svg': twoColSvg({
      titleAr: 'كتابة الهمزة على الواو (ؤ)',
      badgeAr: 'وحدة ٢ · إملاء ص ٦٣',
      rightTitle: 'في وسط الكلمة',
      rightSub: 'الضمة أقوى من الفتحة والسكون',
      rightLines: ['ساكنة بعد ضم: مُؤْمِن · يُؤْثِر', 'مفتوحة بعد ضم: فُؤَاد · سُؤَال', 'مضمومة بعد فتح/سكون: مَسْؤُول'],
      leftTitle: 'في آخر الكلمة',
      leftSub: 'متطرفة بعد حرف مضموم',
      leftLines: ['يَجْرُؤ · تَبَاطُؤ', 'لُؤْلُؤ · تَكَافُؤ', 'تُكتب على واو لأن قبلها ضمة'],
      footerTip: 'المعادلة السحرية: ضمة + (فتحة أو سكون أو ضمة) دون كسرة = همزة على واو (ؤ)!',
    }),
    'u2-l2b-biography.svg': twoColSvg({
      titleAr: 'السيرة الغيرية vs السيرة الذاتية',
      badgeAr: 'وحدة ٢ · تعبير كتابي ص ٦٥',
      rightTitle: 'السيرة الغيرية',
      rightSub: 'تكتبها عن شخصية أخرى',
      rightLines: ['ضمير الغائب (هو / هي)', 'نموذج: مصطفى صادق الرافعي', 'وُلد ١٨٨٠م · ألف وحي القلم'],
      leftTitle: 'السيرة الذاتية',
      leftSub: 'يكتبها الشخص عن نفسه',
      leftLines: ['ضمير المتكلم (أنا / وُلدتُ)', 'نموذج: لطفية النادي', 'نفس العناصر: مقدمة · موضوع · خاتمة'],
      footerTip: 'الرافعي تحدّى الصمم ولم يكمل بعد الابتدائية وترك أعظم الكتب الأدبية',
    }),

    // u2-l3a: بطولات مصرية (3 cards)
    'u2-l3a-salah.svg': fourGridSvg({
      titleAr: 'محمد صلاح — الإصرار والإيثار',
      badgeAr: 'وحدة ٢ · بطولات مصرية ص ٦٩',
      cells: [
        { head: 'البداية والنشأة', detail: 'قرية نجريج بمحافظة الغربية', color: '#4F46E5', bg: '#EEF2FF' },
        { head: 'إنجاز المنتخب', detail: 'التأهل لكأس العالم ٢٠١٨م', color: '#059669', bg: '#ECFDF5' },
        { head: 'إنجاز الأندية', detail: 'دوري الأبطال والدوري الإنجليزي ٢٠١٩م', color: '#D97706', bg: '#FFFBEB' },
        { head: 'القيم الملهمة', detail: 'التفوق · الإيثار · التواضع · خدمة بلده', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'الحلم الكبير يبدأ من قرية بسيطة بالعمل الجاد والانضباط',
    }),
    'u2-l3a-farag-elgendy.svg': twoColSvg({
      titleAr: 'علي فرج وأحمد الجندي — بطلان عالميان',
      badgeAr: 'وحدة ٢ · قراءة ص ٧٠',
      rightTitle: 'علي فرج (الإسكواش)',
      rightSub: 'بطل العالم ٢٠٢٤م',
      rightLines: ['جمع بين الرياضة والهندسة', 'تخرّج في كلية الهندسة', 'سرّه: ترتيب الأولويات وتنظيم الوقت'],
      leftTitle: 'أحمد الجندي (الخماسي)',
      leftSub: 'ذهبية أولمبياد باريس ٢٠٢٤م',
      leftLines: ['الخماسي الحديث: ٥ رياضات', 'مبارزة · سباحة · خيل · رماية · جري', 'صبر وتدريب متنوع وشامل'],
      footerTip: 'الرياضة والتفوق الدراسي يمشيان معاً بتنظيم الوقت',
    }),
    'u2-l3a-values-summary.svg': threePillarsSvg({
      titleAr: 'المشترك بين أبطال مصر الثلاثة',
      badgeAr: 'وحدة ٢ · خلاصة القيم',
      pillars: [
        { head: 'الانضباط', line1: 'تنظيم الوقت', line2: 'توازن العلم والرياضة', color: '#4F46E5', bg: '#EEF2FF', border: '#A5B4FC' },
        { head: 'المثابرة', line1: 'تجاوز الصعاب', line2: 'استمرار التدريب', color: '#059669', bg: '#ECFDF5', border: '#6EE7B7' },
        { head: 'حب الوطن', line1: 'رفع علم مصر', line2: 'قدوة للأجيال القادمة', color: '#E11D48', bg: '#FFF1F2', border: '#FDA4AF' },
      ],
      footerTip: 'البطولة الحقيقية تجمع بين الإنجاز العالمي والأخلاق الرفيعة',
    }),

    // ================= VISUAL OFFICIAL EXAM WHITEBOARDS =================
    'exam1-grammar-map.svg': examMapSvg({
      titleAr: 'خريطة النحو والإملاء — تقييم الوحدة ١',
      badgeAr: 'تقييم رسمي · الوحدة الأولى',
      centerLabel: 'تحليل الجملة والكلمة (الوحدة ١)',
      nodes: [
        { num: '١', label: 'اللازم والمتعدي', sub: 'يقبل «ـه» أم يكتفي بفاعله؟', color: '#4F46E5' },
        { num: '٢', label: 'المجرد والمزيد', sub: 'الماضي المفرد مع «هو»', color: '#059669' },
        { num: '٣', label: 'الهمزة على الألف', sub: 'أَ / أُ فوق · إِ تحت', color: '#D97706' },
      ],
      footerTip: 'تأمّلي الخريطة جيداً ثم أجيبي عن السؤال بدقة',
    }),
    'exam2-sahih-map.svg': examMapSvg({
      titleAr: 'خريطة الفعل الصحيح والهمزة — تقييم الوحدة ٢',
      badgeAr: 'تقييم رسمي · الوحدة الثانية',
      centerLabel: 'الفعل الصحيح (خالٍ من ا · و · ي)',
      nodes: [
        { num: '١', label: 'سالم', sub: 'مثل: صنع · كتب', color: '#059669' },
        { num: '٢', label: 'مهموز', sub: 'مثل: سأل · أخذ · قرأ', color: '#4F46E5' },
        { num: '٣', label: 'مضعّف', sub: 'مثل: مدّ · زلزل', color: '#D97706' },
      ],
      footerTip: 'استعيني بالخريطة لتصنيف الأفعال والهمزة على الواو بدقة',
    }),

    // ================= BATCH 2: UNIT 2 REMAINDER (8 WHITEBOARDS) =================
    'u2-l3b-mutal-types.svg': threePillarsSvg({
      titleAr: 'أنواع الفعل المعتل (فيه ا · و · ي)',
      badgeAr: 'وحدة ٢ · نحو ص ٧٤',
      pillars: [
        { head: '١. مثال', line1: 'أوله حرف علة', line2: 'وَجَدَ · وَعَدَ · وَقَفَ', color: '#059669', bg: '#ECFDF5', border: '#6EE7B7' },
        { head: '٢. أجوف', line1: 'وسطه حرف علة', line2: 'قَالَ · نَالَ · صَانَ', color: '#4F46E5', bg: '#EEF2FF', border: '#A5B4FC' },
        { head: '٣. ناقص', line1: 'آخره حرف علة', line2: 'سَعَى · رَضِيَ · بَنَى', color: '#E11D48', bg: '#FFF1F2', border: '#FDA4AF' },
      ],
      footerTip: 'احفظي مكان حرف العلة في الماضي مع «هو»: أول = مثال · نص = أجوف · آخر = ناقص!',
    }),
    'u2-l3b-mutal-traps.svg': pipelineSvg({
      titleAr: 'فخوخ الامتحان في الفعل المعتل',
      badgeAr: 'وحدة ٢ · نحو ص ٧٥',
      steps: [
        { num: '١', head: 'هاتي الماضي', sub: 'اسْعَ ← سَعَى' },
        { num: '٢', head: 'شيلي الضمير', sub: 'رَضِيَتْ ← رَضِيَ' },
        { num: '٣', head: 'احكمي بدقة', sub: 'اتَّفَقَ ← وَفَقَ (مثال)' },
      ],
      exampleAr: '«صُنْ» ← صَانَ (أجوف) · «احْمُوا» ← حَمَى (ناقص) · «اتَّفَقَ» ← وَفَقَ (مثال!)',
      trapAr: 'انتبهي: «رَضِيَتْ» ناقص مش أجوف · و«اسْعَ» ناقص مش مهموز!',
    }),
    'u2-l3b-hamza-waw-apps.svg': fourGridSvg({
      titleAr: 'تطبيقات وتصويب الهمزة على الواو',
      badgeAr: 'وحدة ٢ · إملاء ص ٧٦',
      cells: [
        { head: 'ضمة بعد فتح/مد', detail: 'هَؤُلاء · التَّفَاؤُل · يَؤُمّ', color: '#4F46E5', bg: '#EEF2FF' },
        { head: 'سكون بعد ضم', detail: 'يُؤْمِن · رُؤْيَة · يُؤْخَذ · لُؤْلُؤ', color: '#059669', bg: '#ECFDF5' },
        { head: 'فتحة بعد ضم', detail: 'تُؤَلِّمُه · يُؤَرِّق · سُؤَال · فُؤَاد', color: '#D97706', bg: '#FFFBEB' },
        { head: 'تصويب الأخطاء', detail: 'تألمه ← تُؤلمه · لتأمن ← لِتُؤمِن', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'تذكّري: لو شفتي ضمة من غير كسرة = الهمزة تقعد على واو (ؤ) فوراً!',
    }),
    'u2-l3b-bio-models.svg': fourGridSvg({
      titleAr: 'نماذج السيرة الغيرية في الوحدة ٢',
      badgeAr: 'وحدة ٢ · تعبير كتابي ص ٧٨',
      cells: [
        { head: 'طه حسين', detail: 'عميد الأدب العربي · كتاب الأيام (١٨٨٩–١٩٧٣)', color: '#4F46E5', bg: '#EEF2FF' },
        { head: 'أم كلثوم', detail: 'كوكب الشرق · طماي الزهايرة (١٨٩٨–١٩٧٥)', color: '#059669', bg: '#ECFDF5' },
        { head: 'محمد علي رشوان', detail: 'أولمبياد ١٩٨٤ · جائزة اللعب النظيف', color: '#D97706', bg: '#FFFBEB' },
        { head: 'مصطفى مشرفة', detail: 'أينشتاين العرب · عالم الفيزياء والنسبية', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'السيرة الغيرية = ضمير الغائب (هو/هي) + مولد ونشأة + إنجازات + تحديات + درس مستفاد',
    }),
    'u2-l4-shabab-verses.svg': annotatedQuoteSvg({
      titleAr: 'شباب اليوم.. صُنّاع الغد (إبراهيم ناجي)',
      badgeAr: 'وحدة ٢ · نص شعري ص ٨٢',
      quoteLine1: 'أَجَلْ، إِنَّ ذَا يَوْمٌ لِمَنْ يَفْتَدِي مِصْرَا ۞ فَمِصْرُ هِيَ المِحْرَابُ وَالجَنَّةُ الكُبْرَى',
      quoteLine2: 'حَلَفْنَا نُوَلِّي وَجْهَنَا شَطْرَ حُبِّهَا ۞ وَنُنْفِدُ فِيهِ الصَّبْرَ وَالجُهْدَ وَالعُمْرَا',
      tags: [
        { label: 'المحراب والجنة', value: 'تشبيه للقداسة والخيرات', color: '#4F46E5', bg: '#EEF2FF' },
        { label: 'علاقة الشطر الثاني', value: 'تعليل لما قبله', color: '#059669', bg: '#ECFDF5' },
        { label: 'شطر / ننفد', value: 'نحو / نبذل ونفني', color: '#D97706', bg: '#FFFBEB' },
        { label: 'حلفنا نولي وجهنا', value: 'يدل على الإخلاص للوطن', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'إبراهيم ناجي: طبيب وشاعر مصري (١٨٩٨–١٩٥٣) · من دواوينه: وراء الغمام والطائر الجريح',
    }),
    'u2-l4-shabab-glory.svg': annotatedQuoteSvg({
      titleAr: 'عزيمة الشباب ونشاطهم (الأبيات ٣–٦)',
      badgeAr: 'وحدة ٢ · نص شعري ص ٨٢',
      quoteLine1: 'تَعَالَوْا نَقُلْ لِلصَّعْبِ أَهْلًا؛ فَإِنَّنَا ۞ شَبَابٌ أَلِفْنَا الصَّعْبَ وَالمَطْلَبَ الوَعْرَا',
      quoteLine2: 'بَكَرْنَا بُكُورَ الطَّيْرِ نَسْتَقْبِلُ الفَجْرَا ۞ وَمَنْ يَغْتَدِي لِلنَّصْرِ يَنْتَزِعِ النَّصْرَا',
      tags: [
        { label: 'نقل للصعب أهلاً', value: 'تصوير الصعب بضيف يُرحّب به', color: '#4F46E5', bg: '#EEF2FF' },
        { label: 'بكرنا بكور الطير', value: 'يدل على النشاط واليقظة', color: '#059669', bg: '#ECFDF5' },
        { label: 'نامت × بكرنا', value: 'تضاد يوضح المعنى ويؤكده', color: '#D97706', bg: '#FFFBEB' },
        { label: 'نستقبل الفجرا', value: 'تصوير الفجر بضيف لحب العمل', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'الشباب يواجه الصعاب بشجاعة ويستيقظ مبكراً كالطير لينتزع النصر والمجد!',
    }),
    'u2-l4-shabab-beauty.svg': fourGridSvg({
      titleAr: 'مفردات ومواطن جمال «شباب اليوم»',
      badgeAr: 'وحدة ٢ · مفردات ص ٨٣',
      cells: [
        { head: 'شباب النيل', detail: 'نداء للتعظيم · حُذفت الأداة للقرب', color: '#4F46E5', bg: '#EEF2FF' },
        { head: 'الوعر × السهل', detail: 'الوعر: الصعب · ألفنا: اعتدنا', color: '#059669', bg: '#ECFDF5' },
        { head: 'حومة المجد', detail: 'حومة: ساحة وميدان (ج: حومات)', color: '#D97706', bg: '#FFFBEB' },
        { head: 'أجل / يغتدي', detail: 'أجل: نعم (ض: لا) · يغتدي: يبكّر', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'تذكّري حذف أداة النداء في «شباب النيل» = يدل على قرب الشباب من قلب الشاعر',
    }),
    'u2-l4-sensory-images.svg': fourGridSvg({
      titleAr: 'الصور الحسية الخمس (التذوق الجمالي)',
      badgeAr: 'وحدة ٢ · بلاغة ص ٨٥',
      cells: [
        { head: '١. بصرية (النظر)', detail: 'أشرقت الشمس · لمعان النجوم', color: '#4F46E5', bg: '#EEF2FF' },
        { head: '٢. سمعية (الأذن)', detail: 'زقزقة العصافير · حفيف الشجر', color: '#059669', bg: '#ECFDF5' },
        { head: '٣. شمّية (الأنف)', detail: 'رائحة الزهور · عبير الطعام', color: '#D97706', bg: '#FFFBEB' },
        { head: '٤ و٥. لمسية وذوقية', detail: 'برودة الماء / حلاوة التوت اللذيذ', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'اسألي نفسك: بأي حاسة أدركتُ الصورة؟ عين=بصرية · أذن=سمعية · أنف=شمية · يد=لمسية · لسان=ذوقية',
    }),

    // ================= BATCH 2: UNIT 3 (22 WHITEBOARDS) =================
    'u3-l1-amer-box.svg': threePillarsSvg({
      titleAr: 'صندوق الأستاذ عامر — دروس من الحياة',
      badgeAr: 'وحدة ٣ · استماع ص ٩٣ و١٣٤',
      pillars: [
        { head: '١. كريم', line1: 'زميله وقع وتبعثرت كتبه', line2: 'ساعده ورفض السخرية', color: '#4F46E5', bg: '#EEF2FF', border: '#A5B4FC' },
        { head: '٢. مريم', line1: 'أختها كسرت غرضها خطأً', line2: 'سامحتها وشرحت بهدوء', color: '#059669', bg: '#ECFDF5', border: '#6EE7B7' },
        { head: '٣. مصطفى', line1: 'رجل مسن يحمل أشياء ثقيلة', line2: 'أعانه فوراً دون أن يطلب', color: '#D97706', bg: '#FFFBEB', border: '#FCD34D' },
      ],
      footerTip: '«الكلمات التي نكتبها جميلة، لكن الأجمل أن نعيشها في حياتنا» — الأستاذ عامر',
    }),
    'u3-l1-life-values.svg': fourGridSvg({
      titleAr: 'حِكم الأستاذ عامر وقصة يوسف والطفل',
      badgeAr: 'وحدة ٣ · قيم إنسانية ص ١٣٤–١٣٥',
      cells: [
        { head: 'قلب كريم الطيب', detail: 'الضحك والسخرية من الآخرين لا يليق', color: '#4F46E5', bg: '#EEF2FF' },
        { head: 'حكمة التسامح (مريم)', detail: 'مَن يسامح يكسب القلوب قبل المواقف', color: '#059669', bg: '#ECFDF5' },
        { head: 'المبادرة (مصطفى)', detail: 'من يعين غيره بلا طلب صاحب خلق نبيل', color: '#D97706', bg: '#FFFBEB' },
        { head: 'قصة يوسف (المتحرر)', detail: 'ساعد الطفل التائه لقسم الشرطة وطمأنه', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'ترك الأستاذ عامر الصندوق مفتوحاً ليبقى درس الحياة في القلوب لا الكراسات فقط!',
    }),
    'u3-l1-listening-recap.svg': pipelineSvg({
      titleAr: 'خريطة إجابة نص الاستماع في الامتحان',
      badgeAr: 'وحدة ٣ · مهارة الاستماع',
      steps: [
        { num: '١', head: 'الفكرة العامة', sub: 'الأخلاق بالفعل لا القول' },
        { num: '٢', head: 'الشخصيات', sub: 'عامر · كريم · مريم · مصطفى' },
        { num: '٣', head: 'القيم العملية', sub: 'التعاون · التسامح · الرحمة' },
      ],
      exampleAr: 'لماذا ترك الأستاذ الصندوق مفتوحاً؟ ليبقى درس الحياة مفتوحاً في قلوب الطلاب كل يوم',
      trapAr: 'انتبهي: لا تخلطي بين موقف مريم (التسامح مع أختها) وموقف كريم (مساعدة زميله)!',
    }),
    'u3-l2a-nafis-circulation.svg': pipelineSvg({
      titleAr: 'ابن النفيس — مكتشف الدورة الدموية الصغرى',
      badgeAr: 'وحدة ٣ · قراءة ص ٩٨',
      steps: [
        { num: '١', head: 'القلب', sub: 'يضخ الدم نحو الرئتين' },
        { num: '٢', head: 'الرئتان', sub: 'يتنقّى الدم فيهما بالأكسجين' },
        { num: '٣', head: 'العودة للقلب', sub: 'يرجع الدم نقياً للجسم' },
      ],
      exampleAr: 'خالف «جالينوس» بجرأة علمية ووصف الدورة الدموية الصغرى قبل الغرب بقرون!',
      trapAr: 'كان باحثاً ناقداً لا يقبل أي فكرة علمية إلا بعد «التمحيص» (التدقيق والتجربة)',
    }),
    'u3-l2a-nafis-bimaristan.svg': twoColSvg({
      titleAr: 'ابن النفيس: علم يضيء ورحمة تداوي',
      badgeAr: 'وحدة ٣ · قراءة ص ٩٨',
      rightTitle: 'العالِم الموسوعي',
      rightSub: 'وُلد في دمشق',
      rightLines: ['جمع الطب والفلسفة والفقه', 'باحث ناقد لا يقلّد بلا دليل', 'الطبيب يجمع: العقل والعلم والرحمة'],
      leftTitle: 'الإنسان الرحيم',
      leftSub: 'البيمارستان الناصري بالقاهرة',
      leftLines: ['رئيس أطباء البيمارستان الناصري', 'علاج الفقراء مجاناً نفسياً وجسدياً', 'أوصى بمكتبته لمستشفى المنصوري'],
      footerTip: 'لم يكن طبيب قصر أو «أُبّهة» (تفاخر) بل وهب علمه وكتبه لخدمة المرضى من بعده',
    }),
    'u3-l2a-nafis-vocab.svg': fourGridSvg({
      titleAr: 'كنز مفردات «رحمة تداوي وعلم يضيء»',
      badgeAr: 'وحدة ٣ · مفردات ص ٩٩–١٠٠',
      cells: [
        { head: 'بزغ / تخفت', detail: 'بزغ: ظهر (ض: خفي) · تخفت: تضعف', color: '#4F46E5', bg: '#EEF2FF' },
        { head: 'البيمارستان', detail: 'كلمة فارسية تعني المستشفى', color: '#059669', bg: '#ECFDF5' },
        { head: 'البلاء / أُبّهة', detail: 'البلاء: الشدة · أُبّهة: تفاخر', color: '#D97706', bg: '#FFFBEB' },
        { head: 'تمحيص / تُوهَب', detail: 'تمحيص: تدقيق · تُوهَب: تُمنح (ض: تُمنع)', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'جمع «دَرْب»: دُروب · ومضاد «المرونة»: الجمود · ومعنى «تحتفي / تُعنى»: تهتم!',
    }),
    'u3-l2a-sentence-relations.svg': threePillarsSvg({
      titleAr: 'العلاقات بين الجمل (التذوق الجمالي)',
      badgeAr: 'وحدة ٣ · تذوق ص ١٠١',
      pillars: [
        { head: '١. سبب ونتيجة', line1: 'ما يترتب على الفعل', line2: 'درس بجد فحقق النجاح', color: '#4F46E5', bg: '#EEF2FF', border: '#A5B4FC' },
        { head: '٢. التعليل', line1: 'يبيّن لماذا حدث؟', line2: 'ليكون علمه لخدمة المرضى', color: '#059669', bg: '#ECFDF5', border: '#6EE7B7' },
        { head: '٣. التأكيد', line1: 'يثبّت الفكرة بقوة', line2: 'إنّه صادق · لا شك أن...', color: '#D97706', bg: '#FFFBEB', border: '#FCD34D' },
      ],
      footerTip: 'اختبار سريع: اسألي «لماذا؟» = تعليل · «فماذا حدث بعد ذلك؟» = نتيجة · «إنّ/لا شك» = تأكيد!',
    }),
    'u3-l2b-zanna-groups.svg': threePillarsSvg({
      titleAr: 'ظَنَّ وأخواتها (تنصب مفعولين)',
      badgeAr: 'وحدة ٣ · نحو ص ١٠٢',
      pillars: [
        { head: '١. اليقين', line1: 'رَأَى · عَلِمَ · وَجَدَ', line2: 'تأكد تام من الخبر', color: '#4F46E5', bg: '#EEF2FF', border: '#A5B4FC' },
        { head: '٢. الشك والرجحان', line1: 'ظَنَّ · حَسِبَ · زَعَمَ · خَالَ', line2: 'توقع غير مؤكد', color: '#D97706', bg: '#FFFBEB', border: '#FCD34D' },
        { head: '٣. التحويل', line1: 'جَعَلَ', line2: 'تحويل حال إلى حال', color: '#059669', bg: '#ECFDF5', border: '#6EE7B7' },
      ],
      footerTip: 'تدخل على الجملة الاسمية فتنصب المبتدأ (مفعول به أول) والخبر (مفعول به ثانٍ)!',
    }),
    'u3-l2b-zanna-irab.svg': pipelineSvg({
      titleAr: 'إعراب وفخوخ ظَنَّ وأخواتها',
      badgeAr: 'وحدة ٣ · نحو ص ١٠٣',
      steps: [
        { num: '١', head: 'المبتدأ والخبر', sub: 'العاملون مخلصون' },
        { num: '٢', head: 'أدخلي ظنّ', sub: 'ظننتُ + مفعول ١ + ٢' },
        { num: '٣', head: 'علامة النصب!', sub: 'العاملينَ مخلصينَ' },
      ],
      exampleAr: '«جعلتِ الرحمةُ ضعفَ الإنسانِ قوةً» ← ضعفَ: مفعول به أول · قوةً: مفعول به ثانٍ',
      trapAr: 'فخ الأسماء الخمسة: «عَلِمْتُ ذَا المروءةِ محبوباً» (ذا بالألف مش ذي/ذو)!',
    }),
    'u3-l2b-hamza-ya.svg': twoColSvg({
      titleAr: 'كتابة الهمزة على الياء (ئـ / ئ)',
      badgeAr: 'وحدة ٣ · إملاء ص ١٠٤',
      rightTitle: 'وسط الكلمة (على نبرة ئـ)',
      rightSub: 'الكسرة أقوى الحركات جميعاً',
      rightLines: ['ساكنة بعد كسر: بِئْر · ذِئْب', 'مكسورة: رَئِيس · سَائِل · وَسَائِل', 'مفتوحة بعد مد ياء: بِيئَة · مُضِيئَة'],
      leftTitle: 'آخر الكلمة (على ياء ئ)',
      leftSub: 'متطرفة بعد حرف مكسور',
      leftLines: ['الشَّوَاطِئ · مَوَانِئ', 'مَبَادِئ · نَاشِئ', 'يُكَافِئ · تُنْشِئ'],
      footerTip: 'قاعدة نورا الذهبية: أي كسرة أو «مد بالياء» قبل الهمزة المتوسطة = على نبرة (ئـ) فوراً!',
    }),
    'u3-l2b-autobio-card.svg': fourGridSvg({
      titleAr: 'تطبيقات السيرة الذاتية: بطاقة التعريف',
      badgeAr: 'وحدة ٣ · تعبير كتابي ص ١٠٦',
      cells: [
        { head: '١. البيانات الأساسية', detail: 'الاسم · تاريخ الميلاد · الصف الدراسي', color: '#4F46E5', bg: '#EEF2FF' },
        { head: '٢. الموهبة والشغف', detail: 'القراءة · الرسم · الرياضة · العلوم', color: '#059669', bg: '#ECFDF5' },
        { head: '٣. الشعار الخاص', detail: 'مثل: «بالمثابرة أصنع مستقبلي»', color: '#D97706', bg: '#FFFBEB' },
        { head: '٤. عبارة تلخّصني', detail: 'جملة صادقة بضمير المتكلم (أنا)', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'رتّبي أحداث «رحلتي مع نفسي» ترتيباً زمنياً بضمير المتكلم وعلامات الترقيم',
    }),
    'u3-l3a-tech-contrast.svg': twoColSvg({
      titleAr: 'إنسان في عصر التكنولوجيا: الماضي والحاضر',
      badgeAr: 'وحدة ٣ · قراءة ص ١١٠',
      rightTitle: 'في الماضي (التعاطف)',
      rightSub: 'الإنسان قبل كل شيء',
      rightLines: ['يهرعون (يسرعون) لنجدة المصاب', 'تعاون وتكافل فوري في الحوادث', 'مشاعر إنسانية حقيقية ودافئة'],
      leftTitle: 'الاستخدام الخاطئ اليوم',
      leftSub: 'التحول إلى آلات ترصد',
      leftLines: ['يوثّقون الحادث بهواتفهم أولاً', 'برود عاطفي وبطء في المساعدة', 'التكنولوجيا ليست شراً بل أداة!'],
      footerTip: 'المقياس هو «توظيف الإنسان» للتكنولوجيا: إما برود وانعزال أو رحمة وتواصل!',
    }),
    'u3-l3a-tech-positive.svg': threePillarsSvg({
      titleAr: 'كيف نوظّف التكنولوجيا بإيجابية؟',
      badgeAr: 'وحدة ٣ · قراءة ص ١١٠–١١١',
      pillars: [
        { head: '١. الروابط', line1: 'تقوية صلة الأهل', line2: 'رغم البعد الجغرافي', color: '#4F46E5', bg: '#EEF2FF', border: '#A5B4FC' },
        { head: '٢. التوازن', line1: 'تحديد وقت الشاشة', line2: 'وتخصيص فترات راحة', color: '#059669', bg: '#ECFDF5', border: '#6EE7B7' },
        { head: '٣. النجدة', line1: 'الإبلاغ عن الطوارئ', line2: 'وإعمار الكون بالتراحم', color: '#D97706', bg: '#FFFBEB', border: '#FCD34D' },
      ],
      footerTip: 'مفردات: هائلاً (عظيماً) · الإنصاف (العدل) · تعزيز (تقوية) · أواصر (روابط، مفردها آصرة)',
    }),
    'u3-l3a-tafsil-ijmal.svg': pipelineSvg({
      titleAr: 'التفصيل بعد الإجمال (التذوق الجمالي)',
      badgeAr: 'وحدة ٣ · تذوق ص ١١٢',
      steps: [
        { num: '١', head: 'الإجمال', sub: 'فكرة عامة مختصرة' },
        { num: '٢', head: 'التفصيل', sub: 'ذكر الأجزاء والأمثلة' },
        { num: '٣', head: 'الأثر الجمالي', sub: 'توضيح المعنى وتشويقه' },
      ],
      exampleAr: '«تبنى المجتمعات على قيم نبيلة (إجمال): الصدق، والعدل، والتسامح (تفصيل)»',
      trapAr: 'انتبهي: الإجمال يأتي أولاً ثم النقطتان (:) ثم تعداد الأجزاء = تفصيل بعد إجمال!',
    }),
    'u3-l3b-grammar-master.svg': fourGridSvg({
      titleAr: 'خريطة نحو الترم الأول كاملة (٤ قواعد)',
      badgeAr: 'وحدة ٣ · مراجعة شاملة ص ١١٣',
      cells: [
        { head: '١. اللازم والمتعدي', detail: 'تحويل اللازم بالهمزة: جلس ← أجلسَ', color: '#4F46E5', bg: '#EEF2FF' },
        { head: '٢. المجرد والمزيد', detail: 'آثر (بحرف) · توحّد (بحرفين) · استفهم (بـ٣)', color: '#059669', bg: '#ECFDF5' },
        { head: '٣. الصحيح والمعتل', detail: 'سالم/مهموز/مضعف × مثال/أجوف/ناقص', color: '#D97706', bg: '#FFFBEB' },
        { head: '٤. ظنّ وأخواتها', detail: 'تنصب مفعولين (يقين · رجحان · تحويل)', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'بهذه اللوحة الواحدة راجعتِ ١٠٠٪ من قواعد النحو المقررة في الفصل الدراسي الأول!',
    }),
    'u3-l3b-grammar-traps.svg': pipelineSvg({
      titleAr: 'أشهر ٣ فخوخ في المراجعة الشاملة للنحو',
      badgeAr: 'وحدة ٣ · مراجعة ص ١١٤–١١٥',
      steps: [
        { num: '١', head: 'يُكِنّ × يَكُن', sub: 'كنّ (مضعف) × كان (أجوف)' },
        { num: '٢', head: 'جمع المؤنث', sub: 'علمتُ المهملاتِ كسولاتٍ' },
        { num: '٣', head: 'حذف ظنّ', sub: 'حسبتُك قادراً ← أنتَ قادرٌ' },
      ],
      exampleAr: 'عند حذف «حسبتُك»: الضمير المتصل (الكاف) يتحول لمنفصل (أنتَ) والخبر يعود مرفوعاً!',
      trapAr: 'جمع المؤنث السالم يُنصب بالكسرة (المهملاتِ كسولاتٍ) — أوعي تحطي فتحة!',
    }),
    'u3-l3b-hamza-all.svg': threePillarsSvg({
      titleAr: 'مقارنة الهمزات الثلاث في منهج الترم الأول',
      badgeAr: 'وحدة ٣ · إملاء ص ١١٦',
      pillars: [
        { head: 'على الألف (أ / إ)', line1: 'الفتحة أقوى', line2: 'سَأَلَ · مَسْأَلَة · نَشَأَ', color: '#4F46E5', bg: '#EEF2FF', border: '#A5B4FC' },
        { head: 'على الواو (ؤ)', line1: 'الضمة تغلب الفتح', line2: 'التَّفَاؤُل · رُؤْيَة · يَجْرُؤ', color: '#D97706', bg: '#FFFBEB', border: '#FCD34D' },
        { head: 'على الياء (ئـ / ئ)', line1: 'الكسرة ملكة الحركات', line2: 'أَسْئِلَة · الفِئَة · مَبَادِئ', color: '#059669', bg: '#ECFDF5', border: '#6EE7B7' },
      ],
      footerTip: 'سُلّم القوة: الكسرة (ئـ) > الضمة (ؤ) > الفتحة (أ) > السكون — والهمزة المتطرفة تتبع ما قبلها!',
    }),
    'u3-l3b-bio-mukhtar.svg': fourGridSvg({
      titleAr: 'تطبيقات السيرة الغيرية: محمود مختار',
      badgeAr: 'وحدة ٣ · تعبير كتابي ص ١١٨ و١٢٠',
      cells: [
        { head: 'الاسم والميلاد', detail: 'النحات المصري محمود مختار (١٨٩١م)', color: '#4F46E5', bg: '#EEF2FF' },
        { head: 'أبرز الأعمال', detail: 'تمثال نهضة مصر · تمثال سعد زغلول', color: '#059669', bg: '#ECFDF5' },
        { head: 'بطاقة ٥ أسئلة', detail: 'مَن؟ أين؟ ماذا أنجز؟ ما التحدي؟ ما الدرس؟', color: '#D97706', bg: '#FFFBEB' },
        { head: 'قاعدة التحويل', detail: 'حوّلي إجابات البطاقة لفقرات بضمير الغائب', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'قبل ما تكتبي السيرة الغيرية في الامتحان، جاوبي الـ ٥ أسئلة في المسودة ثم اربطيها بفصحى جميلة',
    }),
    'u3-l4-dua-peace.svg': annotatedQuoteSvg({
      titleAr: 'دعاء شاعرة (جليلة رضا) — الأبيات ١–٣',
      badgeAr: 'وحدة ٣ · نص شعري ص ١٢٢',
      quoteLine1: 'يَا رَبِّ أَعْطِ السَّائِلَ المَحْرُومَ أَسْبَابَ السُّرُورْ ۞ أَطْفِئْ وُقُودَ الحَرْبِ فِي الدُّوَلِ المُؤَجَّجَةِ السَّعِيرْ',
      quoteLine2: 'وَعَلَى جَبِينِ الكَوْنِ ضَعْ قُبَلَ المَحَبَّةِ وَالضَّمِيرْ',
      tags: [
        { label: 'يا رب / أطفئ / أعطِ', value: 'نداء وأمر غرضهما الدعاء', color: '#4F46E5', bg: '#EEF2FF' },
        { label: 'المؤجّجة السعير', value: 'المشعلة النار (ض: المطفأة)', color: '#E11D48', bg: '#FFF1F2' },
        { label: 'على جبين الكون', value: 'تصوير الكون بإنسان له جبين', color: '#059669', bg: '#ECFDF5' },
        { label: 'قُبَل المحبة', value: 'تشبيه المحبة بقُبلة (مفرد: قُبلة)', color: '#D97706', bg: '#FFFBEB' },
      ],
      footerTip: 'جليلة رضا: شاعرة مصرية (١٩١٥–٢٠٠١ بالإسكندرية) · نالت جائزة الدولة التشجيعية',
    }),
    'u3-l4-dua-nature.svg': annotatedQuoteSvg({
      titleAr: 'دعاء للطبيعة والطفولة — الأبيات ٤–٦',
      badgeAr: 'وحدة ٣ · نص شعري ص ١٢٢',
      quoteLine1: 'يَا رَبِّ هَبْ لِلرَّوْضِ بَهْجَتَهُ وَلِلزَّهْرِ العَبِيرْ ۞ وَالعُشَّ لِلْعُصْفُورِ وَالهَمْسَ المُنَغَّمَ لِلْغَدِيرْ',
      quoteLine2: 'وَعَلَى فِرَاشِ الأُمِّ أَطْلِقْ ضِحْكَةَ الطِّفْلِ النَّضِيرْ',
      tags: [
        { label: 'هب / أطلق', value: 'أمر غرضه الدعاء والرجاء', color: '#4F46E5', bg: '#EEF2FF' },
        { label: 'الروض والغدير', value: 'البستان (ج: الرياض) · النهر الصغير', color: '#059669', bg: '#ECFDF5' },
        { label: 'الطفل النضير', value: 'تصوير الطفل بنبات ناضر جميل', color: '#D97706', bg: '#FFFBEB' },
        { label: 'العبير والهمس', value: 'صور حسية (شمية وسمعية)', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'الشاعرة لا تدعو للإنسان فقط بل للروض والزهر والعصفور والغدير والأم والطفل!',
    }),
    'u3-l4-dua-satisfaction.svg': annotatedQuoteSvg({
      titleAr: 'الرضا التام بحب الله — الأبيات ٧–٨',
      badgeAr: 'وحدة ٣ · نص شعري ص ١٢٢',
      quoteLine1: 'وَأَنَا؟ أَنَا يَا رَبِّ جُزْءٌ مِنْ هَوَاكَ وَمِنْ سَنَاهْ',
      quoteLine2: 'مَا دُمْتَ أَنْتَ تُحِبُّنِي مَاذَا أُرِيدُ مِنَ الحَيَاةْ..؟',
      tags: [
        { label: 'هواك / سناه', value: 'محبتك (ج: أهواء) / ضوئه', color: '#4F46E5', bg: '#EEF2FF' },
        { label: 'أنا جزء من هواك', value: 'أسلوب خبري يفيد التقرير', color: '#059669', bg: '#ECFDF5' },
        { label: 'ماذا أريد من الحياة؟', value: 'استفهام غرضه النفي والرضا', color: '#E11D48', bg: '#FFF1F2' },
        { label: 'العاطفة المسيطرة', value: 'حب الخير والسلام والرضا التام', color: '#D97706', bg: '#FFFBEB' },
      ],
      footerTip: 'بدأت الشاعرة بالدعاء للآخرين وأخّرت نفسها لآخر بيتين = قمة الإيثار والرضا!',
    }),
    'u3-l4-dua-beauty.svg': fourGridSvg({
      titleAr: 'مراجعة مفردات ومواطن جمال «دعاء شاعرة»',
      badgeAr: 'وحدة ٣ · خلاصة النص ص ١٢٣',
      cells: [
        { head: 'أساليب الدعاء', detail: 'يا رب · أعطِ · أطفئ · ضع · هب · أطلق', color: '#4F46E5', bg: '#EEF2FF' },
        { head: 'تضاد هام', detail: 'أطفئ × أشعل · هب × امنع · العبير × الرائحة الكريهة', color: '#059669', bg: '#ECFDF5' },
        { head: 'التصويرات', detail: 'جبين الكون · قُبَل المحبة · الطفل النضير', color: '#D97706', bg: '#FFFBEB' },
        { head: 'أسلوب الختام', detail: '«ماذا أريد من الحياة؟» استفهام غرضه النفي', color: '#E11D48', bg: '#FFF1F2' },
      ],
      footerTip: 'كل أمر أو نداء موجّه إلى الله سبحانه وتعالى في النصوص غرضه البلاغي: الدعاء!',
    }),

    // ================= BATCH 2 OFFICIAL EXAM WHITEBOARDS (4) =================
    'exam3-unit3-map.svg': examMapSvg({
      titleAr: 'خريطة النحو والإملاء — تقييم الوحدة ٣',
      badgeAr: 'تقييم رسمي · الوحدة الثالثة',
      centerLabel: 'قواعد الوحدة الثالثة (ظنّ · الهمزة · العلاقات)',
      nodes: [
        { num: '١', label: 'ظنّ وأخواتها', sub: 'يقين · رجحان · تحويل (مفعولان)', color: '#4F46E5' },
        { num: '٢', label: 'الهمزة على الياء', sub: 'بئر · بيئة · موانئ · شواطئ', color: '#059669' },
        { num: '٣', label: 'العلاقات والتفصيل', sub: 'تعليل · نتيجة · تفصيل بعد إجمال', color: '#D97706' },
      ],
      footerTip: 'تأمّلي الخريطة جيداً ثم أجيبي عن أسئلة التقييم الرسمي بدقة',
    }),
    'final-a-grammar-map.svg': examMapSvg({
      titleAr: 'خريطة النحو الشاملة — امتحان نهاية الترم (أ)',
      badgeAr: 'امتحان رسمي · نموذج أ',
      centerLabel: 'اللازم والمتعدي · المجرد والمزيد · ظنّ وأخواتها',
      nodes: [
        { num: '١', label: 'اللازم × المتعدي', sub: 'يكتفي بالفاعل × ينصب مفعولاً', color: '#4F46E5' },
        { num: '٢', label: 'المجرد × المزيد', sub: 'ردّ الفعل للماضي مع «هو»', color: '#059669' },
        { num: '٣', label: 'ظنّ وأخواتها', sub: 'تنصب المبتدأ والخبر مفعولين', color: '#E11D48' },
      ],
      footerTip: 'مراجعة بصرية لقواعد النحو في امتحان الفصل الدراسي الأول — نموذج أ',
    }),
    'final-b-hamza-map.svg': examMapSvg({
      titleAr: 'خريطة الهمزات — امتحان نهاية الترم (ب)',
      badgeAr: 'امتحان رسمي · نموذج ب',
      centerLabel: 'سُلّم قوة الحركات: كسرة > ضمة > فتحة > سكون',
      nodes: [
        { num: '١', label: 'على الألف (أ/إ)', sub: 'نشأ · مسألة · إنسان', color: '#4F46E5' },
        { num: '٢', label: 'على الواو (ؤ)', sub: 'مسؤول · تفاؤل · يجرؤ', color: '#D97706' },
        { num: '٣', label: 'على الياء (ئـ/ئ)', sub: 'بيئة · وسائل · شواطئ', color: '#059669' },
      ],
      footerTip: 'استعيني بسُلّم قوة الحركات لتصويب الكلمات الإملائية في نموذج ب',
    }),
    'final-c-verbs-map.svg': examMapSvg({
      titleAr: 'خريطة الأفعال — امتحان نهاية الترم (ج)',
      badgeAr: 'امتحان رسمي · نموذج ج',
      centerLabel: 'الفعل الصحيح والفعل المعتل (الماضي مع «هو»)',
      nodes: [
        { num: '١', label: 'الصحيح (بلا علة)', sub: 'سالم · مهموز · مضعّف', color: '#059669' },
        { num: '٢', label: 'المعتل (ا·و·ي)', sub: 'مثال · أجوف · ناقص', color: '#4F46E5' },
        { num: '٣', label: 'ظنّ والتحويل', sub: 'رأى · علم · وجد · حسب · جعل', color: '#E11D48' },
      ],
      footerTip: 'خريطة تحليل الأفعال الشاملة لامتحان الفصل الدراسي الأول — نموذج ج',
    }),
  };

  const written: string[] = [];
  for (const [filename, content] of Object.entries(svgs)) {
    const outPath = path.join(outDir, filename);
    fs.writeFileSync(outPath, content, 'utf-8');
    written.push(filename);
  }
  return written;
}

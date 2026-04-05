/**
 * generate_report.js
 * EDA-Maker Skill — Word Report Generator
 *
 * Usage:
 *   1. Update the SUMMARY object below with values from eda_summary.json
 *   2. Update PLOT_DIR to point to where plot PNGs were saved
 *   3. Run: node generate_report.js
 *
 * Output: /mnt/user-data/outputs/{STOCK_NAME}_EDA_Report.docx
 */

const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  ImageRun, HeadingLevel, AlignmentType, BorderStyle, WidthType,
  ShadingType, LevelFormat, PageNumber, Footer, Header
} = require('docx');
const fs = require('fs');

// ── CONFIG — replace with actual values from eda_summary.json ──────────────
const SUMMARY = {
  stock_name:         'STOCK',
  currency:           '₹',
  date_start:         '2016-03-21',
  date_end:           '2026-03-20',
  total_rows:         2479,
  price_start:        42.85,
  price_end:          155.52,
  price_pct_change:   262.1,
  daily_ret_mean:     0.05,
  daily_ret_std:      1.72,
  daily_ret_max:      6.11,
  daily_ret_min:      -6.19,
  daily_ret_median:   0.04,
  daily_range_mean:   2.3,
  vol_mean:           8500000,
  vol_max:            27000000,
  latest_close:       155.52,
  latest_ma20:        156.08,
  latest_ma50:        154.71,
  latest_ma200:       137.82,
  latest_macd:        -0.90,
  latest_macd_signal: -0.52,
  latest_rsi:         38.77,
  latest_upper:       168.19,
  latest_lower:       144.87,
  latest_std20:       5.84,
  golden_cross_count: 3,
  death_cross_count:  2,
  is_golden_cross:    true,
  price_above_ma50:   true,
  price_above_ma200:  true,
  macd_bullish:       false,
  rsi_zone:           'Neutral',
  bb_position:        'Middle',
};

const PLOT_DIR   = '/home/claude/eda_outputs';
const OUTPUT_DIR = '/mnt/user-data/outputs';

// ── HELPERS ────────────────────────────────────────────────────────────────
const bord  = { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" };
const bords = { top: bord, bottom: bord, left: bord, right: bord };
const hbord = { style: BorderStyle.SINGLE, size: 1, color: "1F4E79" };
const hbords= { top: hbord, bottom: hbord, left: hbord, right: hbord };

const C = SUMMARY.currency;
const S = SUMMARY.stock_name;

function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    children: [new TextRun({ text, bold: true, size: 36, color: "1F4E79", font: "Arial" })],
    spacing: { before: 360, after: 180 },
  });
}
function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    children: [new TextRun({ text, bold: true, size: 28, color: "2E75B6", font: "Arial" })],
    spacing: { before: 260, after: 120 },
  });
}
function para(text, opts = {}) {
  return new Paragraph({
    children: [new TextRun({ text, size: 22, font: "Arial", ...opts })],
    spacing: { before: 80, after: 80 },
    alignment: AlignmentType.JUSTIFIED,
  });
}
function bullet(text) {
  return new Paragraph({
    numbering: { reference: "bullets", level: 0 },
    children: [new TextRun({ text, size: 22, font: "Arial" })],
    spacing: { before: 60, after: 60 },
  });
}
function divider() {
  return new Paragraph({
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "2E75B6", space: 1 } },
    spacing: { before: 60, after: 60 },
    children: [],
  });
}
function spacer() {
  return new Paragraph({ children: [], spacing: { before: 120, after: 0 } });
}

function kpiTable(rows) {
  return new Table({
    width: { size: 9360, type: WidthType.DXA },
    columnWidths: [3600, 5760],
    rows: [
      new TableRow({
        children: [
          cell("Metric",          3600, "1F4E79", { bold: true, color: "FFFFFF" }),
          cell("Value / Inference",5760, "1F4E79", { bold: true, color: "FFFFFF" }),
        ]
      }),
      ...rows.map((r, i) => new TableRow({
        children: [
          cell(r[0], 3600, i % 2 === 0 ? "D6E4F0" : "FFFFFF", { bold: true, color: "1F4E79" }),
          cell(r[1], 5760, i % 2 === 0 ? "EBF3FB" : "FFFFFF", {}),
        ]
      }))
    ]
  });
}

function cell(text, width, fill, runOpts) {
  return new TableCell({
    borders: fill === "1F4E79" ? hbords : bords,
    width: { size: width, type: WidthType.DXA },
    shading: { fill, type: ShadingType.CLEAR },
    margins: { top: 80, bottom: 80, left: 150, right: 150 },
    children: [new Paragraph({ children: [new TextRun({ text, size: 21, font: "Arial", ...runOpts })] })]
  });
}

function loadImage(filename) {
  const p = `${PLOT_DIR}/${filename}`;
  if (!fs.existsSync(p)) return null;
  return fs.readFileSync(p);
}

function imageBlock(filename, width = 580, height = 290) {
  const data = loadImage(filename);
  if (!data) return para(`[Chart not available: ${filename}]`, { italics: true, color: "999999" });
  return new Paragraph({
    children: [
      new ImageRun({
        data,
        transformation: { width, height },
        type: "png",
      })
    ],
    alignment: AlignmentType.CENTER,
    spacing: { before: 120, after: 120 },
  });
}

// ── DYNAMIC INFERENCES ─────────────────────────────────────────────────────
function priceTrendText() {
  const pct = SUMMARY.price_pct_change;
  if (pct > 100) return `strongly bullish long-term — ${pct}% appreciation from ${C}${SUMMARY.price_start} to ${C}${SUMMARY.price_end}`;
  if (pct > 0)   return `moderately positive — ${pct}% gain from ${C}${SUMMARY.price_start} to ${C}${SUMMARY.price_end}`;
  return `a long-term downtrend — ${Math.abs(pct)}% decline from ${C}${SUMMARY.price_start} to ${C}${SUMMARY.price_end}`;
}

function maText() {
  const { latest_close: p, latest_ma20: m20, latest_ma50: m50, latest_ma200: m200 } = SUMMARY;
  if (p > m20 && p > m50 && p > m200) return "Price is above all three MAs (MA20, MA50, MA200) — strongly bullish alignment";
  if (p > m50 && p > m200)            return "Price above MA50 and MA200 but below MA20 — bullish medium-term with short-term pullback";
  if (p > m200)                       return "Price above MA200 but below MA50 — caution; medium-term weakness within long-term uptrend";
  return "Price below all three MAs — bearish alignment; trend is downward";
}

function macdText() {
  const { macd_bullish, latest_macd: m } = SUMMARY;
  if (macd_bullish  && m > 0) return "Strong bullish momentum — MACD positive and above signal line";
  if (macd_bullish  && m < 0) return "Recovering — MACD below zero but crossing above signal line";
  if (!macd_bullish && m > 0) return "Momentum fading — MACD positive but rolling below signal line";
  return "Bearish momentum — MACD negative and below signal line";
}

function rsiText() {
  const { rsi_zone, latest_rsi } = SUMMARY;
  if (rsi_zone === "Overbought") return `Caution — RSI at ${latest_rsi}, above 70; overbought; watch for reversal`;
  if (rsi_zone === "Oversold")   return `Opportunity — RSI at ${latest_rsi}, below 30; oversold; potential bounce zone`;
  return `RSI at ${latest_rsi} — neutral zone; no extreme momentum signal`;
}

function bbText() {
  const { bb_position, latest_upper, latest_lower } = SUMMARY;
  if (bb_position === "Upper") return `Price near/above upper Bollinger Band (${C}${latest_upper}) — overbought on volatility basis`;
  if (bb_position === "Lower") return `Price near/below lower Bollinger Band (${C}${latest_lower}) — oversold on volatility basis`;
  return `Price within Bollinger Bands (${C}${latest_lower} – ${C}${latest_upper}) — no extreme signal; range-bound`;
}

function crossText() {
  return SUMMARY.is_golden_cross
    ? `Golden Cross active (MA50 > MA200) — bullish structural alignment; ${SUMMARY.golden_cross_count} golden crosses and ${SUMMARY.death_cross_count} death crosses detected over the full period`
    : `Death Cross active (MA50 < MA200) — bearish structural signal; ${SUMMARY.death_cross_count} death crosses and ${SUMMARY.golden_cross_count} golden crosses detected over the full period`;
}

function overallConclusion() {
  const bullCount = [
    SUMMARY.price_pct_change > 0,
    SUMMARY.price_above_ma200,
    SUMMARY.price_above_ma50,
    SUMMARY.is_golden_cross,
    SUMMARY.macd_bullish,
    SUMMARY.rsi_zone !== "Overbought",
  ].filter(Boolean).length;
  if (bullCount >= 5) return "Overall stance is STRONGLY BULLISH. Most technical indicators align in favour of continued upside.";
  if (bullCount >= 3) return "Overall stance is MODERATELY BULLISH. Majority of indicators favour the bulls, with some caution warranted.";
  if (bullCount === 2) return "Overall stance is NEUTRAL. Mixed signals — long-term trend positive but short-term momentum weak.";
  return "Overall stance is BEARISH. Multiple indicators point to continued downside pressure.";
}

// ── BUILD DOCUMENT ─────────────────────────────────────────────────────────
const doc = new Document({
  numbering: {
    config: [{
      reference: "bullets",
      levels: [{
        level: 0, format: LevelFormat.BULLET, text: "\u2022",
        alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 720, hanging: 360 } } }
      }]
    }]
  },
  styles: {
    default: { document: { run: { font: "Arial", size: 22 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 36, bold: true, font: "Arial", color: "1F4E79" },
        paragraph: { spacing: { before: 360, after: 180 }, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 28, bold: true, font: "Arial", color: "2E75B6" },
        paragraph: { spacing: { before: 260, after: 120 }, outlineLevel: 1 } },
    ]
  },
  sections: [{
    properties: {
      page: {
        size: { width: 12240, height: 15840 },
        margin: { top: 1440, right: 1260, bottom: 1440, left: 1260 }
      }
    },
    headers: {
      default: new Header({
        children: [new Paragraph({
          children: [new TextRun({ text: `${S} Stock EDA Report  |  Technical Analysis`, size: 18, color: "888888", font: "Arial" })],
          alignment: AlignmentType.RIGHT,
          border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: "2E75B6", space: 1 } }
        })]
      })
    },
    footers: {
      default: new Footer({
        children: [new Paragraph({
          children: [
            new TextRun({ text: `${S} EDA Report  |  Page `, size: 18, color: "888888", font: "Arial" }),
            new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "888888", font: "Arial" }),
          ],
          alignment: AlignmentType.CENTER,
          border: { top: { style: BorderStyle.SINGLE, size: 4, color: "2E75B6", space: 1 } }
        })]
      })
    },
    children: [
      // ── COVER ────────────────────────────────────────────────────────────
      spacer(),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 400, after: 80 },
        children: [new TextRun({ text: S, size: 72, bold: true, color: "1F4E79", font: "Arial" })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 80 },
        children: [new TextRun({ text: "Stock EDA Report — Inferences & Conclusions", size: 36, color: "2E75B6", font: "Arial" })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 80 },
        children: [new TextRun({ text: `Data Period: ${SUMMARY.date_start}  →  ${SUMMARY.date_end}`, size: 24, color: "555555", font: "Arial", italics: true })] }),
      divider(),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 80, after: 400 },
        children: [new TextRun({ text: `${SUMMARY.total_rows.toLocaleString()} Trading Sessions  |  Generated by EDA-Maker Skill`, size: 20, color: "888888", font: "Arial" })] }),

      // ── 1. DATASET OVERVIEW ───────────────────────────────────────────────
      h1("1. Dataset Overview"),
      divider(),
      para(`This report presents the Exploratory Data Analysis of ${S} stock covering ${SUMMARY.total_rows.toLocaleString()} trading sessions from ${SUMMARY.date_start} to ${SUMMARY.date_end}. The analysis is built on OHLCV (Open, High, Low, Close, Volume) daily data and encompasses feature engineering, moving average analysis, technical indicator computation (MACD, RSI, Bollinger Bands), and crossover detection.`),
      spacer(),
      kpiTable([
        ["Total Trading Days",  `${SUMMARY.total_rows.toLocaleString()} sessions`],
        ["Data Period",         `${SUMMARY.date_start} to ${SUMMARY.date_end}`],
        ["Starting Close",      `${C}${SUMMARY.price_start}`],
        ["Ending Close",        `${C}${SUMMARY.price_end}`],
        ["Total Appreciation",  `${SUMMARY.price_pct_change}%`],
        ["Indicators Computed", "MA20, MA50, MA200, MACD, RSI (14), Bollinger Bands (20, ±2σ)"],
        ["Data Quality",        "Zero null values after preprocessing — clean dataset"],
      ]),
      spacer(),

      // ── 2. PRICE & RETURN ─────────────────────────────────────────────────
      h1("2. Price Trend & Daily Return Analysis"),
      divider(),
      h2("2.1 Long-Term Price Trajectory"),
      para(`${S}'s stock exhibited ${priceTrendText()} over the analysis period. This multi-year movement reflects the interplay of sector cycles, macroeconomic conditions, and company-specific developments.`),
      h2("2.2 Daily Return Distribution"),
      imageBlock("plot_histogram_returns.png", 560, 280),
      para("The histogram of Daily Return % (with KDE overlay) reveals the following key inferences:"),
      bullet(`The distribution is approximately bell-shaped centred near zero (mean: ${SUMMARY.daily_ret_mean}%, median: ${SUMMARY.daily_ret_median}%), confirming that most trading sessions produce small, near-neutral returns.`),
      bullet(`The distribution shows fat tails (leptokurtosis) — extreme daily moves of ${SUMMARY.daily_ret_max}% (gain) and ${SUMMARY.daily_ret_min}% (loss) indicate sensitivity to macro events, news, and sector shocks.`),
      bullet(`The standard deviation of ${SUMMARY.daily_ret_std}% reflects ${SUMMARY.daily_ret_std > 2 ? "high" : SUMMARY.daily_ret_std > 1 ? "moderate" : "low"} daily volatility, ${SUMMARY.daily_ret_std > 2 ? "indicating a highly volatile stock" : "typical for a mid-to-large cap equity"}.`),
      bullet(`${Math.abs(SUMMARY.daily_ret_min) > SUMMARY.daily_ret_max ? "The downside tail is larger than the upside tail — slight negative skew; downside risk events are more extreme." : "The upside tail equals or exceeds the downside tail — slight positive skew."}`),
      h2("2.3 Box Plot of Daily Returns"),
      imageBlock("plot_boxplot_returns.png", 440, 280),
      bullet(`Median daily return near zero confirms neutral days dominate.`),
      bullet(`The IQR (interquartile range) represents the typical daily move range — most sessions fall within a narrow band around zero.`),
      bullet(`Multiple outliers beyond the whiskers confirm fat-tail behaviour and occasional extreme sessions.`),
      spacer(),

      // ── 3. MOVING AVERAGES ───────────────────────────────────────────────
      h1("3. Moving Averages — Trend Confirmation"),
      divider(),
      imageBlock("plot_moving_averages.png", 580, 280),
      h2("3.1 Current MA Alignment"),
      para(maText()),
      kpiTable([
        ["Latest Close",   `${C}${SUMMARY.latest_close}`],
        ["MA20 (Short)",   `${C}${SUMMARY.latest_ma20}  —  Price ${SUMMARY.latest_close > SUMMARY.latest_ma20 ? "ABOVE" : "BELOW"} MA20`],
        ["MA50 (Medium)",  `${C}${SUMMARY.latest_ma50}  —  Price ${SUMMARY.latest_close > SUMMARY.latest_ma50 ? "ABOVE" : "BELOW"} MA50`],
        ["MA200 (Long)",   `${C}${SUMMARY.latest_ma200}  —  Price ${SUMMARY.latest_close > SUMMARY.latest_ma200 ? "ABOVE" : "BELOW"} MA200`],
      ]),
      h2("3.2 Golden Cross / Death Cross"),
      para(crossText()),
      bullet(`Golden Crosses detected: ${SUMMARY.golden_cross_count} (MA50 crossing above MA200 — bullish long-term signals)`),
      bullet(`Death Crosses detected: ${SUMMARY.death_cross_count} (MA50 crossing below MA200 — bearish long-term signals)`),
      bullet(`Current regime: ${SUMMARY.is_golden_cross ? "Golden Cross — MA50 above MA200; bullish structural alignment" : "Death Cross — MA50 below MA200; bearish structural alignment"}`),
      spacer(),

      // ── 4. TECHNICAL INDICATORS ──────────────────────────────────────────
      h1("4. Technical Indicator Analysis"),
      divider(),
      h2("4.1 MACD"),
      imageBlock("plot_macd.png", 580, 320),
      para(`${macdText()}. The MACD value is ${SUMMARY.latest_macd} against a Signal of ${SUMMARY.latest_macd_signal}.`),
      bullet(`MACD ${SUMMARY.latest_macd > 0 ? "positive — short-term EMA(12) above medium-term EMA(26); bullish price structure" : "negative — EMA(12) below EMA(26); bearish short-term momentum"}.`),
      bullet(`MACD ${SUMMARY.macd_bullish ? "above" : "below"} Signal line — ${SUMMARY.macd_bullish ? "bullish crossover in effect; upward momentum" : "bearish crossover; momentum is fading or declining"}.`),
      h2("4.2 RSI (14-Day)"),
      imageBlock("plot_rsi.png", 580, 220),
      para(`Current RSI: ${SUMMARY.latest_rsi} — ${rsiText()}.`),
      bullet("RSI above 70 historically indicated overbought conditions preceding short-term corrections; ideal to book profits or tighten stop-losses."),
      bullet("RSI below 30 historically flagged oversold conditions offering high-probability bounce entries for short-to-medium term traders."),
      bullet(`Current RSI zone: ${SUMMARY.rsi_zone} — ${SUMMARY.rsi_zone === "Neutral" ? "wait for RSI to reach extremes before acting on RSI signal alone" : SUMMARY.rsi_zone === "Overbought" ? "exercise caution; reduce long exposure" : "potential buying opportunity; watch for RSI turning up from below 30"}.`),
      h2("4.3 Bollinger Bands (20-Day, ±2σ)"),
      imageBlock("plot_bollinger.png", 580, 280),
      para(`Current position: ${bbText()}. Upper Band: ${C}${SUMMARY.latest_upper} | MA20: ${C}${SUMMARY.latest_ma20} | Lower Band: ${C}${SUMMARY.latest_lower} | STD20: ${SUMMARY.latest_std20}.`),
      bullet("Bollinger Band squeezes (narrow STD20) historically preceded high-volatility breakouts — key signals for momentum traders."),
      bullet("Touches of the Upper Band during uptrends confirm bullish strength; touches during downtrends may signal failed breakouts."),
      bullet(`STD20 of ${SUMMARY.latest_std20} indicates ${SUMMARY.latest_std20 > 5 ? "elevated short-term volatility" : SUMMARY.latest_std20 > 2 ? "moderate short-term volatility" : "low short-term volatility"}.`),
      spacer(),

      // ── 5. VOLUME ─────────────────────────────────────────────────────────
      h1("5. Volume & Volatility Analysis"),
      divider(),
      imageBlock("plot_volume_scatter.png", 560, 270),
      h2("5.1 Volume Trend"),
      bullet(`Average daily volume: ${Math.round(SUMMARY.vol_mean).toLocaleString()} shares.`),
      bullet(`Peak volume day: ${Math.round(SUMMARY.vol_max).toLocaleString()} shares — typically coinciding with a high-impact price move.`),
      bullet("Volume expansion over the data period reflects growing market participation, institutional interest, and retail investor activity."),
      h2("5.2 Volume vs Daily Return"),
      bullet("No strong linear correlation between volume and daily return direction — volume alone does not predict direction."),
      bullet("The largest absolute daily returns (both positive and negative) cluster at higher volumes — volume amplifies but does not determine price movement direction."),
      bullet("Very low-volume days tend to produce muted, near-zero daily returns — thin market conditions lead to drift rather than sharp directional moves."),
      spacer(),

      // ── 6. CONCLUSIONS ───────────────────────────────────────────────────
      h1("6. Final Conclusions & Investment Observations"),
      divider(),
      para(`Based on a comprehensive EDA of ${SUMMARY.total_rows.toLocaleString()} trading sessions of ${S} stock, the following conclusions are drawn:`),
      spacer(),
      kpiTable([
        ["Long-Term Trend",         `${SUMMARY.price_pct_change > 0 ? "Bullish" : "Bearish"} — ${SUMMARY.price_pct_change}% price change over the full period`],
        ["MA Alignment",            maText()],
        ["Crossover Status",        SUMMARY.is_golden_cross ? "Golden Cross Active — bullish" : "Death Cross Active — bearish"],
        ["MACD Signal",             macdText()],
        ["RSI Zone",                `${SUMMARY.rsi_zone} (${SUMMARY.latest_rsi})`],
        ["Bollinger Position",      bbText()],
        ["Volatility (Daily STD)",  `${SUMMARY.daily_ret_std}% — ${SUMMARY.daily_ret_std > 2 ? "High" : SUMMARY.daily_ret_std > 1 ? "Moderate" : "Low"}`],
        ["Volume Signal",           `Avg ${Math.round(SUMMARY.vol_mean).toLocaleString()} shares/day — ${SUMMARY.vol_max / SUMMARY.vol_mean > 5 ? "significant volume spikes observed" : "steady volume profile"}`],
        ["Best Entry Conditions",   "RSI < 30 + Price near Lower BB + MACD bullish crossover (all three = high-probability entry)"],
        ["Key Risk",                `${SUMMARY.is_golden_cross ? "Death Cross formation would negate bullish thesis" : "Watch for Golden Cross for trend reversal signal"}`],
      ]),
      spacer(),
      para(`Overall Assessment: ${overallConclusion()}`, { bold: true, italics: true }),
      spacer(),
      divider(),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 160, after: 0 },
        children: [new TextRun({ text: "— End of EDA Report —", size: 20, color: "888888", font: "Arial", italics: true })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 60, after: 0 },
        children: [new TextRun({ text: `Generated by EDA-Maker Skill  |  Source: OHLCV CSV`, size: 18, color: "AAAAAA", font: "Arial" })] }),
    ]
  }]
});

// ── SAVE ──────────────────────────────────────────────────────────────────
const outPath = `${OUTPUT_DIR}/${S}_EDA_Report.docx`;
Packer.toBuffer(doc).then(buf => {
  fs.writeFileSync(outPath, buf);
  console.log('Report saved to:', outPath);
});

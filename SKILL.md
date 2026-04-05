---
name: EDA-maker
description: >
  End-to-end pipeline for performing Exploratory Data Analysis (EDA) on any
  OHLCV (Open, High, Low, Close, Volume) stock CSV file and generating a
  professional Word report (.docx) of all inferences and conclusions. Use this
  skill whenever a user uploads a stock CSV file and asks to: "perform EDA",
  "analyse this stock", "run EDA on this CSV", "generate EDA report", "do
  technical analysis on my CSV", or any similar variation. The skill runs the
  complete Python EDA pipeline (feature engineering, moving averages, MACD,
  RSI, Bollinger Bands, Golden/Death Cross detection, volume analysis) and
  then generates a fully formatted downloadable Word document with all
  inferences and conclusions drawn from the data. Always trigger this skill
  when the user mentions "EDA-maker" or provides an OHLCV CSV file for
  stock analysis.
---

# EDA-Maker Skill

Performs full stock EDA on any OHLCV CSV file and produces a professional
Word report of all inferences and conclusions.

---

## Step 0 — Read the docx skill first

Before writing any Word document code, always read:

```
view /mnt/skills/public/docx/SKILL.md
```

Key rules from that skill:
- Install and use `npm install -g docx` for document generation
- Never use `\n` inside TextRun — use separate Paragraph elements
- Never use unicode bullets — always use `LevelFormat.BULLET` with numbering config
- Always set table width with `WidthType.DXA`; never use percentage widths
- Always run `validate.py` after creating the docx

---

## Step 1 — Identify and Validate the CSV File

The user will upload an OHLCV CSV file. Check `/mnt/user-data/uploads/` for the file.

```bash
ls /mnt/user-data/uploads/
```

Read the first few rows to understand the column structure:

```bash
python3 -c "
import pandas as pd
df = pd.read_csv('/mnt/user-data/uploads/YOUR_FILE.csv')
print(df.head())
print(df.dtypes)
print(df.shape)
"
```

**Required columns (case-insensitive detection):** Date, Open, High, Low, Close, Volume

**Column normalisation rule:** If column names differ (e.g. 'Adj Close', 'date', 'vol'),
auto-detect and rename them to the standard names: `Date, Open, High, Low, Close, Volume`.
See `references/column-map.md` for common aliases.

Extract these metadata values for use in the report:
- `STOCK_NAME`: derive from filename (e.g. `SAIL_CSV.csv` → `SAIL`) or ask the user
- `DATE_START`: first date in dataset
- `DATE_END`: last date in dataset
- `TOTAL_ROWS`: number of trading sessions
- `PRICE_START`: Close on first row
- `PRICE_END`: Close on last row
- `CURRENCY`: default to ₹ for Indian stocks; detect from context or ask

---

## Step 2 — Run the Full EDA Python Pipeline

Run this complete pipeline as a single Python script. Save it to `/home/claude/eda_pipeline.py`
then execute it. It will compute all indicators and save summary statistics to a JSON file
that the Word generation step will consume.

```python
# eda_pipeline.py
# ─────────────────────────────────────────────────────────────────────────────
# Full OHLCV EDA Pipeline — based on SAIL_EDA_SIP_Interim.ipynb
# Adapted to work on any OHLCV CSV file.
# ─────────────────────────────────────────────────────────────────────────────

import pandas as pd
import numpy as np
import matplotlib
matplotlib.use('Agg')                        # non-interactive backend
import matplotlib.pyplot as plt
import seaborn as sns
import json, os, warnings
warnings.filterwarnings('ignore')

# ── CONFIG ── update these before running ──────────────────────────────────
CSV_PATH    = '/mnt/user-data/uploads/YOUR_FILE.csv'
STOCK_NAME  = 'STOCK'                        # replace with actual name
OUTPUT_DIR  = '/home/claude/eda_outputs'
CURRENCY    = '₹'                            # change if needed
# ──────────────────────────────────────────────────────────────────────────

os.makedirs(OUTPUT_DIR, exist_ok=True)

# ── LOAD ────────────────────────────────────────────────────────────────────
df = pd.read_csv(CSV_PATH)

# Auto-normalise column names (case-insensitive)
df.columns = [c.strip() for c in df.columns]
col_map = {}
for c in df.columns:
    cl = c.lower().replace(' ', '_')
    if cl in ('date', 'time', 'datetime'):         col_map[c] = 'Date'
    elif cl in ('open', 'open_price'):             col_map[c] = 'Open'
    elif cl in ('high', 'high_price'):             col_map[c] = 'High'
    elif cl in ('low', 'low_price'):               col_map[c] = 'Low'
    elif cl in ('close', 'adj_close', 'adj close', 'close_price'): col_map[c] = 'Close'
    elif cl in ('volume', 'vol', 'shares_traded'): col_map[c] = 'Volume'
df.rename(columns=col_map, inplace=True)

# Clean Volume (remove commas if stored as string)
if df['Volume'].dtype == object:
    df['Volume'] = df['Volume'].str.replace(',', '').astype(float)

df['Close'] = pd.to_numeric(df['Close'], errors='coerce')
df['Open']  = pd.to_numeric(df['Open'],  errors='coerce')
df['High']  = pd.to_numeric(df['High'],  errors='coerce')
df['Low']   = pd.to_numeric(df['Low'],   errors='coerce')

# ── FEATURE ENGINEERING (Cell 3 of notebook) ────────────────────────────────
df['Daily_Return_%'] = df['Close'].pct_change() * 100
df['Daily_Range']    = df['High'] - df['Low']
df['Price_change']   = df['Close'] - df['Open']

# ── MOVING AVERAGES (Cell 7) ─────────────────────────────────────────────────
df['MA20']  = df['Close'].rolling(window=20).mean()
df['MA50']  = df['Close'].rolling(window=50).mean()
df['MA200'] = df['Close'].rolling(200).mean()

# ── GOLDEN / DEATH CROSS (Cell 14) ──────────────────────────────────────────
df1 = df.dropna(subset=['MA200']).copy()
df1['Cross_Signal']  = (df1['MA50'] > df1['MA200']).astype(int)
df1['Crossover']     = df1['Cross_Signal'].diff()
golden_crosses = df1[df1['Crossover'] == 1]
death_crosses  = df1[df1['Crossover'] == -1]

# ── MACD (Cell 17) ───────────────────────────────────────────────────────────
df1['EMA12']  = df1['Close'].ewm(span=12, adjust=False).mean()
df1['EMA26']  = df1['Close'].ewm(span=26, adjust=False).mean()
df1['MACD']   = df1['EMA12'] - df1['EMA26']
df1['MACD_Signal'] = df1['MACD'].ewm(span=9, adjust=False).mean()

# ── RSI 14-day (Cell 18) ─────────────────────────────────────────────────────
delta    = df1['Close'].diff()
gain     = delta.where(delta > 0, 0)
loss     = -delta.where(delta < 0, 0)
avg_gain = gain.rolling(14).mean()
avg_loss = loss.rolling(14).mean()
rs       = avg_gain / avg_loss
df1['RSI'] = 100 - (100 / (1 + rs))

# ── BOLLINGER BANDS (Cell 19) ────────────────────────────────────────────────
df1['MA20']  = df1['Close'].rolling(20).mean()          # recalc on df1
df1['STD20'] = df1['Close'].rolling(20).std()
df1['Upper'] = df1['MA20'] + (2 * df1['STD20'])
df1['Lower'] = df1['MA20'] - (2 * df1['STD20'])

# ── FINAL CLEAN DATAFRAME (Cell 20) ─────────────────────────────────────────
df2 = df1.dropna().copy()

# ═══════════════════════════════════════════════════════════════════════════
# PLOT 1 — Histogram of Daily Return % (Cell 6)
# ═══════════════════════════════════════════════════════════════════════════
plt.figure(figsize=(10, 6))
sns.histplot(df['Daily_Return_%'].dropna(), bins=50, kde=True, color='steelblue')
plt.title(f"Histogram of Daily Return % — {STOCK_NAME}")
plt.xlabel("Daily Return (%)")
plt.ylabel("Frequency")
plt.grid(True)
plt.tight_layout()
plt.savefig(f"{OUTPUT_DIR}/plot_histogram_returns.png", dpi=120)
plt.close()

# ═══════════════════════════════════════════════════════════════════════════
# PLOT 2 — Stock Price with MA20, MA50, MA200 (Cell 10)
# ═══════════════════════════════════════════════════════════════════════════
plt.figure(figsize=(14, 6))
plt.plot(df2['Date'], df2['Close'], label='Close Price',  color='navy',  linewidth=1.2)
plt.plot(df2['Date'], df2['MA20'],  label='20-Day MA',    color='red',   linewidth=1, linestyle='--')
plt.plot(df2['Date'], df2['MA50'],  label='50-Day MA',    color='green', linewidth=1, linestyle='--')
plt.plot(df2['Date'], df2['MA200'], label='200-Day MA',   color='orange',linewidth=1.2, linestyle='-.')
plt.title(f"Stock Price with Moving Averages — {STOCK_NAME}")
plt.xlabel("Date")
plt.ylabel(f"Price ({CURRENCY})")
plt.legend()
plt.grid(True, alpha=0.4)
plt.xticks(rotation=45)
plt.tight_layout()
plt.savefig(f"{OUTPUT_DIR}/plot_moving_averages.png", dpi=120)
plt.close()

# ═══════════════════════════════════════════════════════════════════════════
# PLOT 3 — Volume vs Daily Return Scatter (Cell 12)
# ═══════════════════════════════════════════════════════════════════════════
dfs = df.dropna(subset=['Daily_Return_%', 'Volume'])
plt.figure(figsize=(10, 6))
sns.scatterplot(x='Volume', y='Daily_Return_%', data=dfs, alpha=0.5, color='teal')
plt.title(f"Volume vs Daily Return % — {STOCK_NAME}")
plt.xlabel("Volume")
plt.ylabel("Daily Return (%)")
plt.grid(True, alpha=0.4)
plt.tight_layout()
plt.savefig(f"{OUTPUT_DIR}/plot_volume_scatter.png", dpi=120)
plt.close()

# ═══════════════════════════════════════════════════════════════════════════
# PLOT 4 — Box Plot of Daily Return % (Cell 13)
# ═══════════════════════════════════════════════════════════════════════════
plt.figure(figsize=(8, 6))
sns.boxplot(y=df['Daily_Return_%'].dropna(), color='skyblue')
plt.title(f"Box Plot of Daily Return % — {STOCK_NAME}")
plt.ylabel("Daily Return (%)")
plt.grid(True, axis='y', linestyle='--', alpha=0.7)
plt.tight_layout()
plt.savefig(f"{OUTPUT_DIR}/plot_boxplot_returns.png", dpi=120)
plt.close()

# ═══════════════════════════════════════════════════════════════════════════
# PLOT 5 — MACD Chart
# ═══════════════════════════════════════════════════════════════════════════
fig, ax = plt.subplots(2, 1, figsize=(14, 8), sharex=True,
                        gridspec_kw={'height_ratios': [2, 1]})
ax[0].plot(df2['Date'], df2['Close'], color='navy', linewidth=1, label='Close')
ax[0].set_title(f"Price & MACD — {STOCK_NAME}")
ax[0].set_ylabel(f"Price ({CURRENCY})")
ax[0].legend()
ax[0].grid(True, alpha=0.3)
ax[1].plot(df2['Date'], df2['MACD'],        color='blue',  linewidth=1, label='MACD')
ax[1].plot(df2['Date'], df2['MACD_Signal'], color='red',   linewidth=1, label='Signal')
ax[1].axhline(0, color='black', linewidth=0.5, linestyle='--')
ax[1].set_ylabel("MACD")
ax[1].legend()
ax[1].grid(True, alpha=0.3)
plt.xticks(rotation=45)
plt.tight_layout()
plt.savefig(f"{OUTPUT_DIR}/plot_macd.png", dpi=120)
plt.close()

# ═══════════════════════════════════════════════════════════════════════════
# PLOT 6 — RSI Chart
# ═══════════════════════════════════════════════════════════════════════════
plt.figure(figsize=(14, 4))
plt.plot(df2['Date'], df2['RSI'], color='purple', linewidth=1)
plt.axhline(70, color='red',   linestyle='--', linewidth=0.8, label='Overbought (70)')
plt.axhline(30, color='green', linestyle='--', linewidth=0.8, label='Oversold (30)')
plt.fill_between(df2['Date'], df2['RSI'], 70,
                 where=(df2['RSI'] >= 70), alpha=0.3, color='red')
plt.fill_between(df2['Date'], df2['RSI'], 30,
                 where=(df2['RSI'] <= 30), alpha=0.3, color='green')
plt.title(f"RSI (14-Day) — {STOCK_NAME}")
plt.ylabel("RSI")
plt.legend()
plt.grid(True, alpha=0.3)
plt.xticks(rotation=45)
plt.tight_layout()
plt.savefig(f"{OUTPUT_DIR}/plot_rsi.png", dpi=120)
plt.close()

# ═══════════════════════════════════════════════════════════════════════════
# PLOT 7 — Bollinger Bands
# ═══════════════════════════════════════════════════════════════════════════
plt.figure(figsize=(14, 6))
plt.plot(df2['Date'], df2['Close'], color='navy',  linewidth=1,   label='Close')
plt.plot(df2['Date'], df2['MA20'],  color='blue',  linewidth=0.8, linestyle='--', label='MA20')
plt.plot(df2['Date'], df2['Upper'], color='orange',linewidth=0.8, label='Upper Band')
plt.plot(df2['Date'], df2['Lower'], color='orange',linewidth=0.8, label='Lower Band')
plt.fill_between(df2['Date'], df2['Upper'], df2['Lower'],
                 alpha=0.15, color='orange')
plt.title(f"Bollinger Bands (20-Day, ±2σ) — {STOCK_NAME}")
plt.ylabel(f"Price ({CURRENCY})")
plt.legend()
plt.grid(True, alpha=0.3)
plt.xticks(rotation=45)
plt.tight_layout()
plt.savefig(f"{OUTPUT_DIR}/plot_bollinger.png", dpi=120)
plt.close()

# ═══════════════════════════════════════════════════════════════════════════
# COMPUTE SUMMARY STATS → JSON for Word report generation
# ═══════════════════════════════════════════════════════════════════════════
ret = df['Daily_Return_%'].dropna()
latest = df2.iloc[-1]
earliest = df2.iloc[0]

summary = {
    "stock_name":        STOCK_NAME,
    "currency":          CURRENCY,
    "date_start":        str(df['Date'].iloc[0]),
    "date_end":          str(df['Date'].iloc[-1]),
    "total_rows":        len(df),
    "price_start":       round(float(df['Close'].iloc[0]), 2),
    "price_end":         round(float(df['Close'].iloc[-1]), 2),
    "price_pct_change":  round((float(df['Close'].iloc[-1]) / float(df['Close'].iloc[0]) - 1) * 100, 1),
    "daily_ret_mean":    round(float(ret.mean()), 4),
    "daily_ret_std":     round(float(ret.std()), 4),
    "daily_ret_max":     round(float(ret.max()), 4),
    "daily_ret_min":     round(float(ret.min()), 4),
    "daily_ret_median":  round(float(ret.median()), 4),
    "daily_range_mean":  round(float(df['Daily_Range'].mean()), 4),
    "vol_mean":          round(float(df['Volume'].mean()), 0),
    "vol_max":           round(float(df['Volume'].max()), 0),
    "latest_close":      round(float(latest['Close']), 2),
    "latest_ma20":       round(float(latest['MA20']), 4),
    "latest_ma50":       round(float(latest['MA50']), 4),
    "latest_ma200":      round(float(latest['MA200']), 4),
    "latest_macd":       round(float(latest['MACD']), 4),
    "latest_macd_signal":round(float(latest['MACD_Signal']), 4),
    "latest_rsi":        round(float(latest['RSI']), 2),
    "latest_upper":      round(float(latest['Upper']), 4),
    "latest_lower":      round(float(latest['Lower']), 4),
    "latest_std20":      round(float(latest['STD20']), 4),
    "golden_cross_count":len(golden_crosses),
    "death_cross_count": len(death_crosses),
    "is_golden_cross":   bool(latest['Cross_Signal'] == 1),
    "price_above_ma50":  bool(latest['Close'] > latest['MA50']),
    "price_above_ma200": bool(latest['Close'] > latest['MA200']),
    "macd_bullish":      bool(latest['MACD'] > latest['MACD_Signal']),
    "rsi_zone":          "Overbought" if latest['RSI'] > 70 else ("Oversold" if latest['RSI'] < 30 else "Neutral"),
    "bb_position":       "Upper" if latest['Close'] > latest['Upper'] else ("Lower" if latest['Close'] < latest['Lower'] else "Middle"),
}

with open(f"{OUTPUT_DIR}/eda_summary.json", "w") as f:
    json.dump(summary, f, indent=2)

print("EDA pipeline complete. Outputs saved to:", OUTPUT_DIR)
print(json.dumps(summary, indent=2))
```

**How to use:**
1. Copy the script to `/home/claude/eda_pipeline.py`
2. Update `CSV_PATH`, `STOCK_NAME`, and `CURRENCY` at the top
3. Run: `python3 /home/claude/eda_pipeline.py`
4. Read the printed `eda_summary.json` — use all values in the Word report

---

## Step 3 — Generate the Word Report

After the pipeline runs and you have `eda_summary.json`, generate the Word document
using the script template at `scripts/generate_report.js`.

**Setup:**
```bash
npm list -g docx 2>/dev/null | grep docx || npm install -g docx
```

**Template usage:**
Copy `scripts/generate_report.js` to `/home/claude/generate_report.js`,
then update the `SUMMARY` constant at the top with the parsed `eda_summary.json`
values, then run:

```bash
node /home/claude/generate_report.js
```

The script produces:
`/mnt/user-data/outputs/{STOCK_NAME}_EDA_Report.docx`

See `scripts/generate_report.js` for the complete Word generation template.

---

## Step 4 — Validate the Document

```bash
python /mnt/skills/public/docx/scripts/office/validate.py \
    /mnt/user-data/outputs/{STOCK_NAME}_EDA_Report.docx
```

Fix any validation errors before delivery.

---

## Step 5 — Deliver

```bash
# File is already in /mnt/user-data/outputs/
# Call present_files with the path
```

After presenting the file, give the user a concise text summary of the top 5–7
inferences drawn from the EDA, covering:
1. Long-term price trend and total appreciation
2. Daily return distribution characteristics
3. Moving average alignment and crossover status
4. MACD momentum signal
5. RSI zone (overbought / neutral / oversold)
6. Bollinger Band position
7. Volume trend observation

---

## Inference Generation Rules

When writing inferences in the Word report, always derive them dynamically
from the `eda_summary.json` values. Use the logic table below:

### Price Trend
- If `price_pct_change > 100`: "Strong long-term uptrend — stock appreciated {X}% over the analysis period"
- If `price_pct_change > 0`: "Moderate positive trend — stock gained {X}% over the analysis period"
- If `price_pct_change < 0`: "Long-term downtrend — stock declined {X}% over the analysis period"

### Moving Average Signal
- Price above MA20, MA50, MA200: "Strongly bullish — all three MAs confirm uptrend"
- Price above MA50 and MA200 but below MA20: "Bullish medium-term, short-term pullback"
- Price below MA50 but above MA200: "Caution — medium-term weakness within long-term uptrend"
- Price below all three: "Bearish — all MAs signal downtrend"

### Golden/Death Cross
- `is_golden_cross = True`: "Golden Cross active (MA50 > MA200) — bullish structural alignment"
- `is_golden_cross = False`: "Death Cross active (MA50 < MA200) — bearish structural signal"

### MACD Signal
- `macd_bullish = True` and `latest_macd > 0`: "Strong bullish momentum — MACD positive and above signal line"
- `macd_bullish = True` and `latest_macd < 0`: "Recovering — MACD below zero but crossing above signal line"
- `macd_bullish = False` and `latest_macd > 0`: "Momentum fading — MACD positive but rolling below signal"
- `macd_bullish = False` and `latest_macd < 0`: "Bearish momentum — MACD negative and below signal line"

### RSI Zone
- `rsi_zone = "Overbought"`: "Caution — RSI above 70, overbought; watch for reversal"
- `rsi_zone = "Oversold"`: "Opportunity — RSI below 30, oversold; potential bounce zone"
- `rsi_zone = "Neutral"`: "RSI in neutral zone — no extreme momentum signal"

### Bollinger Band Position
- `bb_position = "Upper"`: "Price near/above upper band — overbought on short-term volatility basis"
- `bb_position = "Lower"`: "Price near/below lower band — oversold on short-term volatility basis"
- `bb_position = "Middle"`: "Price within bands — no extreme Bollinger signal; range-bound"

### Daily Return Distribution
- If `|daily_ret_min| > daily_ret_max`: "Slight negative skew — downside tail risk exceeds upside"
- If `daily_ret_max > |daily_ret_min|`: "Slight positive skew — upside tail is larger"
- If `daily_ret_std > 2`: "High daily volatility"
- If `daily_ret_std < 1`: "Low daily volatility"

---

## Edge Cases & Error Handling

- **Missing MA200 (< 200 rows):** Skip Golden/Death Cross section; note insufficient history
- **Volume stored as string with commas:** Pipeline auto-handles (`.str.replace(',', '')`)
- **Date column format variations:** Use `pd.to_datetime(df['Date'], infer_datetime_format=True)`
- **Missing Close values:** Drop NaN rows before computing indicators
- **Negative RSI or RSI > 100:** avg_loss is zero — add `+ 1e-9` to avg_loss before division
- **Less than 20 rows:** Warn user; MA20 and all derived indicators cannot be computed
- **Non-Indian stocks:** Change `CURRENCY` to `$`, `€`, `£` etc. as appropriate

---

## File Output Naming Convention

```
{STOCK_NAME}_EDA_Report.docx
```

Examples:
- `SAIL_EDA_Report.docx`
- `RELIANCE_EDA_Report.docx`
- `AAPL_EDA_Report.docx`

---

## References

- `references/column-map.md` — common CSV column aliases and how to normalise them
- `references/indicator-formulas.md` — exact formulas for all 6 technical indicators
- `scripts/generate_report.js` — complete Word document generation template

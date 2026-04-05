# =============================================================================
#  STOCK EDA — Full Exploratory Data Analysis Script
#  Stock  : STOCK
#  Source : SAIL_CSV.csv
#
#  HOW TO RUN
#  ----------
#  1. Place this file in the SAME folder as SAIL_CSV.csv
#  2. Install dependencies (one-time):
#       pip install pandas numpy matplotlib seaborn
#  3. Run:
#       python SAIL_EDA.py
#
#  OUTPUTS (saved to ./eda_outputs/ next to this script)
#  -------------------------------------------------------
#  plot_histogram_returns.png  — Daily return % distribution
#  plot_moving_averages.png    — Price with MA20 / MA50 / MA200
#  plot_volume_scatter.png     — Volume vs Daily Return scatter
#  plot_boxplot_returns.png    — Box plot of daily returns
#  plot_macd.png               — MACD & Signal line chart
#  plot_rsi.png                — RSI (14-day) with overbought/oversold bands
#  plot_bollinger.png          — Bollinger Bands (20-day, ±2σ)
#
#  All charts also display interactively when the script runs.
# =============================================================================

import os
import warnings
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns

warnings.filterwarnings('ignore')

# ── CONFIG ────────────────────────────────────────────────────────────────────
CSV_PATH   = 'SAIL_CSV.csv'   # must be in the same folder as this script
STOCK_NAME = 'SAIL'           # used in chart titles and output filenames
CURRENCY   = '₹'               # change to '$', '€', '£' etc. if needed
OUTPUT_DIR = './eda_outputs'   # folder where PNG charts are saved
# ─────────────────────────────────────────────────────────────────────────────

os.makedirs(OUTPUT_DIR, exist_ok=True)

# ── SECTION 1: LOAD & CLEAN DATA ─────────────────────────────────────────────
print("=" * 60)
print(f"  {STOCK_NAME} — Stock EDA Pipeline")
print("=" * 60)
print(f"\n[1/7] Loading data from '{CSV_PATH}' ...")

df = pd.read_csv(CSV_PATH)

# Auto-normalise column names (handles common aliases)
df.columns = [c.strip() for c in df.columns]
col_map = {}
for c in df.columns:
    cl = c.lower().replace(' ', '_')
    if   cl in ('date', 'time', 'datetime'):                          col_map[c] = 'Date'
    elif cl in ('open', 'open_price'):                                col_map[c] = 'Open'
    elif cl in ('high', 'high_price', 'day_high'):                    col_map[c] = 'High'
    elif cl in ('low',  'low_price',  'day_low'):                     col_map[c] = 'Low'
    elif cl in ('close', 'adj_close', 'adj close',
                'close_price', 'last', 'last_price',
                'ltp', 'last_traded_price'):                          col_map[c] = 'Close'
    elif cl in ('volume', 'vol', 'shares_traded',
                'no_of_shares', 'quantity'):                          col_map[c] = 'Volume'
df.rename(columns=col_map, inplace=True)

# Clean Volume — some Indian data sources store it with commas ("1,60,60,150")
if df['Volume'].dtype == object:
    df['Volume'] = df['Volume'].str.replace(',', '', regex=False).astype(float)

# Coerce price columns to numeric
for col in ('Close', 'Open', 'High', 'Low'):
    df[col] = pd.to_numeric(df[col], errors='coerce')

print(f"    Loaded {len(df):,} rows  |  {df['Date'].iloc[0]}  →  {df['Date'].iloc[-1]}")
print(f"    Columns: {list(df.columns)}")


# ── SECTION 2: FEATURE ENGINEERING ──────────────────────────────────────────
print("\n[2/7] Engineering features ...")

df['Daily_Return_%'] = df['Close'].pct_change() * 100
df['Daily_Range']    = df['High'] - df['Low']
df['Price_change']   = df['Close'] - df['Open']

print(f"    Daily Return — mean: {df['Daily_Return_%'].mean():.4f}%  "
      f"std: {df['Daily_Return_%'].std():.4f}%  "
      f"max: {df['Daily_Return_%'].max():.4f}%  "
      f"min: {df['Daily_Return_%'].min():.4f}%")


# ── SECTION 3: MOVING AVERAGES ────────────────────────────────────────────────
print("\n[3/7] Computing moving averages (MA20, MA50, MA200) ...")

df['MA20']  = df['Close'].rolling(window=20).mean()
df['MA50']  = df['Close'].rolling(window=50).mean()
df['MA200'] = df['Close'].rolling(window=200).mean()

# Work on rows where MA200 is available (at least 200 data points)
df1 = df.dropna(subset=['MA200']).copy()

# Golden Cross / Death Cross detection
df1['Cross_Signal'] = (df1['MA50'] > df1['MA200']).astype(int)
df1['Crossover']    = df1['Cross_Signal'].diff()
golden_crosses = df1[df1['Crossover'] ==  1]
death_crosses  = df1[df1['Crossover'] == -1]

print(f"    Golden Crosses: {len(golden_crosses)}  |  Death Crosses: {len(death_crosses)}")
current_regime = "Golden Cross (Bullish)" if df1['Cross_Signal'].iloc[-1] == 1 else "Death Cross (Bearish)"
print(f"    Current regime: {current_regime}")


# ── SECTION 4: MACD ────────────────────────────────────────────────────────
print("\n[4/7] Computing MACD (12, 26, 9) ...")

df1['EMA12']       = df1['Close'].ewm(span=12, adjust=False).mean()
df1['EMA26']       = df1['Close'].ewm(span=26, adjust=False).mean()
df1['MACD']        = df1['EMA12'] - df1['EMA26']
df1['MACD_Signal'] = df1['MACD'].ewm(span=9, adjust=False).mean()

latest_macd   = df1['MACD'].iloc[-1]
latest_signal = df1['MACD_Signal'].iloc[-1]
macd_status   = "Bullish (MACD above Signal)" if latest_macd > latest_signal else "Bearish (MACD below Signal)"
print(f"    Latest MACD: {latest_macd:.4f}  |  Signal: {latest_signal:.4f}  |  {macd_status}")


# ── SECTION 5: RSI ────────────────────────────────────────────────────────
print("\n[5/7] Computing RSI (14-day) ...")

delta    = df1['Close'].diff()
gain     = delta.where(delta > 0, 0)
loss     = -delta.where(delta < 0, 0)
avg_gain = gain.rolling(14).mean()
avg_loss = loss.rolling(14).mean()
rs       = avg_gain / (avg_loss + 1e-9)   # +1e-9 prevents division by zero
df1['RSI'] = 100 - (100 / (1 + rs))

latest_rsi = df1['RSI'].iloc[-1]
rsi_zone   = ("Overbought (>70)" if latest_rsi > 70
              else "Oversold (<30)" if latest_rsi < 30
              else "Neutral (30–70)")
print(f"    Latest RSI: {latest_rsi:.2f}  |  Zone: {rsi_zone}")


# ── SECTION 6: BOLLINGER BANDS ────────────────────────────────────────────
print("\n[6/7] Computing Bollinger Bands (20-day, ±2σ) ...")

df1['MA20']  = df1['Close'].rolling(20).mean()
df1['STD20'] = df1['Close'].rolling(20).std()
df1['Upper'] = df1['MA20'] + (2 * df1['STD20'])
df1['Lower'] = df1['MA20'] - (2 * df1['STD20'])

# Final clean dataframe — drop any remaining NaNs
df2 = df1.dropna().copy()

latest       = df2.iloc[-1]
bb_position  = ("Above Upper Band" if latest['Close'] > latest['Upper']
                else "Below Lower Band" if latest['Close'] < latest['Lower']
                else "Within Bands (Middle)")
print(f"    Upper: {CURRENCY}{latest['Upper']:.2f}  "
      f"MA20: {CURRENCY}{latest['MA20']:.2f}  "
      f"Lower: {CURRENCY}{latest['Lower']:.2f}")
print(f"    Price position: {bb_position}")


# ── SECTION 7: CHARTS ─────────────────────────────────────────────────────
print(f"\n[7/7] Generating charts (saved to '{OUTPUT_DIR}/' and displayed) ...")

# ── Chart 1: Histogram of Daily Returns ──────────────────────────────────────
plt.figure(figsize=(10, 6))
sns.histplot(df['Daily_Return_%'].dropna(), bins=50, kde=True, color='steelblue')
plt.title(f"Histogram of Daily Return % — {STOCK_NAME}", fontsize=14)
plt.xlabel("Daily Return (%)")
plt.ylabel("Frequency")
plt.grid(True, alpha=0.4)
plt.tight_layout()
plt.savefig(f"{OUTPUT_DIR}/plot_histogram_returns.png", dpi=120)
plt.show()
plt.close()

# ── Chart 2: Price with Moving Averages ──────────────────────────────────────
plt.figure(figsize=(14, 6))
plt.plot(df2['Date'], df2['Close'], label='Close Price', color='navy',  linewidth=1.2)
plt.plot(df2['Date'], df2['MA20'],  label='MA20 (Short)',color='red',   linewidth=1, linestyle='--')
plt.plot(df2['Date'], df2['MA50'],  label='MA50 (Med)',  color='green', linewidth=1, linestyle='--')
plt.plot(df2['Date'], df2['MA200'], label='MA200 (Long)',color='orange',linewidth=1.2, linestyle='-.')
# Mark crossovers
if len(golden_crosses):
    plt.scatter(golden_crosses['Date'], golden_crosses['Close'],
                color='lime', s=80, zorder=5, label='Golden Cross ▲', marker='^')
if len(death_crosses):
    plt.scatter(death_crosses['Date'], death_crosses['Close'],
                color='red', s=80, zorder=5, label='Death Cross ▼', marker='v')
plt.title(f"Price & Moving Averages — {STOCK_NAME}", fontsize=14)
plt.xlabel("Date")
plt.ylabel(f"Price ({CURRENCY})")
plt.legend(fontsize=8)
plt.grid(True, alpha=0.4)
plt.xticks(rotation=45)
plt.tight_layout()
plt.savefig(f"{OUTPUT_DIR}/plot_moving_averages.png", dpi=120)
plt.show()
plt.close()

# ── Chart 3: Volume vs Daily Return Scatter ───────────────────────────────────
dfs = df.dropna(subset=['Daily_Return_%', 'Volume'])
plt.figure(figsize=(10, 6))
sns.scatterplot(x='Volume', y='Daily_Return_%', data=dfs, alpha=0.45, color='teal')
plt.title(f"Volume vs Daily Return % — {STOCK_NAME}", fontsize=14)
plt.xlabel("Volume (shares)")
plt.ylabel("Daily Return (%)")
plt.grid(True, alpha=0.4)
plt.tight_layout()
plt.savefig(f"{OUTPUT_DIR}/plot_volume_scatter.png", dpi=120)
plt.show()
plt.close()

# ── Chart 4: Box Plot of Daily Returns ───────────────────────────────────────
plt.figure(figsize=(8, 6))
sns.boxplot(y=df['Daily_Return_%'].dropna(), color='skyblue')
plt.title(f"Box Plot of Daily Return % — {STOCK_NAME}", fontsize=14)
plt.ylabel("Daily Return (%)")
plt.grid(True, axis='y', linestyle='--', alpha=0.7)
plt.tight_layout()
plt.savefig(f"{OUTPUT_DIR}/plot_boxplot_returns.png", dpi=120)
plt.show()
plt.close()

# ── Chart 5: MACD ─────────────────────────────────────────────────────────────
fig, (ax1, ax2) = plt.subplots(2, 1, figsize=(14, 8), sharex=True,
                                gridspec_kw={'height_ratios': [2, 1]})
ax1.plot(df2['Date'], df2['Close'], color='navy', linewidth=1, label='Close')
ax1.set_title(f"Price & MACD — {STOCK_NAME}", fontsize=14)
ax1.set_ylabel(f"Price ({CURRENCY})")
ax1.legend(fontsize=9)
ax1.grid(True, alpha=0.3)

ax2.plot(df2['Date'], df2['MACD'],        color='blue', linewidth=1, label='MACD')
ax2.plot(df2['Date'], df2['MACD_Signal'], color='red',  linewidth=1, label='Signal Line')
# MACD histogram bars
macd_hist = df2['MACD'] - df2['MACD_Signal']
ax2.bar(df2['Date'], macd_hist,
        color=macd_hist.apply(lambda x: 'green' if x >= 0 else 'red'),
        alpha=0.4, label='Histogram')
ax2.axhline(0, color='black', linewidth=0.5, linestyle='--')
ax2.set_ylabel("MACD")
ax2.legend(fontsize=9)
ax2.grid(True, alpha=0.3)
plt.xticks(rotation=45)
plt.tight_layout()
plt.savefig(f"{OUTPUT_DIR}/plot_macd.png", dpi=120)
plt.show()
plt.close()

# ── Chart 6: RSI ──────────────────────────────────────────────────────────────
plt.figure(figsize=(14, 4))
plt.plot(df2['Date'], df2['RSI'], color='purple', linewidth=1, label='RSI (14)')
plt.axhline(70, color='red',   linestyle='--', linewidth=0.8, label='Overbought (70)')
plt.axhline(30, color='green', linestyle='--', linewidth=0.8, label='Oversold (30)')
plt.axhline(50, color='grey',  linestyle=':',  linewidth=0.6)
plt.fill_between(df2['Date'], df2['RSI'], 70,
                 where=(df2['RSI'] >= 70), alpha=0.25, color='red',   label='Overbought zone')
plt.fill_between(df2['Date'], df2['RSI'], 30,
                 where=(df2['RSI'] <= 30), alpha=0.25, color='green', label='Oversold zone')
plt.title(f"RSI (14-Day) — {STOCK_NAME}", fontsize=14)
plt.ylabel("RSI")
plt.ylim(0, 100)
plt.legend(fontsize=8)
plt.grid(True, alpha=0.3)
plt.xticks(rotation=45)
plt.tight_layout()
plt.savefig(f"{OUTPUT_DIR}/plot_rsi.png", dpi=120)
plt.show()
plt.close()

# ── Chart 7: Bollinger Bands ──────────────────────────────────────────────────
plt.figure(figsize=(14, 6))
plt.plot(df2['Date'], df2['Close'], color='navy',   linewidth=1.2, label='Close Price')
plt.plot(df2['Date'], df2['MA20'],  color='blue',   linewidth=0.8, linestyle='--', label='MA20 (Middle Band)')
plt.plot(df2['Date'], df2['Upper'], color='orange', linewidth=0.8, label='Upper Band (+2σ)')
plt.plot(df2['Date'], df2['Lower'], color='orange', linewidth=0.8, label='Lower Band (−2σ)')
plt.fill_between(df2['Date'], df2['Upper'], df2['Lower'],
                 alpha=0.12, color='orange', label='Bollinger Range')
plt.title(f"Bollinger Bands (20-Day, ±2σ) — {STOCK_NAME}", fontsize=14)
plt.xlabel("Date")
plt.ylabel(f"Price ({CURRENCY})")
plt.legend(fontsize=8)
plt.grid(True, alpha=0.3)
plt.xticks(rotation=45)
plt.tight_layout()
plt.savefig(f"{OUTPUT_DIR}/plot_bollinger.png", dpi=120)
plt.show()
plt.close()


# ── SUMMARY REPORT (printed to terminal) ─────────────────────────────────────
print("\n" + "=" * 60)
print(f"  EDA SUMMARY — {STOCK_NAME}")
print("=" * 60)

price_pct = round((float(df['Close'].iloc[-1]) / float(df['Close'].iloc[0]) - 1) * 100, 1)
ret = df['Daily_Return_%'].dropna()

rows = [
    ("Dataset",              f"{len(df):,} sessions  |  {df['Date'].iloc[0]} → {df['Date'].iloc[-1]}"),
    ("Price Start",          f"{CURRENCY}{df['Close'].iloc[0]:.2f}"),
    ("Price End",            f"{CURRENCY}{df['Close'].iloc[-1]:.2f}"),
    ("Total Appreciation",   f"{price_pct:+.1f}%"),
    ("Daily Return — Mean",  f"{ret.mean():.4f}%"),
    ("Daily Return — Std",   f"{ret.std():.4f}%"),
    ("Daily Return — Max",   f"{ret.max():.4f}%"),
    ("Daily Return — Min",   f"{ret.min():.4f}%"),
    ("Latest Close",         f"{CURRENCY}{latest['Close']:.2f}"),
    ("Latest MA20",          f"{CURRENCY}{latest['MA20']:.2f}  ({'above' if latest['Close'] > latest['MA20'] else 'below'})"),
    ("Latest MA50",          f"{CURRENCY}{latest['MA50']:.2f}  ({'above' if latest['Close'] > latest['MA50'] else 'below'})"),
    ("Latest MA200",         f"{CURRENCY}{latest['MA200']:.2f}  ({'above' if latest['Close'] > latest['MA200'] else 'below'})"),
    ("Crossover Status",     current_regime),
    ("Golden Crosses",       str(len(golden_crosses))),
    ("Death Crosses",        str(len(death_crosses))),
    ("Latest MACD",          f"{latest_macd:.4f}  ({macd_status})"),
    ("Latest RSI",           f"{latest_rsi:.2f}  ({rsi_zone})"),
    ("Bollinger Upper",      f"{CURRENCY}{latest['Upper']:.2f}"),
    ("Bollinger Lower",      f"{CURRENCY}{latest['Lower']:.2f}"),
    ("BB Price Position",    bb_position),
    ("Avg Daily Volume",     f"{df['Volume'].mean():,.0f} shares"),
    ("Peak Daily Volume",    f"{df['Volume'].max():,.0f} shares"),
]

for label, value in rows:
    print(f"  {label:<25} {value}")

print("\n" + "=" * 60)
print(f"  Charts saved to: {os.path.abspath(OUTPUT_DIR)}/")
print("=" * 60)

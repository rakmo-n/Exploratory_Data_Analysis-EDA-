# Technical Indicator Formulas Reference

All formulas used in the EDA-maker pipeline, directly corresponding to the
original SAIL_EDA_SIP_Interim.ipynb notebook cells.

---

## Feature Engineering (Cell 3)

```python
df['Daily_Return_%'] = df['Close'].pct_change() * 100
df['Daily_Range']    = df['High'] - df['Low']
df['Price_change']   = df['Close'] - df['Open']
```

**Interpretation:**
- `Daily_Return_%`: percentage change in close price from previous session
- `Daily_Range`: intraday spread; proxy for daily volatility
- `Price_change`: close minus open; positive = bullish candle, negative = bearish

---

## Moving Averages (Cell 7)

```python
df['MA20']  = df['Close'].rolling(window=20).mean()
df['MA50']  = df['Close'].rolling(window=50).mean()
df['MA200'] = df['Close'].rolling(window=200).mean()
```

**Interpretation:**
- MA20: short-term trend (~1 month); reactive to recent price
- MA50: medium-term trend (~2.5 months); filters short-term noise
- MA200: long-term structural trend (~10 months); widely watched by institutions
- Price above all three = bullish alignment
- Price below all three = bearish alignment

**Minimum rows needed:**
- MA20: 20 rows
- MA50: 50 rows
- MA200: 200 rows

---

## Golden Cross / Death Cross (Cell 14)

```python
df1['Cross_Signal'] = (df1['MA50'] > df1['MA200']).astype(int)
df1['Crossover']    = df1['Cross_Signal'].diff()

golden_crosses = df1[df1['Crossover'] == 1]   # MA50 crosses ABOVE MA200
death_crosses  = df1[df1['Crossover'] == -1]  # MA50 crosses BELOW MA200
```

**Interpretation:**
- Golden Cross (Crossover = 1): long-term bullish signal; historically precedes uptrends
- Death Cross (Crossover = -1): long-term bearish signal; historically precedes downtrends
- `is_golden_cross = True` if latest `Cross_Signal == 1`

---

## MACD — Moving Average Convergence Divergence (Cell 17)

```python
df1['EMA12']       = df1['Close'].ewm(span=12, adjust=False).mean()
df1['EMA26']       = df1['Close'].ewm(span=26, adjust=False).mean()
df1['MACD']        = df1['EMA12'] - df1['EMA26']
df1['MACD_Signal'] = df1['MACD'].ewm(span=9, adjust=False).mean()
```

**Parameters:** EMA(12), EMA(26), Signal EMA(9) — standard MACD settings

**Interpretation:**
- MACD > 0: short-term momentum above medium-term (bullish)
- MACD < 0: short-term momentum below medium-term (bearish)
- MACD crosses above Signal line: bullish trigger
- MACD crosses below Signal line: bearish trigger
- MACD histogram (MACD - Signal): momentum divergence indicator

---

## RSI — Relative Strength Index, 14-Day (Cell 18)

```python
delta    = df1['Close'].diff()
gain     = delta.where(delta > 0, 0)
loss     = -delta.where(delta < 0, 0)

avg_gain = gain.rolling(14).mean()
avg_loss = loss.rolling(14).mean()

rs       = avg_gain / avg_loss
df1['RSI'] = 100 - (100 / (1 + rs))
```

**Edge case fix (zero avg_loss):**
```python
rs = avg_gain / (avg_loss + 1e-9)   # prevent division by zero
```

**Interpretation:**
- RSI > 70: Overbought — potential reversal downward
- RSI < 30: Oversold — potential reversal upward
- RSI 30–70: Neutral zone — no extreme signal
- RSI = 50: equal upward and downward momentum

---

## Bollinger Bands — 20-Day, ±2 Standard Deviations (Cell 19)

```python
df1['MA20']  = df1['Close'].rolling(20).mean()
df1['STD20'] = df1['Close'].rolling(20).std()
df1['Upper'] = df1['MA20'] + (2 * df1['STD20'])
df1['Lower'] = df1['MA20'] - (2 * df1['STD20'])
```

**Interpretation:**
- Upper Band: price above this = overbought on volatility basis
- Lower Band: price below this = oversold on volatility basis
- Band squeeze (narrow STD20): low volatility; often precedes breakout
- Band expansion (wide STD20): high volatility phase
- Price touching Upper Band during uptrend: strength confirmation
- Price touching Lower Band during downtrend: weakness confirmation

---

## Volume Analysis

No rolling formula — use raw Volume with these heuristics:

```python
vol_mean = df['Volume'].mean()
vol_max  = df['Volume'].max()

# High volume day = volume > 1.5x average
high_volume_days = df[df['Volume'] > 1.5 * vol_mean]
```

**Interpretation:**
- Volume expanding with price rise: strong uptrend confirmation
- Volume expanding with price fall: strong downtrend confirmation
- Volume shrinking with price rise: weak rally; possible reversal
- Low volume days typically produce muted price changes

---

## Daily Return Statistics

```python
ret = df['Daily_Return_%'].dropna()

mean   = ret.mean()     # expected daily return
std    = ret.std()      # daily volatility
max_r  = ret.max()      # largest single-day gain
min_r  = ret.min()      # largest single-day loss
median = ret.median()   # typical day
iqr    = ret.quantile(0.75) - ret.quantile(0.25)   # interquartile range
```

**Annualisation (for reference):**
```python
annual_return = mean * 252         # 252 trading days
annual_vol    = std * (252 ** 0.5) # annualised volatility
sharpe        = annual_return / annual_vol  # risk-adjusted return (approx)
```

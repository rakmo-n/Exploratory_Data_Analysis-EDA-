# Column Map Reference

Common CSV column name aliases encountered in OHLCV data files.
The pipeline auto-normalises these to standard names: `Date, Open, High, Low, Close, Volume`.

## Date Column Aliases
| Raw Name           | Normalised To |
|--------------------|---------------|
| date               | Date          |
| time               | Date          |
| datetime           | Date          |
| Date               | Date          |
| DATE               | Date          |
| Timestamp          | Date          |
| timestamp          | Date          |
| trading_date       | Date          |

## Open Column Aliases
| Raw Name           | Normalised To |
|--------------------|---------------|
| open               | Open          |
| open_price         | Open          |
| Open Price         | Open          |
| OPEN               | Open          |

## High Column Aliases
| Raw Name           | Normalised To |
|--------------------|---------------|
| high               | High          |
| high_price         | High          |
| High Price         | High          |
| HIGH               | High          |
| day_high           | High          |

## Low Column Aliases
| Raw Name           | Normalised To |
|--------------------|---------------|
| low                | Low           |
| low_price          | Low           |
| Low Price          | Low           |
| LOW                | Low           |
| day_low            | Low           |

## Close Column Aliases
| Raw Name           | Normalised To |
|--------------------|---------------|
| close              | Close         |
| Close Price        | Close         |
| CLOSE              | Close         |
| Adj Close          | Close         |
| adj_close          | Close         |
| adjusted_close     | Close         |
| last               | Close         |
| Last Price         | Close         |
| ltp                | Close         |
| LTP                | Close         |
| last_traded_price  | Close         |

## Volume Column Aliases
| Raw Name           | Normalised To |
|--------------------|---------------|
| volume             | Volume        |
| vol                | Volume        |
| VOLUME             | Volume        |
| shares_traded      | Volume        |
| Shares Traded      | Volume        |
| trade_volume       | Volume        |
| quantity           | Volume        |
| No. of Shares      | Volume        |
| no_of_shares       | Volume        |

## Volume Cleaning
Some Indian stock data sources format Volume with commas (e.g., `1,60,60,150`).
The pipeline handles this automatically:
```python
if df['Volume'].dtype == object:
    df['Volume'] = df['Volume'].str.replace(',', '').astype(float)
```

## Currency Detection Heuristics
| Filename contains | Likely Currency |
|-------------------|-----------------|
| NSE, BSE, India   | ₹               |
| US, NYSE, NASDAQ  | $               |
| LSE, London       | £               |
| EUR, DAX, CAC     | €               |
| Default           | ₹               |


EDA(Exploratory Data Analysis ) using Claude Skills.
----------------------------------------------------
====================================================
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

How to use this in claude?
----------------------------
whenever a user uploads a stock CSV file and asks to: "perform EDA",
  "analyse this stock", "run EDA on this CSV", "generate EDA report", "do
  technical analysis on my CSV", or any similar variation,the skill is triggered.

# EDA-Maker Skill

Performs full stock EDA on any OHLCV CSV file and produces a professional
Word report of all inferences and conclusions.

SOURCE CODE---
1)#SAIL_csv--> dataset used to perform the EDA.
  #Data ranges from year [2016-2026]
  #OHLCV Dataset is acquired from NSE(National Stock Exchage)Website--- https://www.nseindia.com/
       
2)Python code is executed using the SAIL_csv datset in Google Collab

Claude Skills---

3)Claude skill reads the Python file that performs EDA and makes a skill named -- eda_maker

3)The skill generates report of EDA performed in a [Word file] about the stock

4)"eda_maker" skill takes User input for OHLCV dataset and operates on following types of currencies.

| Filename contains | Likely Currency |
|-------------------|-----------------|
| NSE, BSE, India   | ₹               |
| US, NYSE, NASDAQ  | $               |
| LSE, London       | £               |
| EUR, DAX, CAC     | €               |
| Default           | ₹               |

NOTE:
This is a Project meant for Learning and experimenting.Don't use it to make real-world decisions.

--Have Fun and feel free to leave feedbacks!!

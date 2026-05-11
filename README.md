# Obesity & Demographic Factors in the United States

Interactive data visualization dashboard analyzing relationships between BMI and demographic factors using CDC NHANES data.

## Authors
Derrick Smith and Ryan Orr

## Dashboard Preview
![Dashboard Preview](images/dashboard.png)

## Overview
This project explores how demographic variables such as age, sex, race/ethnicity, and income-to-poverty ratio are associated with obesity trends in the United States.

The dashboard enables users to interactively filter and compare groups, helping reveal patterns across populations and highlight potential socioeconomic differences in health outcomes.

## Key Features
- Interactive bar charts for sex, race/ethnicity, and age groups  
- Linked filtering across all visualizations  
- Scatterplot showing BMI vs. income-to-poverty ratio  
- Highlighting system that preserves all data points while emphasizing selected groups  
- Consistent color encoding for race/ethnicity categories  

## Key Insight
The visualization suggests that obesity rates vary across demographic groups, with income-to-poverty ratio providing additional context for understanding disparities. Lower income levels tend to be associated with higher BMI in several groups.

## Tools & Technologies
- D3.js (v7)  
- JavaScript (ES6)  
- HTML/CSS  
- Data cleaning and transformation  
- CDC NHANES dataset  

## How to Run Locally
1. Clone the repository  
2. Navigate to the project folder  
3. Run a local server:
```bash
python3 -m http.server 8000
```
5. Open in your browser: http://localhost:8000

## Data Source
CDC NHANES dataset (via Kaggle)

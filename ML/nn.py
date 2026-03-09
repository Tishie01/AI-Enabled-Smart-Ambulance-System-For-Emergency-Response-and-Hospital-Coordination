import pandas as pd

# Sample dataset with 5 records
data = {
    "Age": [45, 60, 30, 72, 55],
    "Heart_Rate": [110, 95, 88, 120, 102],
    "BP_Systolic": [140, 150, 120, 160, 135],
    "BP_Diastolic": [90, 95, 80, 100, 85],
    "SpO2": [92, 88, 97, 85, 90],
    "Temperature": [38.2, 37.8, 36.9, 39.0, 37.5]
}

# Create dataframe
df = pd.DataFrame(data)

# Save CSV
df.to_csv("sample_vitals.csv", index=False)

print("CSV file 'sample_vitals.csv' created successfully!")
print(df)
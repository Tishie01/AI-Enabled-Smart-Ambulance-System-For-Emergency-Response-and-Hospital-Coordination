# dataload.py
import pandas as pd
from sklearn.preprocessing import LabelEncoder
from sklearn.model_selection import train_test_split
from config import DATA_PATH, TEST_SIZE, RANDOM_STATE

def load_data():
    df = pd.read_csv(DATA_PATH)

    # Features
    X = df[['Age','Heart_Rate','BP_Systolic','BP_Diastolic','SpO2','Temperature']]
    
    # Targets
    y_disease = df['Predicted_Disease']
    y_severity = df['Severity_Level']

    # Encode targets
    le_disease = LabelEncoder()
    le_severity = LabelEncoder()
    
    y_disease_encoded = le_disease.fit_transform(y_disease)
    y_severity_encoded = le_severity.fit_transform(y_severity)

    # Train-test split (same split for both targets)
    X_train, X_test, y_disease_train, y_disease_test, y_severity_train, y_severity_test = train_test_split(
        X, y_disease_encoded, y_severity_encoded, test_size=TEST_SIZE, random_state=RANDOM_STATE
    )

    return X_train, X_test, y_disease_train, y_disease_test, y_severity_train, y_severity_test, le_disease, le_severity

def load_data_single():
    """Simplified version if you only need the encoders"""
    df = pd.read_csv(DATA_PATH)
    
    le_disease = LabelEncoder()
    le_severity = LabelEncoder()
    
    le_disease.fit(df['Predicted_Disease'])
    le_severity.fit(df['Severity_Level'])
    
    return le_disease, le_severity
from modelunities import load_model, load_severity_model
import pandas as pd
from treatment_loader import get_treatment

def predict_disease(sample_vitals, le_disease):

    model = load_model()
    df = pd.DataFrame([sample_vitals])

    pred = model.predict(df)

    return le_disease.inverse_transform(pred)[0]


def predict_severity(sample_vitals, le_severity):

    model = load_severity_model()
    df = pd.DataFrame([sample_vitals])

    pred = model.predict(df)

    return le_severity.inverse_transform(pred)[0]


def predict_full(sample_vitals, le_disease, le_severity):

    disease = predict_disease(sample_vitals, le_disease)
    severity = predict_severity(sample_vitals, le_severity)

    treatment = get_treatment(disease, severity)

    return disease, severity, treatment


if __name__ == "__main__":

    sample_vitals = {
        'Age': 45,
        'Heart_Rate': 110,
        'BP_Systolic': 140,
        'BP_Diastolic': 90,
        'SpO2': 92,
        'Temperature': 38.2
    }

    from dataload import load_data_single
    le_disease, le_severity = load_data_single()

    disease, severity, treatment = predict_full(sample_vitals, le_disease, le_severity)

    print("Predicted Disease:", disease)
    print("Predicted Severity:", severity)
    print("Recommended Treatment:", treatment)
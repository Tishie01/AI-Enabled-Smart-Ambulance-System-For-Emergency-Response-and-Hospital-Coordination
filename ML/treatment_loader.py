import json

def load_treatments():
    with open("advanced_treatments.json", "r") as f:
        return json.load(f)

def get_treatment(disease, severity):
    treatments = load_treatments()

    if disease in treatments:
        if severity in treatments[disease]:
            return treatments[disease][severity]

    return "Treatment protocol not available."
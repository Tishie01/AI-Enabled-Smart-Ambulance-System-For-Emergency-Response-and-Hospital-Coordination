# modelunities.py
from sklearn.ensemble import RandomForestClassifier
import joblib
from config import MODEL_PATH, SEVERITY_MODEL_PATH

def create_model():
    """Create model for disease prediction"""
    model = RandomForestClassifier(n_estimators=100, random_state=42)
    return model

def create_severity_model():
    """Create model for severity prediction"""
    model = RandomForestClassifier(n_estimators=100, random_state=42)
    return model

def save_model(model, path=MODEL_PATH):
    """Save disease prediction model"""
    joblib.dump(model, path)

def save_severity_model(model, path=SEVERITY_MODEL_PATH):
    """Save severity prediction model"""
    joblib.dump(model, path)

def load_model(path=MODEL_PATH):
    """Load disease prediction model"""
    import os
    if os.path.exists(path):
        return joblib.load(path)
    else:
        return create_model()

def load_severity_model(path=SEVERITY_MODEL_PATH):
    """Load severity prediction model"""
    import os
    if os.path.exists(path):
        return joblib.load(path)
    else:
        return create_severity_model()
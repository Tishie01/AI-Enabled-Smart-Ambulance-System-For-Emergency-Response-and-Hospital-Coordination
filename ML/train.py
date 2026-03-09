# train.py
from dataload import load_data
from modelunities import create_model, create_severity_model, save_model, save_severity_model
from sklearn.metrics import accuracy_score, classification_report

def train():
    # Load data
    X_train, X_test, y_disease_train, y_disease_test, y_severity_train, y_severity_test, le_disease, le_severity = load_data()

    # Train disease prediction model
    print("Training Disease Prediction Model...")
    disease_model = create_model()
    disease_model.fit(X_train, y_disease_train)
    
    y_disease_pred = disease_model.predict(X_test)
    disease_acc = accuracy_score(y_disease_test, y_disease_pred)
    print(f"Disease Model Accuracy: {disease_acc*100:.2f}%")
    print("\nDisease Classification Report:")
    print(classification_report(y_disease_test, y_disease_pred, target_names=le_disease.classes_))

    # Train severity prediction model
    print("\n" + "="*50)
    print("Training Severity Prediction Model...")
    severity_model = create_severity_model()
    severity_model.fit(X_train, y_severity_train)
    
    y_severity_pred = severity_model.predict(X_test)
    severity_acc = accuracy_score(y_severity_test, y_severity_pred)
    print(f"Severity Model Accuracy: {severity_acc*100:.2f}%")
    print("\nSeverity Classification Report:")
    print(classification_report(y_severity_test, y_severity_pred, target_names=le_severity.classes_))

    # Save models
    save_model(disease_model)
    save_severity_model(severity_model)
    
    print("\n" + "="*50)
    print("Models saved successfully!")
    
    return disease_model, severity_model, le_disease, le_severity

if __name__ == "__main__":
    train()
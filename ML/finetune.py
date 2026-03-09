# finetune.py
from dataload import load_data
from modelunities import load_model, load_severity_model, save_model, save_severity_model
from sklearn.metrics import accuracy_score

def finetune():
    # Load data
    X_train, X_test, y_disease_train, y_disease_test, y_severity_train, y_severity_test, le_disease, le_severity = load_data()

    # Fine-tune disease model
    print("Fine-tuning Disease Model...")
    disease_model = load_model()
    disease_model.fit(X_train, y_disease_train)
    
    y_disease_pred = disease_model.predict(X_test)
    disease_acc = accuracy_score(y_disease_test, y_disease_pred)
    print(f"Fine-Tuned Disease Model Accuracy: {disease_acc*100:.2f}%")

    # Fine-tune severity model
    print("\nFine-tuning Severity Model...")
    severity_model = load_severity_model()
    severity_model.fit(X_train, y_severity_train)
    
    y_severity_pred = severity_model.predict(X_test)
    severity_acc = accuracy_score(y_severity_test, y_severity_pred)
    print(f"Fine-Tuned Severity Model Accuracy: {severity_acc*100:.2f}%")

    # Save fine-tuned models
    save_model(disease_model)
    save_severity_model(severity_model)
    
    print("\nModels fine-tuned and saved successfully!")
    
    return disease_model, severity_model, le_disease, le_severity

if __name__ == "__main__":
    finetune()
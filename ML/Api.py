from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
import pandas as pd
import numpy as np
from modelunities import load_model, load_severity_model
from dataload import load_data_single
import os
import tempfile
from werkzeug.utils import secure_filename
import logging
import json

app = Flask(__name__)
CORS(app)

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Configuration
UPLOAD_FOLDER = tempfile.mkdtemp()
ALLOWED_EXTENSIONS = {'csv'}
MAX_CONTENT_LENGTH = 16 * 1024 * 1024

app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = MAX_CONTENT_LENGTH

# Global variables
disease_model = None
severity_model = None
le_disease = None
le_severity = None
treatment_data = {}

# ------------------------------------------------
# Load Treatment Knowledge Base
# ------------------------------------------------

def load_treatments():
    global treatment_data
    try:
        with open("advanced_treatments.json", "r") as f:
            treatment_data = json.load(f)
        logger.info("Treatment knowledge base loaded")
    except Exception as e:
        logger.error(f"Failed to load treatments: {str(e)}")
        treatment_data = {}

def get_treatment(disease, severity):
    try:
        return treatment_data[disease][severity]
    except:
        return "Treatment protocol not available"

# ------------------------------------------------
# Utility Functions
# ------------------------------------------------

def allowed_file(filename, allowed_extensions):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in allowed_extensions

# ------------------------------------------------
# Initialize Models
# ------------------------------------------------

def initialize_models():
    global disease_model, severity_model, le_disease, le_severity
    try:
        disease_model = load_model()
        severity_model = load_severity_model()
        le_disease, le_severity = load_data_single()

        logger.info("Models loaded successfully")
        return True

    except Exception as e:
        logger.error(f"Model loading failed: {str(e)}")
        return False

initialize_models()
load_treatments()

# ------------------------------------------------
# Test Endpoint
# ------------------------------------------------

@app.route('/api/test', methods=['GET'])
def test():
    return jsonify({
        'status': 'success',
        'message': 'API running',
        'disease_model_loaded': disease_model is not None,
        'severity_model_loaded': severity_model is not None
    })

# ------------------------------------------------
# Single Prediction
# ------------------------------------------------

@app.route('/api/predict', methods=['POST'])
def predict():
    try:
        data = request.get_json()

        required_fields = ['Age','Heart_Rate','BP_Systolic','BP_Diastolic','SpO2','Temperature']

        for field in required_fields:
            if field not in data:
                return jsonify({
                    'success': False,
                    'error': f'Missing field: {field}'
                }), 400

        vitals = {
            'Age': float(data['Age']),
            'Heart_Rate': float(data['Heart_Rate']),
            'BP_Systolic': float(data['BP_Systolic']),
            'BP_Diastolic': float(data['BP_Diastolic']),
            'SpO2': float(data['SpO2']),
            'Temperature': float(data['Temperature'])
        }

        df = pd.DataFrame([vitals])

        # Disease
        disease_pred = disease_model.predict(df)
        disease = le_disease.inverse_transform(disease_pred)[0]

        # Severity
        severity_pred = severity_model.predict(df)
        severity = le_severity.inverse_transform(severity_pred)[0]

        # Treatment
        treatment = get_treatment(disease, severity)

        return jsonify({
            'success': True,
            'prediction': {
                'disease': disease,
                'severity': severity,
                'recommended_treatment': treatment
            },
            'input_vitals': vitals
        })

    except Exception as e:
        logger.error(str(e))
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

# ------------------------------------------------
# Batch CSV Prediction
# ------------------------------------------------

@app.route('/api/batch-predict-csv', methods=['POST'])
def batch_predict_csv():
    try:

        if 'csv_file' not in request.files:
            return jsonify({'success': False, 'error': 'No CSV uploaded'}), 400

        file = request.files['csv_file']

        if file.filename == '':
            return jsonify({'success': False, 'error': 'Empty filename'}), 400

        if not allowed_file(file.filename, {'csv'}):
            return jsonify({'success': False, 'error': 'CSV only'}), 400

        filename = secure_filename(file.filename)
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(filepath)

        df = pd.read_csv(filepath)

        required_columns = ['Age','Heart_Rate','BP_Systolic','BP_Diastolic','SpO2','Temperature']

        missing = [c for c in required_columns if c not in df.columns]

        if missing:
            return jsonify({
                'success': False,
                'error': f'Missing columns {missing}'
            }), 400

        disease_predictions = disease_model.predict(df[required_columns])
        severity_predictions = severity_model.predict(df[required_columns])

        diseases = le_disease.inverse_transform(disease_predictions)
        severities = le_severity.inverse_transform(severity_predictions)

        df['Predicted_Disease'] = diseases
        df['Predicted_Severity'] = severities

        df['Recommended_Treatment'] = [
            get_treatment(d,s) for d,s in zip(diseases,severities)
        ]

        disease_counts = df['Predicted_Disease'].value_counts().to_dict()
        severity_counts = df['Predicted_Severity'].value_counts().to_dict()

        output_filename = f'predictions_{filename}'
        output_path = os.path.join(app.config['UPLOAD_FOLDER'], output_filename)

        df.to_csv(output_path, index=False)

        preview = df.head(10).to_dict('records')

        return jsonify({
            'success': True,
            'total_predictions': len(df),
            'disease_distribution': disease_counts,
            'severity_distribution': severity_counts,
            'preview': preview,
            'download_url': f'/api/download/{output_filename}'
        })

    except Exception as e:
        logger.error(str(e))
        return jsonify({'success': False,'error': str(e)}), 500

# ------------------------------------------------
# Preview Endpoint
# ------------------------------------------------

@app.route('/api/batch-predict-preview', methods=['POST'])
def batch_predict_preview():

    try:

        file = request.files['csv_file']

        df = pd.read_csv(file)

        required_columns = ['Age','Heart_Rate','BP_Systolic','BP_Diastolic','SpO2','Temperature']

        sample_df = df[required_columns].head(10)

        disease_predictions = disease_model.predict(sample_df)
        severity_predictions = severity_model.predict(sample_df)

        diseases = le_disease.inverse_transform(disease_predictions)
        severities = le_severity.inverse_transform(severity_predictions)

        preview_data = []

        for idx,row in df.head(10).iterrows():

            disease = diseases[idx]
            severity = severities[idx]
            treatment = get_treatment(disease,severity)

            r = row.to_dict()

            r['Predicted_Disease'] = disease
            r['Predicted_Severity'] = severity
            r['Recommended_Treatment'] = treatment

            preview_data.append(r)

        return jsonify({
            'success': True,
            'preview': preview_data
        })

    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        })

# ------------------------------------------------
# Download Endpoint
# ------------------------------------------------

@app.route('/api/download/<filename>', methods=['GET'])
def download_file(filename):

    try:

        path = os.path.join(app.config['UPLOAD_FOLDER'], secure_filename(filename))

        return send_file(path, as_attachment=True, download_name=filename)

    except:

        return jsonify({
            'success': False,
            'error': 'File not found'
        })

# ------------------------------------------------
# Health Check
# ------------------------------------------------

@app.route('/api/health', methods=['GET'])
def health():

    return jsonify({
        'status': 'healthy',
        'models_loaded': disease_model is not None
    })

# ------------------------------------------------

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
# For Flask (app.py)
from flask import Flask, request, jsonify
from flask_cors import CORS
from pymongo import MongoClient
from datetime import datetime

app = Flask(__name__)
CORS(app)

# MongoDB connection
client = MongoClient('mongodb://localhost:27017/')
db = client['hospital_db']
patients_collection = db['patients']

@app.route('/api/patients', methods=['POST'])
def save_patient():
    try:
        data = request.json
        
        # Add timestamp if not provided
        if 'timestamp' not in data:
            data['timestamp'] = datetime.now().isoformat()
        
        # Insert into database
        result = patients_collection.insert_one(data)
        
        return jsonify({
            'success': True,
            'message': 'Patient data saved successfully',
            'id': str(result.inserted_id)
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/patients', methods=['GET'])
def get_patients():
    try:
        # Fetch all patients, sorted by timestamp (newest first)
        patients = list(patients_collection.find(
            {},
            {'_id': 0}  # Exclude MongoDB _id from response
        ).sort('timestamp', -1))
        
        return jsonify({
            'success': True,
            'patients': patients
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/patients/<patient_id>', methods=['GET'])
def get_patient(patient_id):
    try:
        patient = patients_collection.find_one(
            {'patientId': patient_id},
            {'_id': 0}
        )
        
        if patient:
            return jsonify({
                'success': True,
                'patient': patient
            })
        else:
            return jsonify({
                'success': False,
                'error': 'Patient not found'
            }), 404
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500
import React, { useState, useEffect, useRef, useContext } from 'react';
import { AuthContext } from './AuthContext';
import QRCode from 'qrcode';

const API_BASE_URL = 'http://localhost:5001';

const VoiceReporting = () => {
  const { user } = useContext(AuthContext);
  const [isRecording, setIsRecording] = useState(false);
  const [transcribedText, setTranscribedText] = useState('');
  
  // Match DiseasePredictor's exact field names
  const [vitals, setVitals] = useState({
    Age: '',
    Heart_Rate: '',
    BP_Systolic: '',
    BP_Diastolic: '',
    SpO2: '',
    Temperature: ''
  });
  
  const [clinicalObservations, setClinicalObservations] = useState('');
  const [respiratoryRate, setRespiratoryRate] = useState('');
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [patientInfo, setPatientInfo] = useState({
    patientId: '',
    wardNumber: '',
    bedNumber: '',
    treatments: ''
  });
  const [showQRModal, setShowQRModal] = useState(false);
  const [showPredictionModal, setShowPredictionModal] = useState(false);
  
  const recognitionRef = useRef(null);

  // Initialize speech recognition
  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.webkitSpeechRecognition || window.SpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = 'en-US';
      
      recognitionRef.current.onresult = (event) => {
        let finalTranscript = '';
        
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcript + ' ';
            processVoiceInput(transcript);
          }
        }
        
        setTranscribedText(prev => prev + finalTranscript);
      };
      
      recognitionRef.current.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        setError(`Speech recognition error: ${event.error}`);
        setIsRecording(false);
      };
      
      recognitionRef.current.onend = () => {
        setIsRecording(false);
      };
    }
    
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  // Process voice input to extract vital signs
  const processVoiceInput = (text) => {
    const lowerText = text.toLowerCase();
    
    // Extract age
    const ageMatch = lowerText.match(/(?:age|patient age)[:\s]*(\d+)/i) || 
                     lowerText.match(/(\d+)\s*(?:year|years old)/i);
    if (ageMatch) {
      setVitals(prev => ({ ...prev, Age: ageMatch[1] }));
    }
    
    // Extract heart rate
    const hrMatch = lowerText.match(/(?:heart rate|hr|pulse)[:\s]*(\d+)/i) ||
                    lowerText.match(/(\d+)\s*(?:bpm|beats per minute)/i);
    if (hrMatch) {
      setVitals(prev => ({ ...prev, Heart_Rate: hrMatch[1] }));
    }
    
    // Extract blood pressure
    const bpMatch = lowerText.match(/(?:bp|blood pressure)[:\s]*(\d+)\s*(?:over|\/)\s*(\d+)/i) ||
                    lowerText.match(/(\d+)\s*(?:over|\/)\s*(\d+)/i);
    if (bpMatch) {
      setVitals(prev => ({ 
        ...prev, 
        BP_Systolic: bpMatch[1],
        BP_Diastolic: bpMatch[2]
      }));
    }
    
    // Extract SpO2
    const spo2Match = lowerText.match(/(?:spo2|oxygen|o2|oxygen saturation)[:\s]*(\d+)/i) ||
                      lowerText.match(/(\d+)\s*(?:percent|%)/i);
    if (spo2Match) {
      setVitals(prev => ({ ...prev, SpO2: spo2Match[1] }));
    }
    
    // Extract temperature
    const tempMatch = lowerText.match(/(?:temperature|temp)[:\s]*(\d+(?:\.\d+)?)/i) ||
                      lowerText.match(/(\d+(?:\.\d+)?)\s*(?:degrees?|°c|celsius)/i);
    if (tempMatch) {
      setVitals(prev => ({ ...prev, Temperature: tempMatch[1] }));
    }
    
    // Extract respiratory rate
    const rrMatch = lowerText.match(/(?:respiratory rate|rr|respiration)[:\s]*(\d+)/i);
    if (rrMatch) {
      setRespiratoryRate(rrMatch[1]);
    }
    
    // Extract clinical observations
    const observationKeywords = [
      'chest pain', 'shortness of breath', 'dizziness', 'fatigue', 
      'cough', 'fever', 'nausea', 'vomiting', 'headache', 
      'unconscious', 'bleeding', 'fracture', 'difficulty breathing',
      'palpitations', 'sweating', 'anxiety', 'confusion'
    ];
    
    observationKeywords.forEach(keyword => {
      if (lowerText.includes(keyword)) {
        setClinicalObservations(prev => 
          prev ? `${prev}, ${keyword}` : keyword
        );
      }
    });
  };

  const startRecording = () => {
    setTranscribedText('');
    setError('');
    if (recognitionRef.current) {
      recognitionRef.current.start();
      setIsRecording(true);
    }
  };

  const stopRecording = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      setIsRecording(false);
    }
  };

  const handlePredict = async () => {
    setLoading(true);
    setError('');
    setPrediction(null);
    
    try {
      // Validate vital signs
      if (!vitals.Age || !vitals.Heart_Rate || !vitals.BP_Systolic || 
          !vitals.BP_Diastolic || !vitals.SpO2 || !vitals.Temperature) {
        throw new Error('Please ensure all vital signs are captured: Age, Heart Rate, BP, SpO2, and Temperature');
      }
      
      const response = await fetch(`${API_BASE_URL}/api/predict`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          Age: parseInt(vitals.Age),
          Heart_Rate: parseInt(vitals.Heart_Rate),
          BP_Systolic: parseInt(vitals.BP_Systolic),
          BP_Diastolic: parseInt(vitals.BP_Diastolic),
          SpO2: parseInt(vitals.SpO2),
          Temperature: parseFloat(vitals.Temperature)
        })
      });
      
      const data = await response.json();
      
      if (data.success) {
        setPrediction(data.prediction);
        setShowPredictionModal(true);
        setSuccess('Prediction completed successfully');
      } else {
        throw new Error(data.error || 'Prediction failed');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };





const savePatientData = async () => {
  try {
    // Validate patient info
    if (!patientInfo.patientId || !patientInfo.wardNumber || !patientInfo.bedNumber) {
      throw new Error('Please fill in patient ID, ward number, and bed number');
    }

    if (!prediction) {
      throw new Error('Please complete prediction first');
    }

    setLoading(true);
    setError('');

    // Make sure the field names match exactly what the server expects
    const patientData = {
      patientId: patientInfo.patientId,
      wardNumber: patientInfo.wardNumber,
      bedNumber: patientInfo.bedNumber,
      age: parseInt(vitals.Age),
      heartRate: parseInt(vitals.Heart_Rate),
      bpSystolic: parseInt(vitals.BP_Systolic),
      bpDiastolic: parseInt(vitals.BP_Diastolic),
      spo2: parseInt(vitals.SpO2),
      temperature: parseFloat(vitals.Temperature),
      respiratoryRate: respiratoryRate ? parseInt(respiratoryRate) : null,
      clinicalObservations: clinicalObservations,
      predictedDisease: prediction.disease,  // Make sure this matches
      severity: prediction.severity,          // Make sure this matches
      treatments: patientInfo.treatments,
      reportedBy: user?.email || 'Unknown',
      timestamp: new Date().toISOString()
    };

    console.log('Sending patient data:', patientData);

    const response = await fetch(`${API_BASE_URL}/api/patients`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(patientData)
    });

    const data = await response.json();
    console.log('Server response:', data);

    if (data.success) {
      setSuccess('Patient data saved successfully');
      generateQRCode();
    } else {
      throw new Error(data.error || 'Failed to save patient data');
    }
  } catch (err) {
    console.error('Save error:', err);
    setError(err.message);
  } finally {
    setLoading(false);
  }
};


// Add this temporary test function at the beginning of your component
const testSavePatient = async () => {
  try {
    const testData = {
      patientId: 'TEST001',
      wardNumber: 'TEST-WARD',
      bedNumber: 'TEST-BED',
      age: 45,
      heartRate: 75,
      bpSystolic: 120,
      bpDiastolic: 80,
      spo2: 98,
      temperature: 37.0,
      respiratoryRate: 16,
      clinicalObservations: 'Test observation',
      predictedDisease: 'Test Disease',
      severity: 'Mild',
      treatments: 'Test treatment',
      reportedBy: 'test@example.com',
      timestamp: new Date().toISOString()
    };

    console.log('Testing save with:', testData);

    const response = await fetch(`${API_BASE_URL}/api/patients`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(testData)
    });

    const data = await response.json();
    console.log('Test save response:', data);
    
    if (data.success) {
      alert('Test save successful!');
    } else {
      alert('Test save failed: ' + data.error);
    }
  } catch (err) {
    console.error('Test save error:', err);
    alert('Test save error: ' + err.message);
  }
};




  const generateQRCode = async () => {
    try {
      // Validate patient info
      if (!patientInfo.patientId || !patientInfo.wardNumber || !patientInfo.bedNumber) {
        throw new Error('Please fill in patient ID, ward number, and bed number');
      }
      
      const qrData = {
        patientId: patientInfo.patientId,
        wardNumber: patientInfo.wardNumber,
        bedNumber: patientInfo.bedNumber,
        vitals: vitals,
        respiratoryRate: respiratoryRate,
        clinicalObservations: clinicalObservations,
        prediction: prediction,
        treatments: patientInfo.treatments,
        timestamp: new Date().toISOString(),
        reportedBy: user?.email || 'Paramedic'
      };
      
      const qrCodeDataUrl = await QRCode.toDataURL(JSON.stringify(qrData, null, 2));
      setQrCodeUrl(qrCodeDataUrl);
      setShowQRModal(true);
      setSuccess('QR Code generated successfully');
    } catch (err) {
      setError(err.message);
    }
  };

  const downloadQRCode = () => {
    if (qrCodeUrl) {
      const link = document.createElement('a');
      link.href = qrCodeUrl;
      link.download = `patient-${patientInfo.patientId}-qr.png`;
      link.click();
    }
  };

  const resetForm = () => {
    setVitals({
      Age: '',
      Heart_Rate: '',
      BP_Systolic: '',
      BP_Diastolic: '',
      SpO2: '',
      Temperature: ''
    });
    setRespiratoryRate('');
    setClinicalObservations('');
    setTranscribedText('');
    setPrediction(null);
    setPatientInfo({
      patientId: '',
      wardNumber: '',
      bedNumber: '',
      treatments: ''
    });
    setQrCodeUrl('');
  };

  // Helper function for severity color
  const getSeverityColor = (severity) => {
    switch(severity?.toLowerCase()) {
      case 'mild':
        return '#10b981';
      case 'moderate':
        return '#f59e0b';
      case 'severe':
        return '#ef4444';
      default:
        return '#667eea';
    }
  };

  // Helper function for severity icon
  const getSeverityIcon = (severity) => {
    switch(severity?.toLowerCase()) {
      case 'mild':
        return 'fa-smile';
      case 'moderate':
        return 'fa-meh';
      case 'severe':
        return 'fa-frown';
      default:
        return 'fa-circle';
    }
  };

  if (!user) {
    return (
      <div className="voice-reporting-container">
        <div className="login-message">
          <h2>Please log in to access Voice Reporting</h2>
          <p>This tool enables paramedics to report vital signs hands-free during patient transport.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="voice-reporting-container">
      {/* Hero Section */}
      <div className="voice-hero">
        <div className="hero-content">
          <div className="hero-icon">
            <i className="fas fa-microphone-alt"></i>
          </div>
          <div className="hero-text">
            <h1>Voice-Based Vital Sign Reporting</h1>
            <p>
              Hands-free medical data entry for paramedics during emergency transport. 
              Simply speak the vital signs and let AI handle the rest.
            </p>
          </div>
        </div>
        <div className="hero-stats">
          <div className="hero-stat">
            <i className="fas fa-microphone"></i>
            <span>Voice Activated</span>
          </div>
          <div className="hero-stat">
            <i className="fas fa-ambulance"></i>
            <span>Noise Cancellation</span>
          </div>
          <div className="hero-stat">
            <i className="fas fa-qrcode"></i>
            <span>QR Generation</span>
          </div>
          <div className="hero-stat">
            <i className="fas fa-bolt"></i>
            <span>Real-time Processing</span>
          </div>
        </div>
      </div>

      {/* Error/Success Messages */}
      {error && (
        <div className="error-message">
          <i className="fas fa-exclamation-circle"></i>
          <span>{error}</span>
          <button onClick={() => setError('')} className="dismiss-error">×</button>
        </div>
      )}
      
      {success && (
        <div className="success-message">
          <i className="fas fa-check-circle"></i>
          <span>{success}</span>
          <button onClick={() => setSuccess('')} className="dismiss-success">×</button>
        </div>
      )}

      {/* Main Content */}
      <div className="voice-main-content">
        {/* Voice Recording Section */}
        <div className="voice-recording-section">
          <div className="recording-card">
            <div className="recording-header">
              <h3><i className="fas fa-microphone"></i> Voice Input</h3>
              <div className="recording-controls">
                {!isRecording ? (
                  <button 
                    className="record-btn start"
                    onClick={startRecording}
                  >
                    <i className="fas fa-microphone"></i>
                    Start Recording
                  </button>
                ) : (
                  <button 
                    className="record-btn stop"
                    onClick={stopRecording}
                  >
                    <i className="fas fa-stop"></i>
                    Stop Recording
                  </button>
                )}
                <button 
                  className="reset-btn"
                  onClick={resetForm}
                >
                  <i className="fas fa-undo"></i>
                  Reset
                </button>
              </div>
            </div>
            
            <div className="recording-status">
              <div className={`status-indicator ${isRecording ? 'recording' : ''}`}>
                <i className={`fas fa-${isRecording ? 'circle' : 'microphone-slash'}`}></i>
                <span>{isRecording ? 'Recording in progress...' : 'Ready to record'}</span>
              </div>
            </div>
            
            <div className="transcribed-text">
              <label>Transcribed Text:</label>
              <textarea 
                value={transcribedText}
                readOnly
                placeholder="Spoken text will appear here..."
                rows={3}
              />
            </div>
            
            <div className="voice-instructions">
              <h4>Try saying:</h4>
              <ul>
                <li>"Age 45"</li>
                <li>"Heart rate 88"</li>
                <li>"Blood pressure 120 over 80"</li>
                <li>"SpO2 96"</li>
                <li>"Temperature 37.2"</li>
                <li>"Respiratory rate 16"</li>
                <li>"Patient has chest pain and shortness of breath"</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Vital Signs Display */}
        <div className="vital-signs-section">
          <div className="vital-signs-card">
            <h3>Enter Patient Vitals</h3>
            
            <div className="vital-signs-grid">
              <div className="vital-sign-item">
                <label>Age (years)</label>
                <input
                  type="number"
                  className="vital-input"
                  value={vitals.Age}
                  onChange={(e) => setVitals(prev => ({ ...prev, Age: e.target.value }))}
                  placeholder="e.g., 45"
                  min="0"
                  max="120"
                  step="1"
                />
              </div>
              
              <div className="vital-sign-item">
                <label>Heart Rate (bpm)</label>
                <input
                  type="number"
                  className="vital-input"
                  value={vitals.Heart_Rate}
                  onChange={(e) => setVitals(prev => ({ ...prev, Heart_Rate: e.target.value }))}
                  placeholder="e.g., 72"
                  min="0"
                  max="250"
                  step="1"
                />
              </div>
              
              <div className="vital-sign-item">
                <label>BP Systolic (mmHg)</label>
                <input
                  type="number"
                  className="vital-input"
                  value={vitals.BP_Systolic}
                  onChange={(e) => setVitals(prev => ({ ...prev, BP_Systolic: e.target.value }))}
                  placeholder="e.g., 120"
                  min="0"
                  max="250"
                  step="1"
                />
              </div>
              
              <div className="vital-sign-item">
                <label>BP Diastolic (mmHg)</label>
                <input
                  type="number"
                  className="vital-input"
                  value={vitals.BP_Diastolic}
                  onChange={(e) => setVitals(prev => ({ ...prev, BP_Diastolic: e.target.value }))}
                  placeholder="e.g., 80"
                  min="0"
                  max="200"
                  step="1"
                />
              </div>
              
              <div className="vital-sign-item">
                <label>SpO2 (%)</label>
                <input
                  type="number"
                  className="vital-input"
                  value={vitals.SpO2}
                  onChange={(e) => setVitals(prev => ({ ...prev, SpO2: e.target.value }))}
                  placeholder="e.g., 98"
                  min="0"
                  max="100"
                  step="1"
                />
              </div>
              
              <div className="vital-sign-item">
                <label>Temperature (°C)</label>
                <input
                  type="number"
                  className="vital-input"
                  step="0.1"
                  value={vitals.Temperature}
                  onChange={(e) => setVitals(prev => ({ ...prev, Temperature: e.target.value }))}
                  placeholder="e.g., 37.0"
                  min="30"
                  max="45"
                />
              </div>

              {/* Additional fields */}
              <div className="vital-sign-item">
                <label>Respiratory Rate (/min)</label>
                <input
                  type="number"
                  className="vital-input"
                  value={respiratoryRate}
                  onChange={(e) => setRespiratoryRate(e.target.value)}
                  placeholder="e.g., 16"
                  min="0"
                  max="60"
                  step="1"
                />
              </div>
            </div>
            
            <div className="clinical-observations">
              <label>Clinical Observations:</label>
              <textarea
                className="observations-textarea"
                value={clinicalObservations}
                onChange={(e) => setClinicalObservations(e.target.value)}
                placeholder="Observed symptoms and conditions..."
                rows={2}
              />
            </div>
            
            <button 
              className="predict-btn"
              onClick={handlePredict}
              disabled={loading}
            >
              {loading ? (
                <>
                  <i className="fas fa-spinner fa-spin"></i>
                  Analyzing...
                </>
              ) : (
                <>
                  <i className="fas fa-brain"></i>
                  Predict Disease & Severity
                </>
              )}
            </button>

            {/* Prediction Summary - Show when prediction exists */}
            {prediction && (
              <div className="prediction-summary">
                <h4>Prediction Result:</h4>
                <div className="summary-content">
                  <div className="summary-item">
                    <span className="summary-label">Disease:</span>
                    <span className="summary-value">{prediction.disease}</span>
                  </div>
                  <div className="summary-item">
                    <span className="summary-label">Severity:</span>
                    <span className={`severity-badge ${prediction.severity?.toLowerCase()}`}>
                      <i className={`fas ${getSeverityIcon(prediction.severity)}`}></i>
                      {prediction.severity}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Patient Assignment */}
        <div className="patient-assignment-section">
          <div className="assignment-card">
            <h3>Patient Assignment</h3>
            
            <div className="assignment-grid">
              <div className="assignment-item">
                <label>Patient ID</label>
                <input
                  type="text"
                  className="assignment-input"
                  value={patientInfo.patientId}
                  onChange={(e) => setPatientInfo(prev => ({ ...prev, patientId: e.target.value }))}
                  placeholder="e.g., P001"
                />
              </div>
              
              <div className="assignment-item">
                <label>Ward Number</label>
                <input
                  type="text"
                  className="assignment-input"
                  value={patientInfo.wardNumber}
                  onChange={(e) => setPatientInfo(prev => ({ ...prev, wardNumber: e.target.value }))}
                  placeholder="e.g., WARD-A"
                />
              </div>
              
              <div className="assignment-item">
                <label>Bed Number</label>
                <input
                  type="text"
                  className="assignment-input"
                  value={patientInfo.bedNumber}
                  onChange={(e) => setPatientInfo(prev => ({ ...prev, bedNumber: e.target.value }))}
                  placeholder="e.g., BED-12"
                />
              </div>
              
              <div className="assignment-item full-width">
                <label>Treatments Provided</label>
                <textarea
                  className="assignment-textarea"
                  value={patientInfo.treatments}
                  onChange={(e) => setPatientInfo(prev => ({ ...prev, treatments: e.target.value }))}
                  placeholder="Oxygen, IV fluids, medications..."
                  rows={2}
                />
              </div>
            </div>
            
            {/* UPDATED: Combined Save & Generate QR button */}
            <button 
              className="save-patient-btn"
              onClick={savePatientData}
              disabled={loading || !prediction}
            >
              {loading ? (
                <>
                  <i className="fas fa-spinner fa-spin"></i>
                  Saving...
                </>
              ) : (
                <>
                  <i className="fas fa-save"></i>
                  Save Patient Data & Generate QR
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Prediction Results Modal */}
      {showPredictionModal && prediction && (
        <div className="modal-overlay" onClick={() => setShowPredictionModal(false)}>
          <div className="modal-content prediction-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3><i className="fas fa-flask"></i> Prediction Results</h3>
              <button className="modal-close" onClick={() => setShowPredictionModal(false)}>
                <i className="fas fa-times"></i>
              </button>
            </div>
            
            <div className="modal-body">
              <div className="prediction-results">
                <div className="result-card">
                  <div className="result-section">
                    <div className="result-label">
                      <i className="fas fa-stethoscope"></i>
                      <span>Predicted Disease</span>
                    </div>
                    <div className="result-value disease-value">
                      {prediction.disease}
                    </div>
                  </div>
                  
                  <div className="result-section">
                    <div className="result-label">
                      <i className={`fas ${getSeverityIcon(prediction.severity)}`}></i>
                      <span>Severity Level</span>
                    </div>
                    <div className={`severity-badge-large ${prediction.severity?.toLowerCase()}`}>
                      <i className={`fas ${getSeverityIcon(prediction.severity)}`}></i>
                      {prediction.severity}
                    </div>
                  </div>

                  {/* Confidence Scores */}
                  {prediction.probabilities && (
                    <div className="confidence-section">
                      <h4>Confidence Scores</h4>
                      <div className="probability-list">
                        {Object.entries(prediction.probabilities.disease || {}).map(([disease, prob]) => (
                          <div key={disease} className="probability-item">
                            <span className="disease-name">{disease}</span>
                            <div className="progress-bar">
                              <div 
                                className="progress-fill" 
                                style={{ width: `${prob * 100}%` }}
                              ></div>
                            </div>
                            <span className="probability-value">{(prob * 100).toFixed(1)}%</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
            
            <div className="modal-footer">
              <button className="modal-btn primary" onClick={() => setShowPredictionModal(false)}>
                <i className="fas fa-check"></i>
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Code Modal */}
      {showQRModal && (
        <div className="modal-overlay" onClick={() => setShowQRModal(false)}>
          <div className="modal-content qr-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3><i className="fas fa-qrcode"></i> Patient QR Code</h3>
              <button className="modal-close" onClick={() => setShowQRModal(false)}>
                <i className="fas fa-times"></i>
              </button>
            </div>
            
            <div className="modal-body">
              {qrCodeUrl && (
                <div className="qr-code-display">
                  <img src={qrCodeUrl} alt="Patient QR Code" />
                </div>
              )}
              
              <div className="qr-info">
                <h4>Patient Information</h4>
                <div className="info-grid">
                  <p><strong>Patient ID:</strong> {patientInfo.patientId}</p>
                  <p><strong>Ward:</strong> {patientInfo.wardNumber}</p>
                  <p><strong>Bed:</strong> {patientInfo.bedNumber}</p>
                  <p><strong>Age:</strong> {vitals.Age} years</p>
                  <p><strong>Heart Rate:</strong> {vitals.Heart_Rate} bpm</p>
                  <p><strong>BP:</strong> {vitals.BP_Systolic}/{vitals.BP_Diastolic} mmHg</p>
                  <p><strong>SpO2:</strong> {vitals.SpO2}%</p>
                  <p><strong>Temperature:</strong> {vitals.Temperature}°C</p>
                  <p><strong>Respiratory Rate:</strong> {respiratoryRate}/min</p>
                  <p><strong>Observations:</strong> {clinicalObservations}</p>
                  <p><strong>Predicted Disease:</strong> {prediction?.disease}</p>
                  <p><strong>Severity:</strong> {prediction?.severity}</p>
                  <p><strong>Treatments:</strong> {patientInfo.treatments}</p>
                </div>
              </div>
            </div>
            
            <div className="modal-footer">
              <button className="modal-btn primary" onClick={downloadQRCode}>
                <i className="fas fa-download"></i>
                Download QR Code
              </button>
              <button className="modal-btn secondary" onClick={() => window.print()}>
                <i className="fas fa-print"></i>
                Print
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add CSS for prediction summary */}
      <style jsx>{`
        .prediction-summary {
          margin-top: 20px;
          padding: 15px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          border-radius: 10px;
          color: white;
        }
        
        .prediction-summary h4 {
          margin: 0 0 10px 0;
          font-size: 14px;
          opacity: 0.9;
        }
        
        .summary-content {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        
        .summary-item {
          display: flex;
          flex-direction: column;
        }
        
        .summary-label {
          font-size: 12px;
          opacity: 0.8;
          margin-bottom: 4px;
        }
        
        .summary-value {
          font-size: 16px;
          font-weight: 600;
        }
        
        .severity-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 4px 10px;
          border-radius: 20px;
          font-size: 14px;
          font-weight: 500;
          background: white;
        }
        
        .severity-badge.mild {
          color: #10b981;
        }
        
        .severity-badge.moderate {
          color: #f59e0b;
        }
        
        .severity-badge.severe {
          color: #ef4444;
        }
        
        .save-patient-btn {
          width: 100%;
          padding: 14px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          border: none;
          border-radius: 8px;
          font-size: 16px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s ease;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          margin-top: 15px;
        }
        
        .save-patient-btn:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 5px 15px rgba(102, 126, 234, 0.4);
        }
        
        .save-patient-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
      `}</style>
    </div>
  );
};

export default VoiceReporting;
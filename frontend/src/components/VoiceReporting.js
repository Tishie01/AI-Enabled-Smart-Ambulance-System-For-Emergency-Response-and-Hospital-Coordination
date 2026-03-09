import React, { useState, useEffect, useRef, useContext } from 'react';
import { AuthContext } from './AuthContext';
import QRCode from 'qrcode';
import { useNavigate } from 'react-router-dom';

// Different URLs for different services
const PREDICTION_API_URL = 'http://localhost:5000'; // Flask API for predictions
const PATIENT_API_URL = 'http://localhost:5002';    // Node.js server for patient data

const VoiceReporting = () => {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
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
  const [predictionServerConnected, setPredictionServerConnected] = useState(false);
  const [patientServerConnected, setPatientServerConnected] = useState(false);
  
  // Hidden patient info with default values
  const [patientInfo, setPatientInfo] = useState({
    patientId: '-',
    wardNumber: '-',
    bedNumber: '-',
    treatments: '-'
  });
  
  const [showQRModal, setShowQRModal] = useState(false);
  const [showPredictionModal, setShowPredictionModal] = useState(false);
  const [savedPatientId, setSavedPatientId] = useState(null);
  
  const recognitionRef = useRef(null);

  // Test server connections on mount
  useEffect(() => {
    const testServers = async () => {
      // Test prediction server (Flask on 5000)
      try {
        const predResponse = await fetch(`${PREDICTION_API_URL}/api/test`);
        if (predResponse.ok) {
          const data = await predResponse.json();
          console.log('Prediction server test response:', data);
          setPredictionServerConnected(true);
        } else {
          setPredictionServerConnected(false);
        }
      } catch (err) {
        console.error('Cannot connect to prediction server:', err);
        setPredictionServerConnected(false);
      }
      
      // Test patient server (Node on 5002)
      try {
        const patientResponse = await fetch(`${PATIENT_API_URL}/api/test`);
        if (patientResponse.ok) {
          const data = await patientResponse.json();
          console.log('Patient server test response:', data);
          setPatientServerConnected(true);
          setError(''); // Clear error if patient server connects
        } else {
          setPatientServerConnected(false);
          setError(`Patient server at ${PATIENT_API_URL} returned status ${patientResponse.status}`);
        }
      } catch (err) {
        console.error('Cannot connect to patient server:', err);
        setPatientServerConnected(false);
        setError(`Cannot connect to patient server at ${PATIENT_API_URL}. Make sure Node.js server is running on port 5002.`);
      }
    };
    
    testServers();
  }, []);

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

  // Handle prediction - use Flask API on port 5000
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
      
      const requestData = {
        Age: parseInt(vitals.Age),
        Heart_Rate: parseInt(vitals.Heart_Rate),
        BP_Systolic: parseInt(vitals.BP_Systolic),
        BP_Diastolic: parseInt(vitals.BP_Diastolic),
        SpO2: parseInt(vitals.SpO2),
        Temperature: parseFloat(vitals.Temperature)
      };
      
      console.log('Sending prediction request to Flask server:', requestData);
      
      const response = await fetch(`${PREDICTION_API_URL}/api/predict`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestData)
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Prediction server responded with status ${response.status}: ${errorText}`);
      }
      
      const data = await response.json();
      
      if (data.success) {
        setPrediction(data.prediction);
        
        // Update clinical observations with treatment recommendation
        if (data.prediction.recommended_treatment) {
          setClinicalObservations(prev => {
            const treatmentText = `Recommended Treatment: ${data.prediction.recommended_treatment}`;
            if (prev) {
              return `${prev}\n\n${treatmentText}`;
            } else {
              return treatmentText;
            }
          });
        }
        
        setShowPredictionModal(true);
        setSuccess('Prediction completed successfully');
      } else {
        throw new Error(data.error || 'Prediction failed');
      }
    } catch (err) {
      console.error('Prediction error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Save patient data - use Node.js server on port 5002
  const savePatientData = async () => {
    try {
      // Only validate vitals and prediction, not patient assignment
      if (!prediction) {
        throw new Error('Please complete prediction first');
      }

      // Validate vitals
      const requiredVitals = ['Age', 'Heart_Rate', 'BP_Systolic', 'BP_Diastolic', 'SpO2', 'Temperature'];
      const missingVitals = requiredVitals.filter(vital => !vitals[vital] || vitals[vital] === '');
      if (missingVitals.length > 0) {
        throw new Error(`Missing vital signs: ${missingVitals.join(', ')}`);
      }

      setLoading(true);
      setError('');

      // Parse values
      const age = parseInt(vitals.Age, 10);
      const heartRate = parseInt(vitals.Heart_Rate, 10);
      const bpSystolic = parseInt(vitals.BP_Systolic, 10);
      const bpDiastolic = parseInt(vitals.BP_Diastolic, 10);
      const spo2 = parseInt(vitals.SpO2, 10);
      const temperature = parseFloat(vitals.Temperature);
      
      // Generate a unique patient ID if not already set
      const patientId = `PAT-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      
      // Prepare the data with default assignment values - MATCHING SERVER SCHEMA
      const patientData = {
        patientId: patientId,
        wardNumber: '-',
        bedNumber: '-',
        guardianName: '',
        guardianNic: '',
        guardianPhone: '',
        age: age,
        heartRate: heartRate,
        bpSystolic: bpSystolic,
        bpDiastolic: bpDiastolic,
        spo2: spo2,
        temperature: temperature,
        respiratoryRate: respiratoryRate ? parseInt(respiratoryRate, 10) : null,
        clinicalObservations: clinicalObservations || '',
        predictedDisease: prediction.disease || 'Unknown',
        severity: prediction.severity || 'Unknown',
        treatments: '-',
        reportedBy: user?.email || user?.name || 'Unknown',
        timestamp: new Date().toISOString()
      };

      console.log('Saving patient data to Node.js server on port 5002:', patientData);

      const response = await fetch(`${PATIENT_API_URL}/api/patients`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(patientData)
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Server error response:', errorText);
        throw new Error(`Patient server responded with status ${response.status}: ${errorText}`);
      }
      
      const data = await response.json();

      if (data.success) {
        setSavedPatientId(patientId);
        // Update patientInfo with the generated ID for QR code
        setPatientInfo(prev => ({
          ...prev,
          patientId: patientId
        }));
        setSuccess('Patient data saved successfully');
        
        // Generate QR code after successful save
        await generateQRCode(patientData);
        
        // Show success and offer to view in hospital page
        setTimeout(() => {
          if (window.confirm('Patient data saved! Would you like to view in Hospital dashboard?')) {
            navigate('/hospital');
          }
        }, 1000);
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
  
  const generateQRCode = async (patientData = null) => {
    try {
      // Use the provided patient data or create from current state
      const qrData = patientData || {
        patientId: patientInfo.patientId,
        wardNumber: '-',
        bedNumber: '-',
        vitals: vitals,
        respiratoryRate: respiratoryRate,
        clinicalObservations: clinicalObservations,
        prediction: prediction,
        treatments: '-',
        timestamp: new Date().toISOString(),
        reportedBy: user?.email || 'Paramedic'
      };
      
      const qrCodeDataUrl = await QRCode.toDataURL(JSON.stringify(qrData, null, 2));
      setQrCodeUrl(qrCodeDataUrl);
      setShowQRModal(true);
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
      patientId: '-',
      wardNumber: '-',
      bedNumber: '-',
      treatments: '-'
    });
    setQrCodeUrl('');
    setSavedPatientId(null);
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

  // Determine overall connection status for UI
  const isFullyConnected = predictionServerConnected && patientServerConnected;
  const connectionMessage = !predictionServerConnected 
    ? 'Prediction server (port 5000) is not connected' 
    : !patientServerConnected 
      ? 'Patient server (port 5002) is not connected' 
      : '';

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

      {/* Server Status */}
      {!isFullyConnected && (
        <div className="warning-message" style={{
          backgroundColor: '#fff3cd',
          color: '#856404',
          padding: '10px 20px',
          borderRadius: '8px',
          margin: '20px',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          border: '1px solid #ffeeba'
        }}>
          <i className="fas fa-exclamation-triangle"></i>
          <span>{connectionMessage || error || 'Checking server connections...'}</span>
          <button 
            onClick={() => window.location.reload()}
            style={{
              marginLeft: 'auto',
              padding: '5px 10px',
              background: '#856404',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
          >
            Retry
          </button>
        </div>
      )}

      {/* Error/Success Messages */}
      {error && isFullyConnected && (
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
          {savedPatientId && (
            <button
              onClick={() => navigate('/hospital')}
              style={{
                marginLeft: '15px',
                padding: '5px 10px',
                background: 'white',
                color: '#10b981',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: 'bold'
              }}
            >
              View in Hospital
            </button>
          )}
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
                    disabled={!predictionServerConnected}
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
              <label>Clinical Observations & Treatment Recommendations:</label>
              <textarea
                className="observations-textarea"
                value={clinicalObservations}
                onChange={(e) => setClinicalObservations(e.target.value)}
                placeholder="Observed symptoms, conditions, and treatment recommendations will appear here..."
                rows={4}
              />
              {prediction?.recommended_treatment && (
                <div className="treatment-note" style={{
                  marginTop: '8px',
                  padding: '8px',
                  background: '#e8f5e9',
                  borderRadius: '4px',
                  fontSize: '13px',
                  color: '#2e7d32',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <i className="fas fa-info-circle"></i>
                  <span>Treatment recommendation has been added to observations. You can edit it if needed.</span>
                </div>
              )}
            </div>
            
            <button 
              className="predict-btn"
              onClick={handlePredict}
              disabled={loading || !predictionServerConnected}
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
                    <span className="summary-value">{prediction.disease || 'Unknown'}</span>
                  </div>
                  <div className="summary-item">
                    <span className="summary-label">Severity:</span>
                    <span className={`severity-badge ${prediction.severity?.toLowerCase() || 'unknown'}`}>
                      <i className={`fas ${getSeverityIcon(prediction.severity)}`}></i>
                      {prediction.severity || 'Unknown'}
                    </span>
                  </div>
                  {prediction.recommended_treatment && (
                    <div className="summary-item">
                      <span className="summary-label">Treatment:</span>
                      <span className="summary-value treatment-value" style={{
                        color: '#2e7d32',
                        fontWeight: '500'
                      }}>
                        <i className="fas fa-pills" style={{ marginRight: '5px' }}></i>
                        {prediction.recommended_treatment}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Save Button - Only show after prediction */}
            {prediction && (
              <button 
                className="save-patient-btn"
                onClick={savePatientData}
                disabled={loading || !patientServerConnected}
                style={{
                  width: '100%',
                  padding: '14px',
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '16px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  transition: 'all 0.3s ease',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  marginTop: '20px'
                }}
              >
                {loading ? (
                  <>
                    <i className="fas fa-spinner fa-spin"></i>
                    Saving...
                  </>
                ) : (
                  <>
                    <i className="fas fa-save"></i>
                    Save Patient Data
                  </>
                )}
              </button>
            )}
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
                      {prediction.disease || 'Unknown'}
                    </div>
                  </div>
                  
                  <div className="result-section">
                    <div className="result-label">
                      <i className={`fas ${getSeverityIcon(prediction.severity)}`}></i>
                      <span>Severity Level</span>
                    </div>
                    <div className={`severity-badge-large ${prediction.severity?.toLowerCase() || 'unknown'}`}>
                      <i className={`fas ${getSeverityIcon(prediction.severity)}`}></i>
                      {prediction.severity || 'Unknown'}
                    </div>
                  </div>

                  {prediction.recommended_treatment && (
                    <div className="result-section treatment-section">
                      <div className="result-label">
                        <i className="fas fa-pills"></i>
                        <span>Recommended Treatment</span>
                      </div>
                      <div className="treatment-box" style={{
                        padding: '15px',
                        background: '#e8f5e9',
                        borderRadius: '8px',
                        border: '1px solid #c8e6c9',
                        color: '#2e7d32',
                        fontSize: '15px',
                        lineHeight: '1.5'
                      }}>
                        {prediction.recommended_treatment}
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
                  <p><strong>Ward:</strong> -</p>
                  <p><strong>Bed:</strong> -</p>
                  <p><strong>Age:</strong> {vitals.Age} years</p>
                  <p><strong>Heart Rate:</strong> {vitals.Heart_Rate} bpm</p>
                  <p><strong>BP:</strong> {vitals.BP_Systolic}/{vitals.BP_Diastolic} mmHg</p>
                  <p><strong>SpO2:</strong> {vitals.SpO2}%</p>
                  <p><strong>Temperature:</strong> {vitals.Temperature}°C</p>
                  <p><strong>Respiratory Rate:</strong> {respiratoryRate}/min</p>
                  <p><strong>Observations:</strong> {clinicalObservations}</p>
                  <p><strong>Predicted Disease:</strong> {prediction?.disease || 'Unknown'}</p>
                  <p><strong>Severity:</strong> {prediction?.severity || 'Unknown'}</p>
                  <p><strong>Recommended Treatment:</strong> {prediction?.recommended_treatment || 'Treatment not available'}</p>
                  <p><strong>Treatments:</strong> -</p>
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
              <button className="modal-btn secondary" onClick={() => navigate('/hospital')}>
                <i className="fas fa-hospital"></i>
                Go to Hospital
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default VoiceReporting;
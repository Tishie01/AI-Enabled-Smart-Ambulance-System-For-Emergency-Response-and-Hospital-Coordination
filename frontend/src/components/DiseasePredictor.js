import React, { useState, useContext, useEffect } from 'react';
import { AuthContext } from './AuthContext';

const API_BASE_URL = 'http://localhost:5000';

const DiseasePredictor = () => {
  const { user } = useContext(AuthContext);
  const [activeTab, setActiveTab] = useState('single');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [apiStatus, setApiStatus] = useState(null);
  const [isCheckingApi, setIsCheckingApi] = useState(false);
  
  // Single prediction form state
  const [vitals, setVitals] = useState({
    Age: '',
    Heart_Rate: '',
    BP_Systolic: '',
    BP_Diastolic: '',
    SpO2: '',
    Temperature: ''
  });

  // Batch prediction state
  const [csvFile, setCsvFile] = useState(null);
  const [csvFileName, setCsvFileName] = useState('');
  const [batchResult, setBatchResult] = useState(null);
  const [previewData, setPreviewData] = useState(null);

  useEffect(() => {
    checkApiHealth();
    
    // Check if we need to set batch tab from homepage
    const activeTabFromStorage = sessionStorage.getItem('predictorTab');
    if (activeTabFromStorage === 'batch') {
      setActiveTab('batch');
      sessionStorage.removeItem('predictorTab');
    }
  }, []);

  const checkApiHealth = async () => {
    setIsCheckingApi(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/health`, {
        method: 'GET',
        headers: { 'Accept': 'application/json' }
      });
      
      if (response.ok) {
        const data = await response.json();
        setApiStatus({ 
          status: 'connected', 
          message: `✅ API connected. Disease Model: ${data.models_loaded ? '✓' : '✗'}`,
          details: data
        });
        setError('');
      } else {
        setApiStatus({ 
          status: 'error', 
          message: `❌ API returned status ${response.status}` 
        });
      }
    } catch (err) {
      setApiStatus({ 
        status: 'error', 
        message: `❌ Cannot connect to API at ${API_BASE_URL}. Make sure Flask server is running.` 
      });
    } finally {
      setIsCheckingApi(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setVitals(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSinglePredict = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResult(null);

    try {
      // Validate inputs
      for (const [key, value] of Object.entries(vitals)) {
        if (!value || value === '') {
          throw new Error(`Please enter ${key.replace('_', ' ')}`);
        }
        if (isNaN(value) || parseFloat(value) < 0) {
          throw new Error(`${key.replace('_', ' ')} must be a valid positive number`);
        }
      }

      const response = await fetch(`${API_BASE_URL}/api/predict`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(vitals)
      });

      const data = await response.json();

      if (data.success) {
        setResult(data);
      } else {
        throw new Error(data.error || 'Prediction failed');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCsvFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.type !== 'text/csv' && !file.name.endsWith('.csv')) {
        setError('Please upload a CSV file');
        return;
      }
      setCsvFile(file);
      setCsvFileName(file.name);
      setError('');
    }
  };

  const handleBatchPredict = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setBatchResult(null);

    try {
      if (!csvFile) {
        throw new Error('Please upload a CSV file');
      }

      const formData = new FormData();
      formData.append('csv_file', csvFile);

      const response = await fetch(`${API_BASE_URL}/api/batch-predict-csv`, {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Server error:', errorText);
        throw new Error(`Server returned ${response.status}`);
      }

      const data = await response.json();
      
      if (data.success) {
        setBatchResult(data);
      } else {
        throw new Error(data.error || 'Batch prediction failed');
      }
    } catch (err) {
      console.error('Batch prediction error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePreview = async () => {
    setLoading(true);
    setError('');
    setPreviewData(null);

    try {
      if (!csvFile) {
        throw new Error('Please upload a CSV file');
      }

      const formData = new FormData();
      formData.append('csv_file', csvFile);

      const response = await fetch(`${API_BASE_URL}/api/batch-predict-preview`, {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`);
      }

      const data = await response.json();
      
      if (data.success) {
        setPreviewData(data);
      } else {
        throw new Error(data.error || 'Preview failed');
      }
    } catch (err) {
      console.error('Preview error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const downloadResults = () => {
    if (batchResult?.download_url) {
      window.open(`${API_BASE_URL}${batchResult.download_url}`, '_blank');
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
    setResult(null);
  };

  // Helper function to get severity color
  const getSeverityColor = (severity) => {
    switch(severity?.toLowerCase()) {
      case 'mild':
        return '#10b981'; // Green
      case 'moderate':
        return '#f59e0b'; // Orange
      case 'severe':
        return '#ef4444'; // Red
      default:
        return '#667eea'; // Purple
    }
  };

  // Helper function to get severity icon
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

  // Helper function to get column names from preview data
  const getPreviewColumns = (previewData) => {
    if (previewData && previewData.preview && previewData.preview.length > 0) {
      return Object.keys(previewData.preview[0]);
    }
    return [];
  };

  if (!user) {
    return (
      <div className="predictor-container">
        <div className="login-message">
          <h2>Please log in to access the Disease Predictor</h2>
          <p>This tool helps predict diseases and severity levels based on patient vitals.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="predictor-container">
      <div className="voice-hero">
        <div className="hero-content">
          <div className="hero-icon">
            <i className="fas fa-heartbeat"></i>
          </div>
          <div className="hero-text">
            <h1>AI-Powered Disease & Severity Predictor</h1>
            <p>
              Analyze patient vitals using advanced machine learning algorithms 
              to predict potential diseases and severity levels instantly.
            </p>
          </div>
        </div>
        <div className="hero-stats">
          <div className="hero-stat">
            <i className="fas fa-robot"></i>
            <span>ML Powered</span>
          </div>
          <div className="hero-stat">
            <i className="fas fa-chart-line"></i>
            <span>Real-time Analysis</span>
          </div>
          <div className="hero-stat">
            <i className="fas fa-bolt"></i>
            <span>Instant Results</span>
          </div>
          <div className="hero-stat">
            <i className="fas fa-exclamation-triangle"></i>
            <span>Severity Prediction</span>
          </div>
        </div>
      </div>

      {/* API Status Indicator */}
      {apiStatus && (
        <div className={`api-status ${apiStatus.status}`}>
          <i className={`fas fa-${apiStatus.status === 'connected' ? 'check-circle' : 'exclamation-circle'}`}></i>
          <span>{apiStatus.message}</span>
          <button 
            onClick={checkApiHealth} 
            className="refresh-status"
            disabled={isCheckingApi}
          >
            <i className={`fas fa-sync-alt ${isCheckingApi ? 'fa-spin' : ''}`}></i> 
            {isCheckingApi ? 'Checking...' : 'Refresh'}
          </button>
        </div>
      )}

      {error && (
        <div className="error-message">
          <i className="fas fa-exclamation-circle"></i>
          <span>{error}</span>
          <button onClick={() => setError('')} className="dismiss-error">×</button>
        </div>
      )}

      {/* Tab Navigation */}
      <div className="tab-navigation">
        <button 
          className={`tab-btn ${activeTab === 'single' ? 'active' : ''}`}
          onClick={() => setActiveTab('single')}
        >
          <i className="fas fa-user-md"></i>
          Single Prediction
        </button>
        <button 
          className={`tab-btn ${activeTab === 'batch' ? 'active' : ''}`}
          onClick={() => setActiveTab('batch')}
        >
          <i className="fas fa-users"></i>
          Batch Prediction
        </button>
      </div>

      {/* Single Prediction Form */}
      {activeTab === 'single' && (
        <div className="single-prediction-section">
          <form onSubmit={handleSinglePredict} className="predictor-form">
            <div className="form-section">
              <h3>Enter Patient Vitals</h3>
              <div className="form-grid">
                <div className="form-group">
                  <label>Age (years)</label>
                  <input
                    type="number"
                    name="Age"
                    value={vitals.Age}
                    onChange={handleInputChange}
                    placeholder="e.g., 45"
                    min="0"
                    max="120"
                    step="1"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Heart Rate (bpm)</label>
                  <input
                    type="number"
                    name="Heart_Rate"
                    value={vitals.Heart_Rate}
                    onChange={handleInputChange}
                    placeholder="e.g., 72"
                    min="0"
                    max="250"
                    step="1"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>BP Systolic (mmHg)</label>
                  <input
                    type="number"
                    name="BP_Systolic"
                    value={vitals.BP_Systolic}
                    onChange={handleInputChange}
                    placeholder="e.g., 120"
                    min="0"
                    max="250"
                    step="1"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>BP Diastolic (mmHg)</label>
                  <input
                    type="number"
                    name="BP_Diastolic"
                    value={vitals.BP_Diastolic}
                    onChange={handleInputChange}
                    placeholder="e.g., 80"
                    min="0"
                    max="200"
                    step="1"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>SpO2 (%)</label>
                  <input
                    type="number"
                    name="SpO2"
                    value={vitals.SpO2}
                    onChange={handleInputChange}
                    placeholder="e.g., 98"
                    min="0"
                    max="100"
                    step="1"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Temperature (°C)</label>
                  <input
                    type="number"
                    name="Temperature"
                    value={vitals.Temperature}
                    onChange={handleInputChange}
                    placeholder="e.g., 37.0"
                    min="30"
                    max="45"
                    step="0.1"
                    required
                  />
                </div>
              </div>

              <div className="action-buttons">
                <button 
                  type="button" 
                  className="reset-btn"
                  onClick={resetForm}
                >
                  <i className="fas fa-undo"></i>
                  Reset
                </button>
                
                <button 
                  type="submit" 
                  className="predict-btn"
                  disabled={loading || apiStatus?.status !== 'connected'}
                >
                  {loading ? (
                    <>
                      <i className="fas fa-spinner fa-spin"></i>
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-play"></i>
                      Predict Disease & Severity
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {/* Single Prediction Result */}
          {result && (
            <div className="prediction-result">
              <h3>🔬 Prediction Results</h3>
              <div className="result-card">
                {/* Disease Prediction */}
                <div className="result-section">
                  <div className="result-header">
                    <i className="fas fa-stethoscope"></i>
                    <span className="result-label">Predicted Disease:</span>
                  </div>
                  <div className="result-value disease-value">{result.prediction.disease}</div>
                </div>

                {/* Severity Prediction */}
                <div className="result-section">
                  <div className="result-header">
                    <i className={`fas ${getSeverityIcon(result.prediction.severity)}`}></i>
                    <span className="result-label">Severity Level:</span>
                  </div>
                  <div className="severity-display">
                    <div 
                      className={`severity-badge-large ${result.prediction.severity?.toLowerCase()}`}
                    >
                      <i className={`fas ${getSeverityIcon(result.prediction.severity)}`}></i>
                      <span>{result.prediction.severity}</span>
                    </div>
                  </div>
                </div>

                {/* Treatment Recommendation */}
                {result.prediction.recommended_treatment && (
                  <div className="result-section treatment-section">
                    <div className="result-header">
                      <i className="fas fa-pills"></i>
                      <span className="result-label">Recommended Treatment:</span>
                    </div>

                    <div className="treatment-box">
                      {result.prediction.recommended_treatment}
                    </div>
                  </div>
                )}

                {/* Confidence Scores */}
                {result.probabilities && (
                  <div className="probabilities">
                    <h4>Confidence Scores:</h4>
                    
                    {/* Disease Probabilities */}
                    <div className="probability-section">
                      <h5>Disease Probabilities</h5>
                      {Object.entries(result.probabilities.disease || {}).map(([disease, prob]) => (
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

                    {/* Severity Probabilities */}
                    <div className="probability-section">
                      <h5>Severity Probabilities</h5>
                      {Object.entries(result.probabilities.severity || {}).map(([severity, prob]) => (
                        <div key={severity} className="probability-item">
                          <span className="disease-name">{severity}</span>
                          <div className="progress-bar">
                            <div 
                              className="progress-fill" 
                              style={{ 
                                width: `${prob * 100}%`,
                                background: getSeverityColor(severity)
                              }}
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
          )}
        </div>
      )}

      {/* Batch CSV Upload Section */}
      {activeTab === 'batch' && (
        <div className="batch-csv-section">
          <form onSubmit={handleBatchPredict} className="predictor-form">
            <div className="form-section">
              <h3>Batch Prediction from CSV</h3>
              <p className="section-description">
                Upload a CSV file with patient vitals to get disease and severity predictions for all patients.
                Required columns: Age, Heart_Rate, BP_Systolic, BP_Diastolic, SpO2, Temperature
              </p>
              
              <div className="file-upload-grid">
                <div className="file-upload-card">
                  <div className="file-upload-icon">
                    <i className="fas fa-file-csv"></i>
                  </div>
                  <h4>Patient Data CSV</h4>
                  <label className="file-upload-label large">
                    <i className="fas fa-cloud-upload-alt"></i>
                    {csvFileName ? 'Change CSV' : 'Select CSV File'}
                    <input
                      type="file"
                      accept=".csv"
                      onChange={handleCsvFileChange}
                      style={{ display: 'none' }}
                    />
                  </label>
                  {csvFileName && (
                    <div className="selected-file">
                      <i className="fas fa-check-circle"></i>
                      <span>{csvFileName}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="action-buttons">
                <button 
                  type="button" 
                  className="preview-btn"
                  onClick={handlePreview}
                  disabled={loading || !csvFile}
                >
                  <i className="fas fa-eye"></i>
                  Preview Results
                </button>
                
                <button 
                  type="submit" 
                  className="predict-btn"
                  disabled={loading || !csvFile || apiStatus?.status !== 'connected'}
                >
                  {loading ? (
                    <>
                      <i className="fas fa-spinner fa-spin"></i>
                      Processing...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-play"></i>
                      Run Batch Prediction
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {/* Preview Results - FIXED: removed dependency on summary object */}
          {previewData && previewData.preview && (
            <div className="preview-section">
              <h3>📊 Data Preview with Predictions</h3>
              <div className="summary-stats">
                <div className="stat-card">
                  <span className="stat-label">Preview Rows</span>
                  <span className="stat-value">{previewData.preview.length}</span>
                </div>
              </div>
              
              <div className="preview-table">
                <table>
                  <thead>
                    <tr>
                      {getPreviewColumns(previewData).map(col => (
                        <th key={col}>{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {previewData.preview.map((row, idx) => (
                      <tr key={idx}>
                        {getPreviewColumns(previewData).map(col => {
                          // Add color coding for severity in preview
                          if (col === 'Predicted_Severity') {
                            return (
                              <td key={col}>
                                <span 
                                  className="severity-badge"
                                  style={{ 
                                    backgroundColor: getSeverityColor(row[col]),
                                    color: 'white',
                                    padding: '0.25rem 0.5rem',
                                    borderRadius: '4px',
                                    fontSize: '0.85rem'
                                  }}
                                >
                                  {row[col]}
                                </span>
                              </td>
                            );
                          }
                          return <td key={col}>{row[col]}</td>;
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Batch Results */}
          {batchResult && (
            <div className="batch-results">
              <h3>✅ Batch Processing Complete</h3>
              <div className="result-summary">
                <div className="result-stat">
                  <i className="fas fa-users"></i>
                  <div>
                    <span className="stat-label">Processed</span>
                    <span className="stat-value">{batchResult.total_predictions} Patients</span>
                  </div>
                </div>
              </div>

              {/* Disease Distribution */}
              {batchResult.disease_distribution && (
                <div className="distribution-section">
                  <h4>📊 Disease Distribution</h4>
                  <div className="distribution-list">
                    {Object.entries(batchResult.disease_distribution).map(([disease, count]) => (
                      <div key={disease} className="distribution-item">
                        <span className="disease-name">{disease}</span>
                        <span className="disease-count">{count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Severity Distribution */}
              {batchResult.severity_distribution && (
                <div className="distribution-section">
                  <h4>⚠️ Severity Distribution</h4>
                  <div className="distribution-list">
                    {Object.entries(batchResult.severity_distribution).map(([severity, count]) => (
                      <div key={severity} className="distribution-item">
                        <span className="disease-name">{severity}</span>
                        <span 
                          className="disease-count"
                          style={{ 
                            background: getSeverityColor(severity),
                            color: 'white'
                          }}
                        >
                          {count}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button className="download-btn" onClick={downloadResults}>
                <i className="fas fa-download"></i>
                Download Results CSV (Includes Disease & Severity)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DiseasePredictor;
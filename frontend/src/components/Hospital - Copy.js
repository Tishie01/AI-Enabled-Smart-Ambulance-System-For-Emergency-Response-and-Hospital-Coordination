import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from './AuthContext';
import { useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';

const API_BASE_URL = 'http://localhost:5000';

const HospitalPage = () => {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [showAssignmentModal, setShowAssignmentModal] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [filterStatus, setFilterStatus] = useState('all'); // all, admitted, discharged
  const [searchTerm, setSearchTerm] = useState('');
  
  // Assignment form state
  const [assignmentForm, setAssignmentForm] = useState({
    wardNumber: '',
    bedNumber: '',
    treatments: '',
    status: 'admitted'
  });

  // Fetch patients on component mount
  useEffect(() => {
    fetchPatients();
  }, []);

  const fetchPatients = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/api/patients`);
      
      if (!response.ok) {
        throw new Error('Failed to fetch patients');
      }
      
      const data = await response.json();
      
      if (data.success) {
        setPatients(data.patients);
      } else {
        throw new Error(data.error || 'Failed to fetch patients');
      }
    } catch (err) {
      console.error('Fetch patients error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Open assignment modal for a patient
  const handleAssignPatient = (patient) => {
    setSelectedPatient(patient);
    setAssignmentForm({
      wardNumber: patient.wardNumber || '',
      bedNumber: patient.bedNumber || '',
      treatments: patient.treatments || '',
      status: patient.status || 'admitted'
    });
    setShowAssignmentModal(true);
  };

  // Save patient assignment
  const savePatientAssignment = async () => {
    try {
      if (!selectedPatient) return;
      
      if (!assignmentForm.wardNumber || !assignmentForm.bedNumber) {
        throw new Error('Please fill in ward number and bed number');
      }
      
      setLoading(true);
      setError('');
      
      const response = await fetch(`${API_BASE_URL}/api/patients/${selectedPatient.patientId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          wardNumber: assignmentForm.wardNumber,
          bedNumber: assignmentForm.bedNumber,
          treatments: assignmentForm.treatments,
          status: assignmentForm.status
        })
      });
      
      if (!response.ok) {
        throw new Error('Failed to update patient');
      }
      
      const data = await response.json();
      
      if (data.success) {
        setSuccess('Patient assignment updated successfully');
        setShowAssignmentModal(false);
        fetchPatients(); // Refresh the list
      } else {
        throw new Error(data.error || 'Failed to update patient');
      }
    } catch (err) {
      console.error('Update patient error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Generate QR code for patient
  const generatePatientQR = async (patient) => {
    try {
      const qrData = {
        patientId: patient.patientId,
        wardNumber: patient.wardNumber,
        bedNumber: patient.bedNumber,
        vitals: {
          Age: patient.age,
          Heart_Rate: patient.heartRate,
          BP_Systolic: patient.bpSystolic,
          BP_Diastolic: patient.bpDiastolic,
          SpO2: patient.spo2,
          Temperature: patient.temperature
        },
        respiratoryRate: patient.respiratoryRate,
        clinicalObservations: patient.clinicalObservations,
        prediction: {
          disease: patient.predictedDisease,
          severity: patient.severity
        },
        treatments: patient.treatments,
        timestamp: patient.timestamp,
        reportedBy: patient.reportedBy,
        status: patient.status
      };
      
      const qrCodeDataUrl = await QRCode.toDataURL(JSON.stringify(qrData, null, 2));
      setQrCodeUrl(qrCodeDataUrl);
      setSelectedPatient(patient);
      setShowQRModal(true);
    } catch (err) {
      setError(err.message);
    }
  };

  // Discharge patient
  const dischargePatient = async (patientId) => {
    if (!window.confirm('Are you sure you want to discharge this patient?')) {
      return;
    }
    
    try {
      setLoading(true);
      
      const response = await fetch(`${API_BASE_URL}/api/patients/${patientId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: 'discharged'
        })
      });
      
      if (!response.ok) {
        throw new Error('Failed to discharge patient');
      }
      
      const data = await response.json();
      
      if (data.success) {
        setSuccess('Patient discharged successfully');
        fetchPatients(); // Refresh the list
      } else {
        throw new Error(data.error || 'Failed to discharge patient');
      }
    } catch (err) {
      console.error('Discharge patient error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Download QR code
  const downloadQRCode = () => {
    if (qrCodeUrl && selectedPatient) {
      const link = document.createElement('a');
      link.href = qrCodeUrl;
      link.download = `patient-${selectedPatient.patientId}-qr.png`;
      link.click();
    }
  };

  // Filter patients based on status and search
  const filteredPatients = patients.filter(patient => {
    // Filter by status
    if (filterStatus !== 'all' && patient.status !== filterStatus) {
      return false;
    }
    
    // Filter by search term
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return (
        patient.patientId?.toLowerCase().includes(term) ||
        patient.wardNumber?.toLowerCase().includes(term) ||
        patient.bedNumber?.toLowerCase().includes(term) ||
        patient.predictedDisease?.toLowerCase().includes(term)
      );
    }
    
    return true;
  });

  // Get severity color
  const getSeverityColor = (severity) => {
    switch(severity?.toLowerCase()) {
      case 'mild':
        return '#10b981';
      case 'moderate':
        return '#f59e0b';
      case 'severe':
        return '#ef4444';
      default:
        return '#6c757d';
    }
  };

  // Format date
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString();
  };

  if (!user) {
    return (
      <div className="hospital-container">
        <div className="login-message">
          <h2>Please log in to access Hospital Dashboard</h2>
        </div>
      </div>
    );
  }

  return (
    <div className="hospital-container">
      {/* Header */}
      <div className="hospital-header">
        <div className="header-content">
          <h1>
            <i className="fas fa-hospital"></i>
            Hospital Dashboard
          </h1>
          <p>Manage patient admissions and assignments</p>
        </div>
        <div className="header-actions">
          <button
            className="btn-primary"
            onClick={() => navigate('/voice-reporting')}
          >
            <i className="fas fa-microphone"></i>
            New Voice Report
          </button>
          <button
            className="btn-secondary"
            onClick={fetchPatients}
          >
            <i className="fas fa-sync-alt"></i>
            Refresh
          </button>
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

      {/* Filters and Search */}
      <div className="filters-section">
        <div className="search-box">
          <i className="fas fa-search"></i>
          <input
            type="text"
            placeholder="Search by Patient ID, Ward, Bed, or Disease..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        
        <div className="status-filters">
          <button
            className={`filter-btn ${filterStatus === 'all' ? 'active' : ''}`}
            onClick={() => setFilterStatus('all')}
          >
            All Patients
          </button>
          <button
            className={`filter-btn ${filterStatus === 'admitted' ? 'active' : ''}`}
            onClick={() => setFilterStatus('admitted')}
          >
            <i className="fas fa-user-check"></i>
            Admitted
          </button>
          <button
            className={`filter-btn ${filterStatus === 'discharged' ? 'active' : ''}`}
            onClick={() => setFilterStatus('discharged')}
          >
            <i className="fas fa-user-minus"></i>
            Discharged
          </button>
        </div>
      </div>

      {/* Patients List */}
      <div className="patients-list">
        {loading ? (
          <div className="loading-spinner">
            <i className="fas fa-spinner fa-spin"></i>
            Loading patients...
          </div>
        ) : filteredPatients.length === 0 ? (
          <div className="no-patients">
            <i className="fas fa-ambulance"></i>
            <h3>No patients found</h3>
            <p>Add new patients using Voice Reporting</p>
            <button
              className="btn-primary"
              onClick={() => navigate('/voice-reporting')}
            >
              <i className="fas fa-microphone"></i>
              Go to Voice Reporting
            </button>
          </div>
        ) : (
          <div className="patients-grid">
            {filteredPatients.map((patient) => (
              <div key={patient._id || patient.patientId} className="patient-card">
                <div className="patient-card-header">
                  <div className="patient-id">
                    <i className="fas fa-id-card"></i>
                    <span>{patient.patientId}</span>
                  </div>
                  <div className={`status-badge ${patient.status}`}>
                    {patient.status === 'admitted' ? (
                      <>
                        <i className="fas fa-check-circle"></i>
                        Admitted
                      </>
                    ) : (
                      <>
                        <i className="fas fa-clock"></i>
                        Discharged
                      </>
                    )}
                  </div>
                </div>

                <div className="patient-card-body">
                  <div className="patient-info">
                    <div className="info-row">
                      <i className="fas fa-map-marker-alt"></i>
                      <span>
                        Ward: {patient.wardNumber || 'Not assigned'} | 
                        Bed: {patient.bedNumber || 'Not assigned'}
                      </span>
                    </div>
                    
                    <div className="info-row">
                      <i className="fas fa-calendar-alt"></i>
                      <span>Reported: {formatDate(patient.timestamp)}</span>
                    </div>
                    
                    <div className="info-row">
                      <i className="fas fa-user-md"></i>
                      <span>Reported by: {patient.reportedBy}</span>
                    </div>
                  </div>

                  <div className="vitals-summary">
                    <h4>Vital Signs</h4>
                    <div className="vitals-grid">
                      <div className="vital-item">
                        <span className="vital-label">Age</span>
                        <span className="vital-value">{patient.age}</span>
                      </div>
                      <div className="vital-item">
                        <span className="vital-label">HR</span>
                        <span className="vital-value">{patient.heartRate}</span>
                      </div>
                      <div className="vital-item">
                        <span className="vital-label">BP</span>
                        <span className="vital-value">{patient.bpSystolic}/{patient.bpDiastolic}</span>
                      </div>
                      <div className="vital-item">
                        <span className="vital-label">SpO2</span>
                        <span className="vital-value">{patient.spo2}%</span>
                      </div>
                      <div className="vital-item">
                        <span className="vital-label">Temp</span>
                        <span className="vital-value">{patient.temperature}°C</span>
                      </div>
                    </div>
                  </div>

                  <div className="prediction-summary">
                    <div className="disease-info">
                      <i className="fas fa-stethoscope"></i>
                      <span className="disease-name">{patient.predictedDisease}</span>
                    </div>
                    <div 
                      className="severity-badge"
                      style={{
                        backgroundColor: getSeverityColor(patient.severity),
                        color: 'white'
                      }}
                    >
                      <i className={`fas fa-${patient.severity?.toLowerCase() === 'mild' ? 'smile' : 
                                          patient.severity?.toLowerCase() === 'moderate' ? 'meh' : 
                                          patient.severity?.toLowerCase() === 'severe' ? 'frown' : 'circle'}`}>
                      </i>
                      {patient.severity}
                    </div>
                  </div>

                  {patient.clinicalObservations && (
                    <div className="observations">
                      <i className="fas fa-notes-medical"></i>
                      <span>{patient.clinicalObservations}</span>
                    </div>
                  )}

                  {patient.treatments && (
                    <div className="treatments">
                      <i className="fas fa-pills"></i>
                      <span>{patient.treatments}</span>
                    </div>
                  )}
                </div>

                <div className="patient-card-footer">
                  <button
                    className="action-btn assign"
                    onClick={() => handleAssignPatient(patient)}
                    disabled={patient.status === 'discharged'}
                  >
                    <i className="fas fa-edit"></i>
                    {patient.wardNumber ? 'Edit Assignment' : 'Assign'}
                  </button>
                  
                  <button
                    className="action-btn qr"
                    onClick={() => generatePatientQR(patient)}
                  >
                    <i className="fas fa-qrcode"></i>
                    QR Code
                  </button>
                  
                  {patient.status === 'admitted' && (
                    <button
                      className="action-btn discharge"
                      onClick={() => dischargePatient(patient.patientId)}
                    >
                      <i className="fas fa-sign-out-alt"></i>
                      Discharge
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Assignment Modal */}
      {showAssignmentModal && selectedPatient && (
        <div className="modal-overlay" onClick={() => setShowAssignmentModal(false)}>
          <div className="modal-content assignment-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>
                <i className="fas fa-edit"></i>
                Patient Assignment
              </h3>
              <button className="modal-close" onClick={() => setShowAssignmentModal(false)}>
                <i className="fas fa-times"></i>
              </button>
            </div>
            
            <div className="modal-body">
              <div className="patient-summary">
                <p><strong>Patient ID:</strong> {selectedPatient.patientId}</p>
                <p><strong>Predicted Disease:</strong> {selectedPatient.predictedDisease}</p>
                <p><strong>Severity:</strong> {selectedPatient.severity}</p>
              </div>
              
              <div className="assignment-form">
                <div className="form-group">
                  <label>Ward Number *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={assignmentForm.wardNumber}
                    onChange={(e) => setAssignmentForm(prev => ({ ...prev, wardNumber: e.target.value }))}
                    placeholder="e.g., WARD-A"
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label>Bed Number *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={assignmentForm.bedNumber}
                    onChange={(e) => setAssignmentForm(prev => ({ ...prev, bedNumber: e.target.value }))}
                    placeholder="e.g., BED-12"
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label>Treatments Provided</label>
                  <textarea
                    className="form-textarea"
                    value={assignmentForm.treatments}
                    onChange={(e) => setAssignmentForm(prev => ({ ...prev, treatments: e.target.value }))}
                    placeholder="Oxygen, IV fluids, medications..."
                    rows={3}
                  />
                </div>
              </div>
            </div>
            
            <div className="modal-footer">
              <button 
                className="modal-btn secondary" 
                onClick={() => setShowAssignmentModal(false)}
              >
                Cancel
              </button>
              <button 
                className="modal-btn primary" 
                onClick={savePatientAssignment}
                disabled={loading}
              >
                {loading ? (
                  <>
                    <i className="fas fa-spinner fa-spin"></i>
                    Saving...
                  </>
                ) : (
                  'Save Assignment'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Code Modal */}
      {showQRModal && selectedPatient && (
        <div className="modal-overlay" onClick={() => setShowQRModal(false)}>
          <div className="modal-content qr-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>
                <i className="fas fa-qrcode"></i>
                Patient QR Code
              </h3>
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
                  <p><strong>Patient ID:</strong> {selectedPatient.patientId}</p>
                  <p><strong>Ward:</strong> {selectedPatient.wardNumber || 'Not assigned'}</p>
                  <p><strong>Bed:</strong> {selectedPatient.bedNumber || 'Not assigned'}</p>
                  <p><strong>Age:</strong> {selectedPatient.age} years</p>
                  <p><strong>Heart Rate:</strong> {selectedPatient.heartRate} bpm</p>
                  <p><strong>BP:</strong> {selectedPatient.bpSystolic}/{selectedPatient.bpDiastolic} mmHg</p>
                  <p><strong>SpO2:</strong> {selectedPatient.spo2}%</p>
                  <p><strong>Temperature:</strong> {selectedPatient.temperature}°C</p>
                  <p><strong>Respiratory Rate:</strong> {selectedPatient.respiratoryRate || 'N/A'}/min</p>
                  <p><strong>Observations:</strong> {selectedPatient.clinicalObservations || 'None'}</p>
                  <p><strong>Predicted Disease:</strong> {selectedPatient.predictedDisease}</p>
                  <p><strong>Severity:</strong> {selectedPatient.severity}</p>
                  <p><strong>Treatments:</strong> {selectedPatient.treatments || 'None'}</p>
                  <p><strong>Status:</strong> {selectedPatient.status}</p>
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

      <style jsx>{`
        .hospital-container {
          max-width: 1400px;
          margin: 0 auto;
          padding: 20px;
        }

        .hospital-header {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          border-radius: 15px;
          padding: 30px;
          margin-bottom: 30px;
          color: white;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .header-content h1 {
          margin: 0 0 10px 0;
          font-size: 32px;
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .header-content p {
          margin: 0;
          opacity: 0.9;
          font-size: 16px;
        }

        .header-actions {
          display: flex;
          gap: 10px;
        }

        .btn-primary, .btn-secondary {
          padding: 12px 24px;
          border: none;
          border-radius: 8px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 8px;
          transition: all 0.3s ease;
        }

        .btn-primary {
          background: white;
          color: #667eea;
        }

        .btn-primary:hover {
          transform: translateY(-2px);
          box-shadow: 0 5px 15px rgba(255, 255, 255, 0.3);
        }

        .btn-secondary {
          background: rgba(255, 255, 255, 0.2);
          color: white;
          backdrop-filter: blur(10px);
        }

        .btn-secondary:hover {
          background: rgba(255, 255, 255, 0.3);
        }

        .filters-section {
          display: flex;
          gap: 20px;
          margin-bottom: 30px;
          flex-wrap: wrap;
        }

        .search-box {
          flex: 1;
          min-width: 300px;
          position: relative;
        }

        .search-box i {
          position: absolute;
          left: 15px;
          top: 50%;
          transform: translateY(-50%);
          color: #6c757d;
        }

        .search-box input {
          width: 100%;
          padding: 12px 12px 12px 45px;
          border: 2px solid #e0e0e0;
          border-radius: 8px;
          font-size: 16px;
          transition: border-color 0.3s ease;
        }

        .search-box input:focus {
          outline: none;
          border-color: #667eea;
        }

        .status-filters {
          display: flex;
          gap: 10px;
        }

        .filter-btn {
          padding: 10px 20px;
          border: 2px solid #e0e0e0;
          border-radius: 8px;
          background: white;
          color: #6c757d;
          cursor: pointer;
          font-size: 14px;
          font-weight: 600;
          display: flex;
          align-items: center;
          gap: 8px;
          transition: all 0.3s ease;
        }

        .filter-btn.active {
          background: #667eea;
          color: white;
          border-color: #667eea;
        }

        .filter-btn:hover {
          border-color: #667eea;
        }

        .patients-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(400px, 1fr));
          gap: 20px;
        }

        .patient-card {
          background: white;
          border-radius: 15px;
          box-shadow: 0 5px 15px rgba(0, 0, 0, 0.1);
          overflow: hidden;
          transition: transform 0.3s ease, box-shadow 0.3s ease;
        }

        .patient-card:hover {
          transform: translateY(-5px);
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15);
        }

        .patient-card-header {
          padding: 15px 20px;
          background: linear-gradient(135deg, #667eea20 0%, #764ba220 100%);
          border-bottom: 1px solid #e0e0e0;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .patient-id {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 18px;
          font-weight: 600;
          color: #333;
        }

        .patient-id i {
          color: #667eea;
        }

        .status-badge {
          padding: 6px 12px;
          border-radius: 20px;
          font-size: 12px;
          font-weight: 600;
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .status-badge.admitted {
          background: #10b98120;
          color: #10b981;
        }

        .status-badge.discharged {
          background: #6c757d20;
          color: #6c757d;
        }

        .patient-card-body {
          padding: 20px;
        }

        .patient-info {
          margin-bottom: 15px;
        }

        .info-row {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 8px;
          color: #6c757d;
          font-size: 14px;
        }

        .info-row i {
          width: 16px;
          color: #667eea;
        }

        .vitals-summary h4 {
          margin: 0 0 10px 0;
          font-size: 14px;
          color: #333;
        }

        .vitals-grid {
          display: grid;
          grid-template-columns: repeat(5, 1fr);
          gap: 10px;
          margin-bottom: 15px;
        }

        .vital-item {
          text-align: center;
          padding: 8px;
          background: #f8f9fa;
          border-radius: 8px;
        }

        .vital-label {
          display: block;
          font-size: 12px;
          color: #6c757d;
          margin-bottom: 4px;
        }

        .vital-value {
          display: block;
          font-size: 16px;
          font-weight: 600;
          color: #333;
        }

        .prediction-summary {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 15px;
          padding: 10px;
          background: linear-gradient(135deg, #667eea10 0%, #764ba210 100%);
          border-radius: 8px;
        }

        .disease-info {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .disease-info i {
          color: #667eea;
        }

        .disease-name {
          font-weight: 600;
          color: #333;
        }

        .severity-badge {
          padding: 6px 12px;
          border-radius: 20px;
          font-size: 12px;
          font-weight: 600;
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .observations, .treatments {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          margin-top: 10px;
          padding: 10px;
          background: #f8f9fa;
          border-radius: 8px;
          font-size: 14px;
          color: #6c757d;
        }

        .observations i, .treatments i {
          color: #667eea;
          margin-top: 3px;
        }

        .patient-card-footer {
          padding: 15px 20px;
          background: #f8f9fa;
          border-top: 1px solid #e0e0e0;
          display: flex;
          gap: 10px;
        }

        .action-btn {
          flex: 1;
          padding: 8px;
          border: none;
          border-radius: 6px;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          transition: all 0.3s ease;
        }

        .action-btn.assign {
          background: #667eea20;
          color: #667eea;
        }

        .action-btn.assign:hover:not(:disabled) {
          background: #667eea;
          color: white;
        }

        .action-btn.qr {
          background: #10b98120;
          color: #10b981;
        }

        .action-btn.qr:hover {
          background: #10b981;
          color: white;
        }

        .action-btn.discharge {
          background: #ef444420;
          color: #ef4444;
        }

        .action-btn.discharge:hover {
          background: #ef4444;
          color: white;
        }

        .action-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .no-patients {
          text-align: center;
          padding: 60px;
          background: white;
          border-radius: 15px;
          box-shadow: 0 5px 15px rgba(0, 0, 0, 0.1);
        }

        .no-patients i {
          font-size: 64px;
          color: #667eea;
          margin-bottom: 20px;
        }

        .no-patients h3 {
          margin: 0 0 10px 0;
          color: #333;
        }

        .no-patients p {
          color: #6c757d;
          margin-bottom: 20px;
        }

        .loading-spinner {
          text-align: center;
          padding: 60px;
          color: #667eea;
          font-size: 18px;
        }

        .loading-spinner i {
          margin-right: 10px;
        }

        .modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.5);
          display: flex;
          justify-content: center;
          align-items: center;
          z-index: 1000;
          animation: fadeIn 0.3s ease;
        }

        .modal-content {
          background: white;
          border-radius: 15px;
          max-width: 600px;
          width: 90%;
          max-height: 90vh;
          overflow-y: auto;
          animation: slideUp 0.3s ease;
        }

        .modal-header {
          padding: 20px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .modal-header h3 {
          margin: 0;
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .modal-close {
          background: none;
          border: none;
          color: white;
          font-size: 24px;
          cursor: pointer;
          padding: 0;
          line-height: 1;
        }

        .modal-body {
          padding: 20px;
        }

        .modal-footer {
          padding: 20px;
          background: #f8f9fa;
          border-top: 1px solid #e0e0e0;
          display: flex;
          justify-content: flex-end;
          gap: 10px;
        }

        .modal-btn {
          padding: 10px 20px;
          border: none;
          border-radius: 6px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 8px;
          transition: all 0.3s ease;
        }

        .modal-btn.primary {
          background: #667eea;
          color: white;
        }

        .modal-btn.primary:hover {
          background: #5a67d8;
        }

        .modal-btn.secondary {
          background: #e0e0e0;
          color: #333;
        }

        .modal-btn.secondary:hover {
          background: #d0d0d0;
        }

        .patient-summary {
          margin-bottom: 20px;
          padding: 15px;
          background: #f8f9fa;
          border-radius: 8px;
        }

        .patient-summary p {
          margin: 5px 0;
          color: #333;
        }

        .assignment-form {
          display: flex;
          flex-direction: column;
          gap: 15px;
        }

        .form-group {
          display: flex;
          flex-direction: column;
          gap: 5px;
        }

        .form-group label {
          font-size: 14px;
          font-weight: 600;
          color: #333;
        }

        .form-input, .form-textarea {
          padding: 10px;
          border: 2px solid #e0e0e0;
          border-radius: 6px;
          font-size: 14px;
          transition: border-color 0.3s ease;
        }

        .form-input:focus, .form-textarea:focus {
          outline: none;
          border-color: #667eea;
        }

        .form-textarea {
          resize: vertical;
          min-height: 80px;
        }

        .qr-code-display {
          text-align: center;
          margin-bottom: 20px;
        }

        .qr-code-display img {
          max-width: 200px;
          border: 2px solid #e0e0e0;
          border-radius: 8px;
          padding: 10px;
          background: white;
        }

        .qr-info h4 {
          margin: 0 0 15px 0;
          color: #333;
        }

        .info-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 10px;
        }

        .info-grid p {
          margin: 0;
          font-size: 14px;
          color: #6c757d;
        }

        .info-grid p strong {
          color: #333;
          display: block;
          margin-bottom: 2px;
        }

        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @media (max-width: 768px) {
          .hospital-header {
            flex-direction: column;
            text-align: center;
            gap: 20px;
          }

          .filters-section {
            flex-direction: column;
          }

          .status-filters {
            justify-content: center;
          }

          .patients-grid {
            grid-template-columns: 1fr;
          }

          .info-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
};

export default HospitalPage;
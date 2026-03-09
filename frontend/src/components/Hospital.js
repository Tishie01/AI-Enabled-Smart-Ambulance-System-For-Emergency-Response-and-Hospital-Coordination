import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from './AuthContext';
import { useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';

const API_BASE_URL = 'http://localhost:5002'; // Keep as 5001 to match your server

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
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: 'timestamp', direction: 'desc' });
  
  // Assignment form state - with guardian information
  const [assignmentForm, setAssignmentForm] = useState({
    wardNumber: '',
    bedNumber: '',
    guardianName: '',
    guardianNic: '',
    guardianPhone: ''
  });

  // Dashboard statistics
  const [stats, setStats] = useState({
    totalPatients: 0,
    assignedPatients: 0,
    unassignedPatients: 0,
    severeCases: 0
  });

  // Fetch patients on component mount
  useEffect(() => {
    fetchPatients();
  }, []);

  // Update stats when patients change
  useEffect(() => {
    calculateStats();
  }, [patients]);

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

  const calculateStats = () => {
    const total = patients.length;
    const assigned = patients.filter(p => p.wardNumber && p.wardNumber !== '-' && p.bedNumber && p.bedNumber !== '-').length;
    const unassigned = patients.filter(p => !p.wardNumber || p.wardNumber === '-' || !p.bedNumber || p.bedNumber === '-').length;
    const severe = patients.filter(p => p.severity?.toLowerCase() === 'severe').length;

    setStats({
      totalPatients: total,
      assignedPatients: assigned,
      unassignedPatients: unassigned,
      severeCases: severe
    });
  };

  // Helper function to determine if patient is assigned
  const isPatientAssigned = (patient) => {
    return patient.wardNumber && patient.wardNumber !== '-' && patient.bedNumber && patient.bedNumber !== '-';
  };

  // Open assignment modal for a patient
  const handleAssignPatient = (patient) => {
    setSelectedPatient(patient);
    setAssignmentForm({
      wardNumber: patient.wardNumber || '',
      bedNumber: patient.bedNumber || '',
      guardianName: patient.guardianName || '',
      guardianNic: patient.guardianNic || '',
      guardianPhone: patient.guardianPhone || ''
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
          guardianName: assignmentForm.guardianName,
          guardianNic: assignmentForm.guardianNic,
          guardianPhone: assignmentForm.guardianPhone
        })
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to update patient: ${errorText}`);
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
        guardianInfo: {
          name: patient.guardianName || 'Not provided',
          nic: patient.guardianNic || 'Not provided',
          phone: patient.guardianPhone || 'Not provided'
        },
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
        timestamp: patient.timestamp,
        reportedBy: patient.reportedBy
      };
      
      const qrCodeDataUrl = await QRCode.toDataURL(JSON.stringify(qrData, null, 2));
      setQrCodeUrl(qrCodeDataUrl);
      setSelectedPatient(patient);
      setShowQRModal(true);
    } catch (err) {
      setError(err.message);
    }
  };

  // Delete patient
  const handleDeletePatient = (patient) => {
    setSelectedPatient(patient);
    setShowDeleteModal(true);
  };

  const confirmDeletePatient = async () => {
    try {
      if (!selectedPatient) return;
      
      setLoading(true);
      setError('');
      
      console.log('Deleting patient with ID:', selectedPatient.patientId);
      
      const response = await fetch(`${API_BASE_URL}/api/patients/${selectedPatient.patientId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        }
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Delete response error:', errorText);
        throw new Error(`Failed to delete patient: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      
      if (data.success) {
        setSuccess('Patient deleted successfully');
        setShowDeleteModal(false);
        setSelectedPatient(null);
        fetchPatients(); // Refresh the list
      } else {
        throw new Error(data.error || 'Failed to delete patient');
      }
    } catch (err) {
      console.error('Delete patient error:', err);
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

  // Sorting function
  const requestSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const getSortedPatients = (patientsToSort) => {
    if (!sortConfig.key) return patientsToSort;

    return [...patientsToSort].sort((a, b) => {
      let aValue = a[sortConfig.key];
      let bValue = b[sortConfig.key];

      if (sortConfig.key === 'timestamp') {
        aValue = new Date(aValue).getTime();
        bValue = new Date(bValue).getTime();
      }

      if (sortConfig.key === 'age' || sortConfig.key === 'heartRate' || 
          sortConfig.key === 'bpSystolic' || sortConfig.key === 'spo2' || 
          sortConfig.key === 'temperature') {
        aValue = Number(aValue);
        bValue = Number(bValue);
      }

      if (aValue < bValue) {
        return sortConfig.direction === 'asc' ? -1 : 1;
      }
      if (aValue > bValue) {
        return sortConfig.direction === 'asc' ? 1 : -1;
      }
      return 0;
    });
  };

  // Filter patients based on search
  const filteredPatients = patients.filter(patient => {
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return (
        patient.patientId?.toLowerCase().includes(term) ||
        patient.wardNumber?.toLowerCase().includes(term) ||
        patient.bedNumber?.toLowerCase().includes(term) ||
        patient.predictedDisease?.toLowerCase().includes(term) ||
        patient.reportedBy?.toLowerCase().includes(term) ||
        (patient.guardianName && patient.guardianName.toLowerCase().includes(term))
      );
    }
    return true;
  });

  const sortedPatients = getSortedPatients(filteredPatients);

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

  // Get assignment badge info
  const getAssignmentInfo = (patient) => {
    const assigned = isPatientAssigned(patient);
    
    if (assigned) {
      return {
        color: '#10b981',
        bgColor: '#10b98120',
        icon: 'fa-check-circle',
        text: 'Assigned'
      };
    } else {
      return {
        color: '#f59e0b',
        bgColor: '#f59e0b20',
        icon: 'fa-clock',
        text: 'Unassigned'
      };
    }
  };

  // Format date for table
  const formatDateShort = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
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

      {/* Dashboard Stats Cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon total">
            <i className="fas fa-users"></i>
          </div>
          <div className="stat-info">
            <h3>Total Patients</h3>
            <p className="stat-value">{stats.totalPatients}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon assigned">
            <i className="fas fa-check-circle"></i>
          </div>
          <div className="stat-info">
            <h3>Assigned</h3>
            <p className="stat-value">{stats.assignedPatients}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon unassigned">
            <i className="fas fa-clock"></i>
          </div>
          <div className="stat-info">
            <h3>Unassigned</h3>
            <p className="stat-value">{stats.unassignedPatients}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon severe">
            <i className="fas fa-exclamation-triangle"></i>
          </div>
          <div className="stat-info">
            <h3>Severe Cases</h3>
            <p className="stat-value">{stats.severeCases}</p>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="filters-section">
        <div className="search-box">
          <i className="fas fa-search"></i>
          <input
            type="text"
            placeholder="Search by Patient ID, Ward, Bed, Disease, Guardian, or Reporter..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Patients Table */}
      <div className="table-container">
        {loading ? (
          <div className="loading-spinner">
            <i className="fas fa-spinner fa-spin"></i>
            Loading patients...
          </div>
        ) : sortedPatients.length === 0 ? (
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
          <table className="patients-table">
            <thead>
              <tr>
                <th onClick={() => requestSort('patientId')}>
                  Patient ID
                  {sortConfig.key === 'patientId' && (
                    <i className={`fas fa-sort-${sortConfig.direction === 'asc' ? 'up' : 'down'}`}></i>
                  )}
                </th>
                <th onClick={() => requestSort('wardNumber')}>
                  Ward/Bed
                  {sortConfig.key === 'wardNumber' && (
                    <i className={`fas fa-sort-${sortConfig.direction === 'asc' ? 'up' : 'down'}`}></i>
                  )}
                </th>
                <th>Guardian Info</th>
                <th>Vitals</th>
                <th onClick={() => requestSort('predictedDisease')}>
                  Disease
                  {sortConfig.key === 'predictedDisease' && (
                    <i className={`fas fa-sort-${sortConfig.direction === 'asc' ? 'up' : 'down'}`}></i>
                  )}
                </th>
                <th onClick={() => requestSort('severity')}>
                  Severity
                  {sortConfig.key === 'severity' && (
                    <i className={`fas fa-sort-${sortConfig.direction === 'asc' ? 'up' : 'down'}`}></i>
                  )}
                </th>
                <th>Clinical Observations & Treatment</th>
                <th>Assignment</th>
                <th onClick={() => requestSort('timestamp')}>
                  Reported
                  {sortConfig.key === 'timestamp' && (
                    <i className={`fas fa-sort-${sortConfig.direction === 'asc' ? 'up' : 'down'}`}></i>
                  )}
                </th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sortedPatients.map((patient) => {
                const assignmentInfo = getAssignmentInfo(patient);
                const assigned = isPatientAssigned(patient);
                
                return (
                  <tr key={patient._id || patient.patientId}>
                    <td>
                      <strong>{patient.patientId}</strong>
                      <div className="reporter-info">
                        <small>by: {patient.reportedBy}</small>
                      </div>
                    </td>
                    <td>
                      {assigned ? (
                        <>
                          <div>Ward: {patient.wardNumber}</div>
                          <div>Bed: {patient.bedNumber}</div>
                        </>
                      ) : (
                        <span className="pending-text">Not assigned</span>
                      )}
                    </td>
                    <td>
                      {patient.guardianName ? (
                        <>
                          <div><strong>{patient.guardianName}</strong></div>
                          <div><small>NIC: {patient.guardianNic || 'N/A'}</small></div>
                          <div><small>Phone: {patient.guardianPhone || 'N/A'}</small></div>
                        </>
                      ) : (
                        <span className="text-muted">No guardian info</span>
                      )}
                    </td>
                    <td>
                      <div className="vitals-cell">
                        <span className="vital-badge" title="Age">
                          <i className="fas fa-birthday-cake"></i> {patient.age}
                        </span>
                        <span className="vital-badge" title="Heart Rate">
                          <i className="fas fa-heartbeat"></i> {patient.heartRate}
                        </span>
                        <span className="vital-badge" title="Blood Pressure">
                          <i className="fas fa-heart"></i> {patient.bpSystolic}/{patient.bpDiastolic}
                        </span>
                        <span className="vital-badge" title="SpO2">
                          <i className="fas fa-lungs"></i> {patient.spo2}%
                        </span>
                        <span className="vital-badge" title="Temperature">
                          <i className="fas fa-thermometer-half"></i> {patient.temperature}°C
                        </span>
                        {patient.respiratoryRate && (
                          <span className="vital-badge" title="Respiratory Rate">
                            <i className="fas fa-wind"></i> {patient.respiratoryRate}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>{patient.predictedDisease}</td>
                    <td>
                      <span 
                        className="severity-badge"
                        style={{
                          backgroundColor: getSeverityColor(patient.severity),
                          color: 'white',
                          padding: '4px 8px',
                          borderRadius: '4px',
                          fontSize: '12px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}
                      >
                        <i className={`fas fa-${
                          patient.severity?.toLowerCase() === 'mild' ? 'smile' : 
                          patient.severity?.toLowerCase() === 'moderate' ? 'meh' : 
                          patient.severity?.toLowerCase() === 'severe' ? 'frown' : 'circle'
                        }`}></i>
                        {patient.severity}
                      </span>
                    </td>
                    <td>
                      <div className="observations-cell">
                        {patient.clinicalObservations ? (
                          <span className="observation-text" title={patient.clinicalObservations}>
                            {patient.clinicalObservations.length > 40 
                              ? patient.clinicalObservations.substring(0, 40) + '...' 
                              : patient.clinicalObservations}
                          </span>
                        ) : (
                          <span className="text-muted">None</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span 
                        className="status-badge"
                        style={{
                          backgroundColor: assignmentInfo.bgColor,
                          color: assignmentInfo.color,
                          padding: '4px 8px',
                          borderRadius: '4px',
                          fontSize: '12px',
                          fontWeight: '600',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}
                      >
                        <i className={`fas ${assignmentInfo.icon}`}></i>
                        {assignmentInfo.text}
                      </span>
                    </td>
                    <td>
                      <div className="date-cell">
                        {formatDateShort(patient.timestamp)}
                      </div>
                    </td>
                    <td>
                      <div className="action-buttons">
                        <button
                          className="action-icon assign"
                          onClick={() => handleAssignPatient(patient)}
                          title="Edit Assignment & Guardian Info"
                        >
                          <i className="fas fa-edit"></i>
                        </button>
                        
                        <button
                          className="action-icon qr"
                          onClick={() => generatePatientQR(patient)}
                          title="Generate QR Code"
                        >
                          <i className="fas fa-qrcode"></i>
                        </button>
                        
                        <button
                          className="action-icon delete"
                          onClick={() => handleDeletePatient(patient)}
                          title="Delete Patient"
                        >
                          <i className="fas fa-trash"></i>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Assignment Modal */}
      {showAssignmentModal && selectedPatient && (
        <div className="modal-overlay" onClick={() => setShowAssignmentModal(false)}>
          <div className="modal-content assignment-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>
                <i className="fas fa-edit"></i>
                Patient Assignment & Guardian Info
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
                <p><strong>Current Assignment:</strong> {isPatientAssigned(selectedPatient) ? 
                  `Ward ${selectedPatient.wardNumber}, Bed ${selectedPatient.bedNumber}` : 
                  'Not assigned'}
                </p>
              </div>
              
              <div className="assignment-form">
                <h4>Ward Assignment</h4>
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

                <h4 style={{ marginTop: '20px' }}>Guardian Information</h4>
                <div className="form-group">
                  <label>Guardian Name</label>
                  <input
                    type="text"
                    className="form-input"
                    value={assignmentForm.guardianName}
                    onChange={(e) => setAssignmentForm(prev => ({ ...prev, guardianName: e.target.value }))}
                    placeholder="Full name of guardian"
                  />
                </div>
                
                <div className="form-group">
                  <label>Guardian NIC</label>
                  <input
                    type="text"
                    className="form-input"
                    value={assignmentForm.guardianNic}
                    onChange={(e) => setAssignmentForm(prev => ({ ...prev, guardianNic: e.target.value }))}
                    placeholder="NIC number"
                  />
                </div>
                
                <div className="form-group">
                  <label>Guardian Phone</label>
                  <input
                    type="tel"
                    className="form-input"
                    value={assignmentForm.guardianPhone}
                    onChange={(e) => setAssignmentForm(prev => ({ ...prev, guardianPhone: e.target.value }))}
                    placeholder="Contact number"
                  />
                </div>
              </div>

              {/* Clinical Observations Display */}
              <div className="clinical-observations-display" style={{
                marginTop: '20px',
                padding: '15px',
                background: '#f8f9fa',
                borderRadius: '8px',
                border: '1px solid #e0e0e0'
              }}>
                <h4 style={{ margin: '0 0 10px 0', color: '#333' }}>
                  <i className="fas fa-notes-medical" style={{ marginRight: '8px', color: '#667eea' }}></i>
                  Clinical Observations & Treatment Recommendations
                </h4>
                <p style={{ margin: 0, color: '#6c757d', lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>
                  {selectedPatient.clinicalObservations || 'No observations recorded'}
                </p>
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
                  
                  <p><strong>Guardian Name:</strong> {selectedPatient.guardianName || 'Not provided'}</p>
                  <p><strong>Guardian NIC:</strong> {selectedPatient.guardianNic || 'Not provided'}</p>
                  <p><strong>Guardian Phone:</strong> {selectedPatient.guardianPhone || 'Not provided'}</p>
                  
                  <p><strong>Age:</strong> {selectedPatient.age} years</p>
                  <p><strong>Heart Rate:</strong> {selectedPatient.heartRate} bpm</p>
                  <p><strong>BP:</strong> {selectedPatient.bpSystolic}/{selectedPatient.bpDiastolic} mmHg</p>
                  <p><strong>SpO2:</strong> {selectedPatient.spo2}%</p>
                  <p><strong>Temperature:</strong> {selectedPatient.temperature}°C</p>
                  <p><strong>Respiratory Rate:</strong> {selectedPatient.respiratoryRate || 'N/A'}/min</p>
                  <p><strong>Observations:</strong> {selectedPatient.clinicalObservations || 'None'}</p>
                  <p><strong>Predicted Disease:</strong> {selectedPatient.predictedDisease}</p>
                  <p><strong>Severity:</strong> {selectedPatient.severity}</p>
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

      {/* Delete Confirmation Modal */}
      {showDeleteModal && selectedPatient && (
        <div className="modal-overlay" onClick={() => setShowDeleteModal(false)}>
          <div className="modal-content delete-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>
                <i className="fas fa-trash"></i>
                Confirm Delete
              </h3>
              <button className="modal-close" onClick={() => setShowDeleteModal(false)}>
                <i className="fas fa-times"></i>
              </button>
            </div>
            
            <div className="modal-body">
              <div className="delete-warning">
                <i className="fas fa-exclamation-triangle"></i>
                <p>Are you sure you want to delete this patient record?</p>
              </div>
              
              <div className="patient-summary">
                <p><strong>Patient ID:</strong> {selectedPatient.patientId}</p>
                <p><strong>Disease:</strong> {selectedPatient.predictedDisease}</p>
                <p><strong>Severity:</strong> {selectedPatient.severity}</p>
                <p><strong>Assignment:</strong> {isPatientAssigned(selectedPatient) ? 'Assigned' : 'Unassigned'}</p>
              </div>
              
              <p className="delete-note">This action cannot be undone.</p>
            </div>
            
            <div className="modal-footer">
              <button 
                className="modal-btn secondary" 
                onClick={() => setShowDeleteModal(false)}
              >
                Cancel
              </button>
              <button 
                className="modal-btn danger" 
                onClick={confirmDeletePatient}
                disabled={loading}
              >
                {loading ? (
                  <>
                    <i className="fas fa-spinner fa-spin"></i>
                    Deleting...
                  </>
                ) : (
                  'Delete Patient'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .hospital-container {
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

        .error-message, .success-message {
          padding: 15px 20px;
          border-radius: 8px;
          margin-bottom: 20px;
          display: flex;
          align-items: center;
          gap: 10px;
          position: relative;
        }

        .error-message {
          background: #fee;
          color: #c33;
          border: 1px solid #fcc;
        }

        .success-message {
          background: #e8f5e9;
          color: #2e7d32;
          border: 1px solid #a5d6a7;
        }

        .dismiss-error, .dismiss-success {
          position: absolute;
          right: 10px;
          top: 50%;
          transform: translateY(-50%);
          background: none;
          border: none;
          font-size: 20px;
          cursor: pointer;
          color: inherit;
          opacity: 0.7;
        }

        .dismiss-error:hover, .dismiss-success:hover {
          opacity: 1;
        }

        /* Stats Grid */
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 20px;
          margin-bottom: 30px;
        }

        .stat-card {
          background: white;
          border-radius: 12px;
          padding: 20px;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
          display: flex;
          align-items: center;
          gap: 15px;
          transition: transform 0.3s ease;
        }

        .stat-card:hover {
          transform: translateY(-5px);
          box-shadow: 0 5px 20px rgba(0, 0, 0, 0.15);
        }

        .stat-icon {
          width: 60px;
          height: 60px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 24px;
        }

        .stat-icon.total {
          background: #667eea20;
          color: #667eea;
        }

        .stat-icon.assigned {
          background: #10b98120;
          color: #10b981;
        }

        .stat-icon.unassigned {
          background: #f59e0b20;
          color: #f59e0b;
        }

        .stat-icon.severe {
          background: #ef444420;
          color: #ef4444;
        }

        .stat-info h3 {
          margin: 0 0 5px 0;
          font-size: 14px;
          color: #6c757d;
        }

        .stat-value {
          margin: 0;
          font-size: 28px;
          font-weight: 700;
          color: #333;
        }

        /* Filters Section */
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

        /* Table Styles */
        .table-container {
          background: white;
          border-radius: 15px;
          box-shadow: 0 5px 15px rgba(0, 0, 0, 0.1);
          overflow-x: auto;
        }

        .patients-table {
          width: 100%;
          border-collapse: collapse;
          min-width: 1600px;
        }

        .patients-table th {
          background: #f8f9fa;
          padding: 15px;
          text-align: left;
          font-weight: 600;
          color: #333;
          border-bottom: 2px solid #e0e0e0;
          cursor: pointer;
          user-select: none;
          white-space: nowrap;
        }

        .patients-table th:hover {
          background: #e9ecef;
        }

        .patients-table th i {
          margin-left: 5px;
          font-size: 20px;
        }

        .patients-table td {
          padding: 15px;
          border-bottom: 1px solid #e0e0e0;
          vertical-align: middle;
        }

        .patients-table tr:hover {
          background: #f8f9fa;
        }

        .reporter-info {
          margin-top: 4px;
        }

        .reporter-info small {
          color: #6c757d;
          font-size: 12px;
        }

        .pending-text {
          color: #f59e0b;
          font-size: 14px;
          font-weight: 600;
        }

        .vitals-cell {
          display: flex;
          flex-wrap: wrap;
          gap: 5px;
          max-width: 300px;
        }

        .vital-badge {
          background: #f8f9fa;
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 12px;
          color: #333;
          display: inline-flex;
          align-items: center;
          gap: 3px;
          white-space: nowrap;
        }

        .vital-badge i {
          color: #667eea;
          font-size: 10px;
        }

        .observations-cell {
          max-width: 250px;
        }

        .observation-text {
          font-size: 12px;
          color: #6c757d;
        }

        .text-muted {
          color: #6c757d;
          font-size: 12px;
        }

        .date-cell {
          font-size: 12px;
          color: #6c757d;
          white-space: nowrap;
        }

        .action-buttons {
          display: flex;
          gap: 5px;
          flex-wrap: wrap;
        }

        .action-icon {
          width: 32px;
          height: 32px;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.3s ease;
        }

        .action-icon.assign {
          background: #667eea20;
          color: #667eea;
        }

        .action-icon.assign:hover {
          background: #667eea;
          color: white;
        }

        .action-icon.qr {
          background: #10b98120;
          color: #10b981;
        }

        .action-icon.qr:hover {
          background: #10b981;
          color: white;
        }

        .action-icon.delete {
          background: #ef444420;
          color: #ef4444;
        }

        .action-icon.delete:hover {
          background: #ef4444;
          color: white;
        }

        /* Modal Styles */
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

        .delete-modal {
          max-width: 450px;
        }

        .modal-header {
          padding: 20px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .delete-modal .modal-header {
          background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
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

        .modal-btn.danger {
          background: #ef4444;
          color: white;
        }

        .modal-btn.danger:hover {
          background: #dc2626;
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

        .delete-warning {
          text-align: center;
          margin-bottom: 20px;
        }

        .delete-warning i {
          font-size: 48px;
          color: #ef4444;
          margin-bottom: 10px;
        }

        .delete-warning p {
          margin: 0;
          color: #333;
          font-size: 16px;
          font-weight: 600;
        }

        .delete-note {
          text-align: center;
          color: #ef4444;
          font-size: 14px;
          margin-top: 15px;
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

        .form-input, .form-textarea, .form-select {
          padding: 10px;
          border: 2px solid #e0e0e0;
          border-radius: 6px;
          font-size: 14px;
          transition: border-color 0.3s ease;
        }

        .form-input:focus, .form-textarea:focus, .form-select:focus {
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

          .stats-grid {
            grid-template-columns: 1fr;
          }

          .info-grid {
            grid-template-columns: 1fr;
          }

          .action-buttons {
            flex-wrap: wrap;
          }
        }
      `}</style>
    </div>
  );
};

export default HospitalPage;
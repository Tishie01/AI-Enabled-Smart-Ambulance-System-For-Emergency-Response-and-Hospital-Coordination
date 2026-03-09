const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const cors = require('cors');
const bcrypt = require('bcrypt');
const winston = require('winston');
const jwt = require('jsonwebtoken');

// --------------------
// Express App Setup
// --------------------
const app = express();
app.use(bodyParser.json());
app.use(cors());

// Add debug middleware to log all requests
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  if (req.method === 'POST' || req.method === 'PUT') {
    console.log('Request body:', JSON.stringify(req.body, null, 2));
  }
  next();
});

// --------------------
// Winston Logger
// --------------------
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [new winston.transports.Console()]
});

// --------------------
// MongoDB Connection
// --------------------
mongoose.connect('mongodb://127.0.0.1:27017/userdb', {
  useNewUrlParser: true,
  useUnifiedTopology: true
})
.then(() => logger.info('MongoDB connected'))
.catch(err => logger.error('MongoDB connection error:', err));

// --------------------
// User Schema & Model
// --------------------
const userSchema = new mongoose.Schema({
  fullName: String,
  contact: String,
  email: { type: String, unique: true },
  playerType: String,
  password: String
});

const User = mongoose.model('User', userSchema);

// --------------------
// Patient Schema & Model - UPDATED with guardian fields
// --------------------
const patientSchema = new mongoose.Schema({
  patientId: { type: String, required: true, unique: true },
  wardNumber: { type: String, default: '-' },
  bedNumber: { type: String, default: '-' },
  guardianName: { type: String, default: '' },
  guardianNic: { type: String, default: '' },
  guardianPhone: { type: String, default: '' },
  age: { type: Number, required: true },
  heartRate: { type: Number, required: true },
  bpSystolic: { type: Number, required: true },
  bpDiastolic: { type: Number, required: true },
  spo2: { type: Number, required: true },
  temperature: { type: Number, required: true },
  respiratoryRate: Number,
  clinicalObservations: String,
  predictedDisease: { type: String, required: true },
  severity: { type: String, required: true, enum: ['Mild', 'Moderate', 'Severe'] },
  treatments: { type: String, default: '-' },
  reportedBy: { type: String, required: true },
  timestamp: { type: Date, default: Date.now }
}, {
  collection: 'patients'
});

const Patient = mongoose.model('Patient', patientSchema);

// --------------------
// JWT Middleware
// --------------------
const JWT_SECRET = 'your_jwt_secret65ase';
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) return res.status(401).send('Unauthorized');

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).send('Forbidden');
    req.user = user;
    next();
  });
};

// --------------------
// TEST ENDPOINT
// --------------------
app.get('/api/test', (req, res) => {
  res.json({ 
    success: true, 
    message: 'Server is working!',
    timestamp: new Date().toISOString()
  });
});

// --------------------
// HEALTH CHECK ENDPOINT
// --------------------
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date(),
    services: {
      database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
    }
  });
});

// --------------------
// PREDICTION ENDPOINT
// --------------------
app.post('/api/predict', async (req, res) => {
  try {
    const { Age, Heart_Rate, BP_Systolic, BP_Diastolic, SpO2, Temperature } = req.body;
    
    logger.info('Received prediction request', { Age, Heart_Rate, BP_Systolic, BP_Diastolic, SpO2, Temperature });

    // Validate input
    if (!Age || !Heart_Rate || !BP_Systolic || !BP_Diastolic || !SpO2 || !Temperature) {
      return res.status(400).json({
        success: false,
        error: 'Missing required vital signs'
      });
    }

    // Simple rule-based prediction for testing
    let disease = "Normal";
    let severity = "Mild";
    
    // Check for severe conditions
    if (SpO2 < 90 || Heart_Rate > 120 || Temperature > 39 || BP_Systolic > 180) {
      disease = "Critical Respiratory Condition";
      severity = "Severe";
    }
    // Check for moderate conditions
    else if (Heart_Rate > 100 || BP_Systolic > 140 || SpO2 < 95 || Temperature > 38 || BP_Diastolic > 90) {
      disease = "Hypertension with Tachycardia";
      severity = "Moderate";
    }
    // Check for mild conditions
    else if (Heart_Rate > 80 || BP_Systolic > 120 || Temperature > 37.5) {
      disease = "Mild Hypertension";
      severity = "Mild";
    }
    
    // Add some variety based on age
    if (Age > 60 && severity === "Mild") {
      disease = "Age-Related Hypertension";
      severity = "Moderate";
    }
    
    const prediction = {
      disease: disease,
      severity: severity,
      probabilities: {
        disease: {
          "Normal": 0.1,
          "Mild Hypertension": 0.3,
          "Hypertension with Tachycardia": 0.3,
          "Age-Related Hypertension": 0.2,
          "Critical Respiratory Condition": 0.1
        }
      }
    };
    
    res.json({
      success: true,
      prediction: prediction
    });
    
  } catch (error) {
    logger.error('Prediction error:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// --------------------
// Register Route
// --------------------
app.post('/api/register', async (req, res) => {
  try {
    const { fullName, contact, email, playerType, password } = req.body;

    logger.info('Received data for registration', { fullName, contact, email, playerType });

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'Email is already registered' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = new User({
      fullName,
      contact,
      email,
      playerType,
      password: hashedPassword
    });

    await newUser.save();
    logger.info('User registered successfully', { fullName, email });
    res.status(201).json({ message: 'User registered successfully' });

  } catch (error) {
    logger.error('Error saving user', { message: error.message });
    res.status(500).json({ message: 'An error occurred', error: error.message });
  }
});

// --------------------
// Login Route
// --------------------
app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: 'Invalid email or password' });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(400).json({ message: 'Invalid email or password' });

    const token = jwt.sign({ _id: user._id }, JWT_SECRET, { expiresIn: '1h' });

    res.json({
      token,
      user: {
        _id: user._id,
        email: user.email,
      }
    });

  } catch (error) {
    logger.error('Login error:', { message: error.message });
    res.status(500).json({ message: 'Login failed' });
  }
});

// --------------------
// Example Protected Route
// --------------------
app.get('/api/profile', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching profile', error: error.message });
  }
});

// --------------------
// PATIENT ROUTES
// --------------------

// Save patient data - UPDATED with guardian fields
app.post('/api/patients', async (req, res) => {
  try {
    const patientData = req.body;
    
    logger.info('Saving patient data', { patientId: patientData.patientId });

    // Check if patient with same ID already exists
    const existingPatient = await Patient.findOne({ patientId: patientData.patientId });
    if (existingPatient) {
      return res.status(400).json({ 
        success: false, 
        error: 'Patient with this ID already exists' 
      });
    }

    // Create new patient record with guardian fields
    const patient = new Patient({
      patientId: patientData.patientId,
      wardNumber: patientData.wardNumber || '-',
      bedNumber: patientData.bedNumber || '-',
      guardianName: patientData.guardianName || '',
      guardianNic: patientData.guardianNic || '',
      guardianPhone: patientData.guardianPhone || '',
      age: patientData.age,
      heartRate: patientData.heartRate,
      bpSystolic: patientData.bpSystolic,
      bpDiastolic: patientData.bpDiastolic,
      spo2: patientData.spo2,
      temperature: patientData.temperature,
      respiratoryRate: patientData.respiratoryRate,
      clinicalObservations: patientData.clinicalObservations,
      predictedDisease: patientData.predictedDisease,
      severity: patientData.severity,
      treatments: patientData.treatments || '-',
      reportedBy: patientData.reportedBy,
      timestamp: patientData.timestamp || new Date()
    });

    await patient.save();
    
    logger.info('Patient data saved successfully', { patientId: patientData.patientId });
    
    res.json({
      success: true,
      message: 'Patient data saved successfully',
      patient: patient
    });

  } catch (error) {
    logger.error('Error saving patient data', { message: error.message });
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Get all patients
app.get('/api/patients', async (req, res) => {
  try {
    logger.info('Fetching all patients');
    
    const patients = await Patient.find({})
      .sort({ timestamp: -1 })
      .lean();
    
    logger.info(`Found ${patients.length} patients`);
    
    res.json({
      success: true,
      patients: patients
    });

  } catch (error) {
    logger.error('Error fetching patients', { message: error.message });
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Get patient by ID
app.get('/api/patients/:patientId', async (req, res) => {
  try {
    const { patientId } = req.params;
    
    logger.info('Fetching patient by ID', { patientId });
    
    const patient = await Patient.findOne({ patientId }).lean();
    
    if (!patient) {
      return res.status(404).json({ 
        success: false, 
        error: 'Patient not found' 
      });
    }
    
    res.json({
      success: true,
      patient: patient
    });

  } catch (error) {
    logger.error('Error fetching patient', { message: error.message });
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Update patient data - UPDATED with guardian fields
app.put('/api/patients/:patientId', async (req, res) => {
  try {
    const { patientId } = req.params;
    const updateData = req.body;
    
    logger.info('Updating patient', { patientId });
    
    delete updateData._id;
    delete updateData.__v;
    
    // Only update allowed fields
    const allowedUpdates = {
      wardNumber: updateData.wardNumber,
      bedNumber: updateData.bedNumber,
      guardianName: updateData.guardianName,
      guardianNic: updateData.guardianNic,
      guardianPhone: updateData.guardianPhone,
      treatments: updateData.treatments
    };
    
    // Remove undefined fields
    Object.keys(allowedUpdates).forEach(key => 
      allowedUpdates[key] === undefined && delete allowedUpdates[key]
    );
    
    const patient = await Patient.findOneAndUpdate(
      { patientId: patientId },
      { $set: allowedUpdates },
      { new: true, runValidators: true }
    );
    
    if (!patient) {
      return res.status(404).json({ 
        success: false, 
        error: 'Patient not found' 
      });
    }
    
    logger.info('Patient updated successfully', { patientId });
    
    res.json({
      success: true,
      message: 'Patient updated successfully',
      patient: patient
    });

  } catch (error) {
    logger.error('Error updating patient', { message: error.message });
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Delete patient - CORRECT VERSION (only one delete endpoint)
app.delete('/api/patients/:patientId', async (req, res) => {
  try {
    const { patientId } = req.params;
    
    logger.info('Deleting patient', { patientId });
    
    const patient = await Patient.findOneAndDelete({ patientId });
    
    if (!patient) {
      return res.status(404).json({ 
        success: false, 
        error: 'Patient not found' 
      });
    }
    
    logger.info('Patient deleted successfully', { patientId });
    
    res.json({
      success: true,
      message: 'Patient deleted successfully'
    });

  } catch (error) {
    logger.error('Error deleting patient', { message: error.message });
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Get patients by severity
app.get('/api/patients/severity/:level', async (req, res) => {
  try {
    const { level } = req.params;
    
    const validLevels = ['Mild', 'Moderate', 'Severe'];
    if (!validLevels.includes(level)) {
      return res.status(400).json({ 
        success: false, 
        error: 'Invalid severity level. Must be Mild, Moderate, or Severe' 
      });
    }
    
    logger.info('Fetching patients by severity', { level });
    
    const patients = await Patient.find({ severity: level })
      .sort({ timestamp: -1 })
      .lean();
    
    res.json({
      success: true,
      patients: patients
    });

  } catch (error) {
    logger.error('Error fetching patients by severity', { message: error.message });
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Get patients by ward
app.get('/api/patients/ward/:wardNumber', async (req, res) => {
  try {
    const { wardNumber } = req.params;
    
    logger.info('Fetching patients by ward', { wardNumber });
    
    const patients = await Patient.find({ wardNumber })
      .sort({ bedNumber: 1 })
      .lean();
    
    res.json({
      success: true,
      patients: patients
    });

  } catch (error) {
    logger.error('Error fetching patients by ward', { message: error.message });
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Get patient statistics
app.get('/api/patients/stats/summary', async (req, res) => {
  try {
    logger.info('Fetching patient statistics');
    
    const totalPatients = await Patient.countDocuments();
    
    const severityCounts = await Patient.aggregate([
      {
        $group: {
          _id: '$severity',
          count: { $sum: 1 }
        }
      }
    ]);
    
    const wardDistribution = await Patient.aggregate([
      {
        $group: {
          _id: '$wardNumber',
          count: { $sum: 1 },
          patients: { $push: '$patientId' }
        }
      }
    ]);
    
    const stats = {
      total: totalPatients,
      severity: {
        Mild: 0,
        Moderate: 0,
        Severe: 0
      },
      wardDistribution: wardDistribution
    };
    
    severityCounts.forEach(item => {
      if (item._id in stats.severity) {
        stats.severity[item._id] = item.count;
      }
    });
    
    res.json({
      success: true,
      stats: stats
    });

  } catch (error) {
    logger.error('Error fetching patient statistics', { message: error.message });
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// --------------------
// Error Handling Middleware
// --------------------
app.use((err, req, res, next) => {
  logger.error('Unhandled error', { error: err.message, stack: err.stack });
  res.status(500).json({ 
    success: false, 
    error: 'Internal server error' 
  });
});

// --------------------
// Start Server
// --------------------
const PORT = process.env.PORT || 5002;
app.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
});
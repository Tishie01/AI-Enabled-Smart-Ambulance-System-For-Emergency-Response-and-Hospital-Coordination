import React from 'react';
import { Link } from 'react-router-dom';
 
const HomePage = () => {
  return (
    <div className="homepage-container">
      {/* Hero Section */}
 <div class="voice-hero">
        <div className="hero-content">
          <div className="hero-icon">
            <i className="fas fa-brain"></i>
          </div>
          <div className="hero-text">
            <h1>AI-Powered <span className="gradient-text">Healthcare</span> Prediction System</h1>
            <p>
              Leverage cutting-edge machine learning algorithms to predict diseases, 
              analyze patient vitals, and make data-driven healthcare decisions instantly.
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
            <i className="fas fa-shield-alt"></i>
            <span>HIPAA Compliant</span>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="features-section">
        <div className="section-header">
          <h2>Our AI-Powered Features</h2>
          <p>Advanced machine learning tools for modern healthcare</p>
        </div>

        <div className="features-grid">
          <div className="feature-card">
            <div className="feature-icon" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
              <i className="fas fa-heartbeat"></i>
            </div>
            <h3>Disease Predictor</h3>
            <p>Predict potential diseases based on patient vitals with high accuracy using advanced ML models.</p>
            
          </div>

          <div className="feature-card">
            <div className="feature-icon" style={{ background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)' }}>
              <i className="fas fa-tachometer-alt"></i>
            </div>
            <h3>Productivity Predictor</h3>
            <p>Forecast employee productivity levels and identify performance patterns in healthcare settings.</p>
            
          </div>

          <div className="feature-card">
            <div className="feature-icon" style={{ background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)' }}>
              <i className="fas fa-chart-pie"></i>
            </div>
            <h3>Batch Processing</h3>
            <p>Upload CSV files with multiple patient records for bulk predictions and analysis.</p>
            
          </div>

          <div className="feature-card">
            <div className="feature-icon" style={{ background: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)' }}>
              <i className="fas fa-file-medical-alt"></i>
            </div>
            <h3>Health Analytics</h3>
            <p>Comprehensive health analytics and visualization of patient data trends.</p>
             
          </div>
        </div>
      </div>

      {/* How It Works Section */}
      <div className="how-it-works">
        <div className="section-header">
          <h2>How It Works</h2>
          <p>Simple steps to get accurate health predictions</p>
        </div>

        <div className="steps-grid">
          <div className="step-card">
            <div className="step-number">1</div>
            <div className="step-content">
              <h3>Enter Patient Data</h3>
              <p>Input patient vitals including age, heart rate, blood pressure, SpO2, and temperature</p>
            </div>
          </div>

          <div className="step-card">
            <div className="step-number">2</div>
            <div className="step-content">
              <h3>AI Analysis</h3>
              <p>Our ML models analyze the data against thousands of trained cases</p>
            </div>
          </div>

          <div className="step-card">
            <div className="step-number">3</div>
            <div className="step-content">
              <h3>Get Predictions</h3>
              <p>Receive instant disease predictions with confidence scores</p>
            </div>
          </div>

          <div className="step-card">
            <div className="step-number">4</div>
            <div className="step-content">
              <h3>Take Action</h3>
              <p>Use insights for better healthcare decisions and patient care</p>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Section */}
       

      

      {/* CTA Section */}
       
    </div>
  );
};

export default HomePage;
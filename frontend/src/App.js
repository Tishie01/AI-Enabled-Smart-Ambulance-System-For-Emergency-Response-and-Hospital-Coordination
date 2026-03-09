import React from 'react';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './components/AuthContext';
import MainLayout from './components/MainLayout';
import Register from './components/Register';
import Login from './components/Login';
import HomePage from './components/HomePage';
import DiseasePredictor from './components/DiseasePredictor';
 import VoiceReporting from './components/VoiceReporting';

import Hospital from './components/Hospital';




const App = () => {
 
  return (
    <AuthProvider>
      <Router>
        <MainLayout>
          <Routes>
		   <Route path="/" element={<HomePage />} />
            <Route path="/Register" element={<Register />} />
            <Route path="/Login" element={<Login />} />
						
			            <Route path="/DiseasePredictor" element={<DiseasePredictor />} />
			
<Route path="/voice-reporting" element={<VoiceReporting />} />
<Route path="/Hospital" element={<Hospital />} />
			
          </Routes>
        </MainLayout>
      </Router>
    </AuthProvider>
  );
};

export default App;

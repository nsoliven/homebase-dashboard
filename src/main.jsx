import React from 'react';
import { createRoot } from 'react-dom/client';
import './fonts.css';
import App from './App.jsx';
import './styles.css';
import './refinements.css';
import './showcase.css';
import './storage.css';

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);

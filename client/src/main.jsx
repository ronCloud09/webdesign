import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
// Shared styles load first (base tokens, app shell, shared components); each page then imports its own
// stylesheet from src/pages/, so page rules always come after the shared ones.
import './styles/base.css';
import './styles/shell.css';
import './styles/components.css';
import App from './App.jsx';
createRoot(document.getElementById('root')).render(<BrowserRouter><App /></BrowserRouter>);

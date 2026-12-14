import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { ToastProvider } from './ui';
import './styles.css';
import './overrides.css';
import './branding.css';
import './performance.css';
import './gaming-motion.css';

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><BrowserRouter><ToastProvider><App/></ToastProvider></BrowserRouter></React.StrictMode>);

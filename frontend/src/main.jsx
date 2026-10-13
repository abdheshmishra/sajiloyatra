import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';

// Styles, in order: design tokens + basics first, page styles after, print rules last.
import './styles/base.css';
import './styles/layout.css';
import './styles/home.css';
import './styles/search.css';
import './styles/booking.css';
import './styles/account.css';
import './styles/admin.css';
import './styles/print.css';

// The app starts here: React draws <App /> inside <div id="root"> in index.html.
// Providers wrap the app so every page can use routing, the logged-in user and toasts.
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </React.StrictMode>,
);

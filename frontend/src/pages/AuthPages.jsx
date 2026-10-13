import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { ErrorBox, Spinner } from '../components/Feedback';
import Icon from '../components/Icon';
import Logo from '../components/Logo';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatPhone, normalizeNepalPhone, PHONE_ERROR } from '../utils/phone';

// Customer login (mobile + OTP) and staff login (email + password) share one
// two-column layout: a brand panel on the left, the form on the right.
function AuthShell({ title, subtitle, children }) {
  return (
    <div className="auth-page">
      <div className="auth-panel">
        <Logo light />
        <h2>Travel Nepal the easy way.</h2>
        <ul>
          <li><Icon name="check-circle" /> Log in with just your mobile number</li>
          <li><Icon name="check-circle" /> Live seat maps for 100+ buses</li>
          <li><Icon name="check-circle" /> Instant e-tickets on your phone</li>
          <li><Icon name="check-circle" /> Manage and cancel bookings online</li>
        </ul>
        <p className="auth-np">सजिलो यात्रा</p>
      </div>
      <div className="auth-form-wrap">
        <div className="auth-card">
          <h1>{title}</h1>
          <p className="muted">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  );
}

function Field({ id, label, error, hint, ...props }) {
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <input id={id} {...props} aria-invalid={!!error} />
      {hint && !error && <span className="hint">{hint}</span>}
      {error && <span className="field-error">{error}</span>}
    </div>
  );
}

/**
 * /login: customer login in two steps.
 *   1. Mobile number → the API sends a 6-digit code by SMS.
 *   2. Code → logged in. A brand-new number creates the account automatically,
 *      and the user is then asked for their name (step 3, NameStep).
 */
export function LoginPage() {
  const { user, needsName, loginWithOtp } = useAuth();
  const location = useLocation();
  const toast = useToast();
  const goTo = location.state?.from ?? '/';

  const [step, setStep] = useState('phone'); // 'phone' | 'code'
  const [phoneInput, setPhoneInput] = useState('');
  const [phone, setPhone] = useState('');    // clean number the code was sent to
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState(null);
  const [resendIn, setResendIn] = useState(0);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  // "Resend code in 0:42" countdown.
  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  if (user && needsName) return <NameStep />;
  if (user) return <Navigate to={user.role === 'Admin' && goTo === '/' ? '/admin' : goTo} replace />;

  const requestCode = async (number) => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.sendOtp(number);
      setPhone(res.phone);
      setDevCode(res.devCode);
      setResendIn(res.resendInSeconds);
      setCode('');
      setStep('code');
    } catch (err) {
      setError(err);
      if (err.retryAfter && err.retryAfter < 120) setResendIn(err.retryAfter);
    } finally {
      setBusy(false);
    }
  };

  const submitPhone = (e) => {
    e.preventDefault();
    const clean = normalizeNepalPhone(phoneInput);
    if (!clean) {
      setError(new Error(PHONE_ERROR));
      return;
    }
    requestCode(clean);
  };

  const verify = async (value) => {
    if (!/^\d{6}$/.test(value)) {
      setError(new Error('Enter the 6-digit code.'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await loginWithOtp(phone, value);
      // On success this page re-renders: it shows NameStep (new user) or redirects.
      if (!res.isNewUser && res.user.fullName) toast.success(`Welcome back, ${res.user.fullName.split(' ')[0]}!`);
    } catch (err) {
      setError(err);
      setCode('');
      setBusy(false);
    }
  };

  const onCodeChange = (e) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 6);
    setCode(value);
    if (value.length === 6 && !busy) verify(value); // submit automatically on the 6th digit
  };

  if (step === 'code') {
    return (
      <AuthShell title="Enter the code" subtitle={<>We sent a 6-digit code by SMS to <strong>+977 {formatPhone(phone)}</strong>.</>}>
        <form onSubmit={(e) => { e.preventDefault(); verify(code); }} className="auth-form" noValidate>
          <div className="field">
            <label htmlFor="otp">Verification code</label>
            <input id="otp" className="otp-input" inputMode="numeric" autoComplete="one-time-code" autoFocus
              maxLength={6} placeholder="••••••" value={code} onChange={onCodeChange} disabled={busy} />
          </div>
          <ErrorBox error={error} />
          <button className="btn btn-primary btn-lg btn-block" disabled={busy || code.length !== 6}>
            {busy && <Spinner />} Verify and continue
          </button>
          <div className="otp-actions">
            <button type="button" className="link-btn" onClick={() => { setStep('phone'); setError(null); }}>
              <Icon name="edit" size={16} /> Change number
            </button>
            {resendIn > 0 ? (
              <span className="muted small">Resend code in 0:{String(resendIn).padStart(2, '0')}</span>
            ) : (
              <button type="button" className="link-btn" onClick={() => requestCode(phone)} disabled={busy}>
                <Icon name="refresh" size={16} /> Resend code
              </button>
            )}
          </div>
        </form>
        {devCode && (
          <div className="demo-box">
            {/* Only shown while developing or on the demo server (DemoMode): no real SMS yet. */}
            <strong>Demo mode: no real SMS is sent</strong>
            <span>Your code is <strong>{devCode}</strong></span>
            <button type="button" className="link-btn" onClick={() => { setCode(devCode); verify(devCode); }}>Use this code</button>
          </div>
        )}
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Log in or sign up" subtitle="Enter your mobile number. We’ll send you a one-time code. No password needed.">
      <form onSubmit={submitPhone} className="auth-form" noValidate>
        <div className={`field ${error ? 'has-error' : ''}`}>
          <label htmlFor="phone">Mobile number</label>
          <div className="phone-input">
            <span className="phone-prefix" aria-hidden="true">🇳🇵 +977</span>
            <input id="phone" type="tel" inputMode="numeric" autoComplete="tel-national" autoFocus maxLength={16}
              placeholder="98XXXXXXXX" value={phoneInput} onChange={(e) => setPhoneInput(e.target.value)} />
          </div>
          <span className="hint">Only Nepali mobile numbers (NTC, Ncell, Smart) can be used.</span>
        </div>
        <ErrorBox error={error} />
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy && <Spinner />} Send code</button>
        <p className="tiny muted center">By continuing you agree to our <Link to="/terms">terms</Link> and <Link to="/privacy">privacy policy</Link>.</p>
      </form>
      <p className="auth-switch">Staff member? <Link to="/staff-login" state={location.state}>Staff login</Link></p>
      {import.meta.env.DEV && (
        <div className="demo-box">
          <strong>Demo customer (development only)</strong>
          <button type="button" className="link-btn" onClick={() => setPhoneInput('9800000002')}>
            Mobile: 9800000002 (the code will be shown on the next screen)
          </button>
        </div>
      )}
    </AuthShell>
  );
}

// Step 3 for a brand-new customer: their name (printed on tickets) and an optional email.
function NameStep() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ fullName: '', email: user.email ?? '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.fullName.trim().length < 2) errs.fullName = 'Enter your full name.';
    if (form.email.trim() && !/^\S+@\S+\.\S+$/.test(form.email.trim())) errs.email = 'Enter a valid email address, or leave it empty.';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    setError(null);
    try {
      const updated = await api.updateProfile({ fullName: form.fullName.trim(), email: form.email.trim() || null });
      toast.success(`Welcome to SajiloYatra, ${updated.fullName.split(' ')[0]}!`);
      setUser(updated); // LoginPage now sees a complete account and redirects
    } catch (err) {
      setError(err);
      setErrors(err.fieldErrors ?? {});
      setBusy(false);
    }
  };

  return (
    <AuthShell title="One last thing" subtitle={<>Your number <strong>+977 {formatPhone(user.phone)}</strong> is verified. What should we call you?</>}>
      <form onSubmit={submit} className="auth-form" noValidate>
        <Field id="fullName" label="Full name" autoComplete="name" autoFocus value={form.fullName}
          onChange={(e) => setForm({ ...form, fullName: e.target.value })} error={errors.fullName}
          hint="As on your ID: it is printed on your tickets." />
        <Field id="email" label="Email (optional)" type="email" autoComplete="email" value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })} error={errors.email}
          hint="Only used to send you e-tickets." />
        <ErrorBox error={error} />
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy && <Spinner />} Continue</button>
      </form>
    </AuthShell>
  );
}

/** /staff-login: admins log in with email + password. */
export function StaffLoginPage() {
  const { staffLogin, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const goTo = location.state?.from ?? '/admin';

  if (user) return <Navigate to={user.role === 'Admin' ? goTo : '/'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const u = await staffLogin(form.email, form.password);
      toast.success(`Welcome back, ${u.fullName.split(' ')[0]}!`);
      navigate(goTo, { replace: true });
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Staff login" subtitle="For SajiloYatra administrators only.">
      <form onSubmit={submit} className="auth-form">
        <Field id="email" label="Email" type="email" autoComplete="email" required
          value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Field id="password" label="Password" type="password" autoComplete="current-password" required
          value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <ErrorBox error={error} />
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy && <Spinner />} Log in</button>
      </form>
      <p className="auth-switch">Travelling with us? <Link to="/login">Log in with your mobile number</Link></p>
      {import.meta.env.DEV && (
        <div className="demo-box">
          <strong>Demo admin (development only)</strong>
          <button type="button" className="link-btn" onClick={() => setForm({ email: 'admin@sajiloyatra.com', password: 'Admin@12345' })}>
            admin@sajiloyatra.com / Admin@12345
          </button>
        </div>
      )}
    </AuthShell>
  );
}

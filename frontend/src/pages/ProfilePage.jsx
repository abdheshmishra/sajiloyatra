import { useState } from 'react';
import { api } from '../api/client';
import { ErrorBox, Spinner } from '../components/Feedback';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatPhone } from '../utils/phone';

// /profile → edit name and email. The mobile number is the customer's login, so it is
// shown but can't be changed here. Only staff (who log in with a password) can change a password.
export default function ProfilePage() {
  const { user, setUser, isAdmin } = useAuth();
  const toast = useToast();

  const [profile, setProfile] = useState({ fullName: user.fullName, email: user.email ?? '' });
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState(null);

  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState(null);

  const saveProfile = async (e) => {
    e.preventDefault();
    setProfileBusy(true);
    setProfileError(null);
    try {
      setUser(await api.updateProfile({ fullName: profile.fullName, email: profile.email.trim() || null }));
      toast.success('Profile saved.');
    } catch (err) {
      setProfileError(err);
    } finally {
      setProfileBusy(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setPwError(null);
    if (pw.newPassword !== pw.confirm) {
      setPwError(new Error('New passwords don’t match.'));
      return;
    }
    setPwBusy(true);
    try {
      await api.changePassword({ currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
      toast.success('Password changed.');
    } catch (err) {
      setPwError(err);
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <div className="container page narrow">
      <div className="page-head">
        <div className="profile-head">
          <span className="avatar avatar-lg">{user.fullName.charAt(0).toUpperCase()}</span>
          <div>
            <h1>{user.fullName}</h1>
            <p className="muted">+977 {formatPhone(user.phone)}</p>
          </div>
        </div>
      </div>

      <form className="card" onSubmit={saveProfile}>
        <h2>Personal details</h2>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="pf-name">Full name</label>
            <input id="pf-name" autoComplete="name" value={profile.fullName}
              onChange={(e) => setProfile({ ...profile, fullName: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="pf-phone">Mobile number</label>
            <input id="pf-phone" value={`+977 ${formatPhone(user.phone)}`} disabled />
            <span className="hint">{isAdmin ? 'Contact number for this staff account.' : 'Your login. It can’t be changed.'}</span>
          </div>
          <div className="field span-2">
            <label htmlFor="pf-email">{isAdmin ? 'Email (your staff login)' : 'Email (optional)'}</label>
            <input id="pf-email" type="email" autoComplete="email" value={profile.email}
              onChange={(e) => setProfile({ ...profile, email: e.target.value })} />
            {!isAdmin && <span className="hint">Used only to send you e-tickets.</span>}
          </div>
        </div>
        <ErrorBox error={profileError} />
        <div className="form-actions end">
          <button className="btn btn-primary" disabled={profileBusy}>{profileBusy && <Spinner />} Save changes</button>
        </div>
      </form>

      {isAdmin && (
        <form className="card" onSubmit={savePassword}>
          <h2>Change password</h2>
          <div className="form-grid">
            <div className="field span-2">
              <label htmlFor="pw-current">Current password</label>
              <input id="pw-current" type="password" autoComplete="current-password" value={pw.currentPassword}
                onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="pw-new">New password</label>
              <input id="pw-new" type="password" autoComplete="new-password" value={pw.newPassword}
                onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="pw-confirm">Confirm new password</label>
              <input id="pw-confirm" type="password" autoComplete="new-password" value={pw.confirm}
                onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
            </div>
          </div>
          <ErrorBox error={pwError} />
          <div className="form-actions end">
            <button className="btn btn-primary" disabled={pwBusy}>{pwBusy && <Spinner />} Change password</button>
          </div>
        </form>
      )}
    </div>
  );
}

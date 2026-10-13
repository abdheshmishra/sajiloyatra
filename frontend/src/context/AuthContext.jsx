import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, tokenStore } from '../api/client';

// "Context" shares data with every component without passing props down by hand.
// AuthContext holds the logged-in user and the login/logout functions.
// Customers log in with mobile + OTP (loginWithOtp); staff with email + password (staffLogin).
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true); // true while we verify a saved token

  // On first load: if a token is saved, ask the API who it belongs to.
  useEffect(() => {
    if (!tokenStore.get()) {
      setChecking(false);
      return;
    }
    api.me()
      .then(setUser)
      .catch(() => tokenStore.clear())
      .finally(() => setChecking(false));
  }, []);

  // The API client fires this event when the server says the token is no longer valid.
  useEffect(() => {
    const onUnauthorized = () => setUser(null);
    window.addEventListener('sy:unauthorized', onUnauthorized);
    return () => window.removeEventListener('sy:unauthorized', onUnauthorized);
  }, []);

  const handleAuth = useCallback((res) => {
    tokenStore.set(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  // Returns the whole response, because the login page needs `isNewUser` (ask for a name next).
  const loginWithOtp = useCallback(
    (phone, code) => api.verifyOtp(phone, code).then((res) => { handleAuth(res); return res; }),
    [handleAuth]);
  const staffLogin = useCallback((email, password) => api.staffLogin({ email, password }).then(handleAuth), [handleAuth]);
  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  const value = useMemo(() => ({
    user,
    checking,
    isAdmin: user?.role === 'Admin',
    // A customer who logged in with a new number but hasn't given their name yet.
    needsName: !!user && user.role !== 'Admin' && !user.fullName?.trim(),
    loginWithOtp,
    staffLogin,
    logout,
    setUser,
  }), [user, checking, loginWithOtp, staffLogin, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

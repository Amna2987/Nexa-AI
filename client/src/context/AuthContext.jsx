
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import AuthServices from "../services/auth.service";

import {
  API_BASE_URL,
  registerAuthHandlers,
  setAccessToken as setApiAccessToken,
} from "../api/axios";

const AuthContext = createContext(null);

const PENDING_EMAIL_KEY = "nexa-pending-email";
const PENDING_VERIFICATION_KEY = "nexa-pending-verification";

function readSessionValue(key) {
  try {
    return typeof window !== "undefined"
      ? window.sessionStorage.getItem(key)
      : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accessToken, setAccessTokenState] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const [pendingEmail, setPendingEmailState] = useState(
    () => readSessionValue(PENDING_EMAIL_KEY) || ""
  );

  const [pendingVerification, setPendingVerificationState] = useState(
    () => readSessionValue(PENDING_VERIFICATION_KEY) === "true"
  );

  const [notice, setNotice] = useState(null);

  // Avoid duplicate refresh requests during React Strict Mode
  // and other simultaneous calls to refreshSession().
  const refreshPromiseRef = useRef(null);

  // Keep React state and the Axios client in sync.
  const updateAccessToken = useCallback((token) => {
    const nextToken = token || null;

    setAccessTokenState(nextToken);
    setApiAccessToken(nextToken);
  }, []);

  const setPendingEmail = useCallback((email) => {
    const nextEmail =
      typeof email === "string" ? email.trim() : "";

    setPendingEmailState(nextEmail);

    try {
      if (nextEmail) {
        sessionStorage.setItem(PENDING_EMAIL_KEY, nextEmail);
      } else {
        sessionStorage.removeItem(PENDING_EMAIL_KEY);
      }
    } catch {
      // Session storage may be unavailable in restricted browsers.
    }
  }, []);

  const setPendingVerification = useCallback((value) => {
    const nextValue = Boolean(value);

    setPendingVerificationState(nextValue);

    try {
      if (nextValue) {
        sessionStorage.setItem(
          PENDING_VERIFICATION_KEY,
          "true"
        );
      } else {
        sessionStorage.removeItem(
          PENDING_VERIFICATION_KEY
        );

        sessionStorage.removeItem(PENDING_EMAIL_KEY);
        setPendingEmailState("");
      }
    } catch {
      // The React state still works if session storage is unavailable.
      if (!nextValue) {
        setPendingEmailState("");
      }
    }
  }, []);

  // Restore the authenticated user using the HTTP-only refresh cookie.
  const refreshSession = useCallback(() => {
    if (refreshPromiseRef.current) {
      return refreshPromiseRef.current;
    }

    refreshPromiseRef.current = (async () => {
      try {
        const data = await AuthServices.refresh();

        if (!data?.accessToken || !data?.user) {
          throw new Error(
            "The refresh endpoint returned an invalid response."
          );
        }

        setUser(data.user);
        updateAccessToken(data.accessToken);

        // A valid refresh session means the account is verified.
        setPendingVerification(false);

        return true;
      } catch {
        setUser(null);
        updateAccessToken(null);

        return false;
      } finally {
        refreshPromiseRef.current = null;
      }
    })();

    return refreshPromiseRef.current;
  }, [setPendingVerification, updateAccessToken]);

  // Initialize authentication when the application loads.
  useEffect(() => {
    let active = true;

    async function initializeAuth() {
      await refreshSession();

      if (active) {
        setIsLoading(false);
      }
    }

    initializeAuth();

    return () => {
      active = false;
    };
  }, [refreshSession]);

  // Keep React state synchronized with Axios token refresh events.
  const handleAuthExpired = useCallback(() => {
    setUser(null);
    updateAccessToken(null);
  }, [updateAccessToken]);

  useEffect(() => {
    return registerAuthHandlers({
      onTokenRefreshed: updateAccessToken,
      onAuthExpired: handleAuthExpired,
    });
  }, [updateAccessToken, handleAuthExpired]);

  // Email/password login.
  const login = useCallback(
    async (email, password) => {
      try {
        const data = await AuthServices.login({
          email,
          password,
        });

        if (!data?.user || !data?.accessToken) {
          throw new Error(
            "The login endpoint returned an invalid response."
          );
        }

        setUser(data.user);
        updateAccessToken(data.accessToken);

        setPendingVerification(false);

        return data;
      } catch (error) {
        if (error.code === "EMAIL_NOT_VERIFIED") {
          setPendingEmail(email);
          setPendingVerification(true);
        }

        throw error;
      }
    },
    [
      setPendingEmail,
      setPendingVerification,
      updateAccessToken,
    ]
  );

  // Email/password registration.
  const signup = useCallback(
    async (signupData) => {
      const data = await AuthServices.signup(signupData);

      // signupController returns the public user in response.data.
      const registeredEmail =
        data?.email || signupData.email;

      setPendingEmail(registeredEmail);
      setPendingVerification(true);

      return data;
    },
    [setPendingEmail, setPendingVerification]
  );

  // Explicit email verification followed by automatic login.
  const verifyEmail = useCallback(
    async (token) => {
      const data = await AuthServices.verifyEmail(token);

      if (!data?.user || !data?.accessToken) {
        throw new Error(
          "The verification endpoint returned an invalid response."
        );
      }

      setUser(data.user);
      updateAccessToken(data.accessToken);

      setPendingVerification(false);

      return data;
    },
    [setPendingVerification, updateAccessToken]
  );

  // Resend the email verification link.
  const resendVerification = useCallback(
    async (email = pendingEmail) => {
      if (!email?.trim()) {
        throw new Error(
          "Please enter your email address."
        );
      }

      return AuthServices.resendVerification(email);
    },
    [pendingEmail]
  );

  // Logout and revoke the server-side refresh session.
  const logout = useCallback(async () => {
    try {
      await AuthServices.logout();
    } finally {
      setUser(null);
      updateAccessToken(null);
      setPendingVerification(false);
    }
  }, [setPendingVerification, updateAccessToken]);

  // Redirect the browser to the Google OAuth start endpoint.
  const googleLogin = useCallback(() => {
    window.location.assign(`${API_BASE_URL}/auth/google`);
  }, []);


const forgotPassword = useCallback(async (email) => {
  return AuthServices.forgotPassword(email);
}, []);

const resetPassword = useCallback(
  async (token, newPassword) => {
    const data = await AuthServices.resetPassword(
      token,
      newPassword
    );

    // The backend revoked refresh sessions and cleared the cookie.
    setUser(null);
    updateAccessToken(null);
    setPendingVerification(false);

    return data;
  },
  [setPendingVerification, updateAccessToken]
);

const changePassword = useCallback(
  async (currentPassword, newPassword) => {
    const data = await AuthServices.changePassword({
      currentPassword,
      newPassword,
    });

    // The backend revokes refresh sessions and clears the cookie.
    setUser(null);
    updateAccessToken(null);

    return data;
  },
  [updateAccessToken]
);
  const value = useMemo(
    () => ({
      user,
      accessToken,
      isAuthenticated: Boolean(user),
      isLoading,

      pendingEmail,
      pendingVerification,

      notice,
      setNotice,

      setPendingEmail,
      setPendingVerification,

      login,
      signup,
      verifyEmail,
      resendVerification,
      refreshSession,
      logout,
      googleLogin,
      forgotPassword,
resetPassword,
changePassword,
    }),
    [
      user,
      accessToken,
      isLoading,
      pendingEmail,
      pendingVerification,
      notice,
      setPendingEmail,
      setPendingVerification,
      login,
      signup,
      verifyEmail,
      resendVerification,
      refreshSession,
      logout,
      googleLogin,
      forgotPassword,
resetPassword,
changePassword,
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider"
    );
  }

  return context;
}

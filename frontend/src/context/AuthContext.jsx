import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AUTH_EXPIRED_EVENT, authAPI } from '../services/api';
import { clearAuthToken, getAuthToken, setAuthToken } from '../utils/storage';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(() => Boolean(getAuthToken()));
    const [error, setError] = useState(null);

    const clearSession = useCallback(() => {
        clearAuthToken();
        setUser(null);
        setError(null);
    }, []);

    const checkAuth = useCallback(async () => {
        const token = getAuthToken();
        if (!token) {
            setUser(null);
            setLoading(false);
            return null;
        }

        try {
            const userData = await authAPI.getCurrentUser();
            setUser(userData);
            return userData;
        } catch (err) {
            const status = err.response?.status;
            // Only clear stored credentials when the server rejects the token;
            // transient network failures or 5xx responses must not log users out.
            if (status === 401 || status === 403) {
                clearAuthToken();
                setUser(null);
            }
            return null;
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!getAuthToken()) {
            return undefined;
        }
        let active = true;
        authAPI
            .getCurrentUser()
            .then((userData) => {
                if (active) {
                    setUser(userData);
                }
            })
            .catch((err) => {
                const status = err.response?.status;
                if (status === 401 || status === 403) {
                    clearAuthToken();
                    if (active) {
                        setUser(null);
                    }
                }
            })
            .finally(() => {
                if (active) {
                    setLoading(false);
                }
            });

        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        const handleAuthExpired = () => {
            clearAuthToken();
            setUser(null);
        };
        window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
        return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    }, []);

    const login = useCallback(
        async (email, password) => {
            try {
                setError(null);
                const data = await authAPI.login(email, password);
                const token = data?.key || data?.token;
                if (!setAuthToken(token)) {
                    const msg = 'Authentication token missing from server response.';
                    setError(msg);
                    return { success: false, error: msg };
                }
                await checkAuth();
                return { success: true };
            } catch (err) {
                const errorPayload = err.response?.data || 'Login failed';
                setError(errorPayload);
                return { success: false, error: errorPayload };
            }
        },
        [checkAuth],
    );

    const register = useCallback(
        async (userData) => {
            try {
                setError(null);
                const data = await authAPI.register(userData);
                const token = data?.key || data?.token;
                if (setAuthToken(token)) {
                    await checkAuth();
                    return { success: true };
                }
                return await login(userData.email, userData.password);
            } catch (err) {
                const errorPayload = err.response?.data || 'Registration failed';
                setError(errorPayload);
                return { success: false, error: errorPayload };
            }
        },
        [checkAuth, login],
    );

    const logout = useCallback(async () => {
        await authAPI.logout();
        setUser(null);
        setError(null);
    }, []);

    const value = useMemo(
        () => ({
            user,
            loading,
            error,
            login,
            register,
            logout,
            clearSession,
            checkAuth,
            isAuthenticated: Boolean(user),
        }),
        [user, loading, error, login, register, logout, clearSession, checkAuth],
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within AuthProvider');
    }
    return context;
};

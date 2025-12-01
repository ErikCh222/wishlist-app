import React, { createContext, useState, useContext, useEffect } from 'react';
import { authAPI } from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Check if user is logged in on mount
    useEffect(() => {
        const checkAuth = async () => {
            const token = localStorage.getItem('authToken');
            if (token) {
                try {
                    const userData = await authAPI.getCurrentUser();
                    setUser(userData);
                } catch (err) {
                    console.error('Auth check failed:', err);
                    localStorage.removeItem('authToken');
                    localStorage.removeItem('user');
                }
            }
            setLoading(false);
        };
        checkAuth();
    }, []);

    const login = async (email, password) => {
        try {
            setError(null);
            const data = await authAPI.login(email, password);
            localStorage.setItem('authToken', data.key || data.token);
            const userData = await authAPI.getCurrentUser();
            setUser(userData);
            return { success: true };
        } catch (err) {
            const errorMsg = err.response?.data?.detail || 'Login failed';
            setError(errorMsg);
            return { success: false, error: errorMsg };
        }
    };

    const register = async (userData) => {
        try {
            setError(null);
            const data = await authAPI.register(userData);
            // Store token from registration response
            if (data.key || data.token) {
                localStorage.setItem('authToken', data.key || data.token);
                // Fetch user data
                const userInfo = await authAPI.getCurrentUser();
                setUser(userInfo);
                return { success: true };
            } else {
                // Fallback: try to login
                return await login(userData.email, userData.password);
            }
        } catch (err) {
            const errorMsg = err.response?.data || 'Registration failed';
            setError(errorMsg);
            return { success: false, error: errorMsg };
        }
    };

    const logout = async () => {
        await authAPI.logout();
        setUser(null);
    };

    const value = {
        user,
        loading,
        error,
        login,
        register,
        logout,
        isAuthenticated: !!user,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within AuthProvider');
    }
    return context;
};

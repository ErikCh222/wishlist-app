import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import Modal from './Modal';
import { Button, Input, Alert } from './ui';

const AuthModal = ({ isOpen, onClose, initialMode = 'login' }) => {
    const [mode, setMode] = useState(initialMode);
    const { login, register } = useAuth();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // Login State
    const [loginData, setLoginData] = useState({ email: '', password: '' });

    // Signup State
    const [signupData, setSignupData] = useState({
        username: '',
        email: '',
        password: '',
        password2: '',
        first_name: '',
        last_name: '',
    });

    useEffect(() => {
        setMode(initialMode);
        setError('');
        setLoginData({ email: '', password: '' });
        setSignupData({
            username: '',
            email: '',
            password: '',
            password2: '',
            first_name: '',
            last_name: '',
        });
    }, [isOpen, initialMode]);

    const handleLoginChange = (e) => {
        setLoginData({ ...loginData, [e.target.name]: e.target.value });
    };

    const handleSignupChange = (e) => {
        setSignupData({ ...signupData, [e.target.name]: e.target.value });
    };

    const handleLoginSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            const result = await login(loginData.email, loginData.password);
            if (result.success) {
                onClose();
            } else {
                setError(result.error);
            }
        } catch (err) {
            setError('An unexpected error occurred');
        } finally {
            setLoading(false);
        }
    };

    const handleSignupSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (signupData.password !== signupData.password2) {
            setError('Passwords do not match');
            return;
        }

        setLoading(true);
        try {
            const result = await register(signupData);
            if (result.success) {
                onClose();
            } else {
                // If the error is an object (from backend validation), format it
                if (typeof result.error === 'object') {
                    const errorMessages = Object.entries(result.error)
                        .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : value}`)
                        .join('\n');
                    setError(errorMessages);
                } else {
                    setError(result.error || 'Signup failed. Please try again.');
                }
            }
        } catch (err) {
            setError('An unexpected error occurred');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={null}>
            {/* Toggle Header */}
            <div className="flex border-b border-gray-200 mb-6">
                <button
                    className={`flex-1 pb-3 text-lg font-semibold transition-colors ${mode === 'login'
                        ? 'border-b-2 border-blue-600 text-blue-600'
                        : 'text-gray-500 hover:text-gray-700'
                        }`}
                    onClick={() => {
                        setMode('login');
                        setError('');
                    }}
                >
                    Login
                </button>
                <button
                    className={`flex-1 pb-3 text-lg font-semibold transition-colors ${mode === 'signup'
                        ? 'border-b-2 border-blue-600 text-blue-600'
                        : 'text-gray-500 hover:text-gray-700'
                        }`}
                    onClick={() => {
                        setMode('signup');
                        setError('');
                    }}
                >
                    Sign Up
                </button>
            </div>

            {error && <Alert variant="error" className="mb-4 whitespace-pre-line">{error}</Alert>}

            {mode === 'login' ? (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                    <Input
                        label="Email"
                        type="text"
                        name="email"
                        value={loginData.email}
                        onChange={handleLoginChange}
                        placeholder="Enter your email"
                        required
                        autoFocus
                    />
                    <Input
                        label="Password"
                        type="password"
                        name="password"
                        value={loginData.password}
                        onChange={handleLoginChange}
                        placeholder="Enter your password"
                        required
                    />
                    <div className="pt-2">
                        <Button type="submit" variant="primary" disabled={loading} className="w-full">
                            {loading ? 'Signing in...' : 'Login'}
                        </Button>
                    </div>
                </form>
            ) : (
                <form onSubmit={handleSignupSubmit} className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                        <Input
                            label="First Name"
                            type="text"
                            name="first_name"
                            value={signupData.first_name}
                            onChange={handleSignupChange}
                            placeholder="John"
                            required
                        />
                        <Input
                            label="Last Name"
                            type="text"
                            name="last_name"
                            value={signupData.last_name}
                            onChange={handleSignupChange}
                            placeholder="Doe"
                            required
                        />
                    </div>
                    <Input
                        label="Username"
                        type="text"
                        name="username"
                        value={signupData.username}
                        onChange={handleSignupChange}
                        placeholder="johndoe"
                        required
                    />
                    <Input
                        label="Email"
                        type="email"
                        name="email"
                        value={signupData.email}
                        onChange={handleSignupChange}
                        placeholder="john@example.com"
                        required
                    />
                    <Input
                        label="Password"
                        type="password"
                        name="password"
                        value={signupData.password}
                        onChange={handleSignupChange}
                        placeholder="Create a strong password"
                        required
                    />
                    <Input
                        label="Confirm Password"
                        type="password"
                        name="password2"
                        value={signupData.password2}
                        onChange={handleSignupChange}
                        placeholder="Re-enter password"
                        required
                    />
                    <div className="pt-2">
                        <Button type="submit" variant="primary" disabled={loading} className="w-full">
                            {loading ? 'Creating account...' : 'Create Account'}
                        </Button>
                    </div>
                </form>
            )}
        </Modal>
    );
};

export default AuthModal;

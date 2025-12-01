import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import Modal from './Modal';
import { Button, Input, Alert } from './ui';

const LoginModal = ({ isOpen, onClose, onSwitchToSignup }) => {
    const [credentials, setCredentials] = useState({ email: '', password: '' });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const { login } = useAuth();
    const navigate = useNavigate();

    const handleChange = (e) => {
        setCredentials({
            ...credentials,
            [e.target.name]: e.target.value,
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            await login(credentials.email, credentials.password);
            onClose(); // Close modal on success
        } catch (err) {
            setError(err.response?.data?.detail || 'Invalid credentials');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Welcome Back!">
            <form onSubmit={handleSubmit}>
                {error && <Alert variant="error" className="mb-4">{error}</Alert>}

                <Input
                    label="email"
                    type="text"
                    name="email"
                    value={credentials.email}
                    onChange={handleChange}
                    placeholder="Enter your email"
                    required
                    autoFocus
                />

                <Input
                    label="Password"
                    type="password"
                    name="password"
                    value={credentials.password}
                    onChange={handleChange}
                    placeholder="Enter your password"
                    required
                />

                <div className="mb-6">
                    <Button
                        type="submit"
                        variant="primary"
                        disabled={loading}
                        className="w-full"
                    >
                        {loading ? 'Signing in...' : 'Sign In'}
                    </Button>
                </div>

                <div className="text-center text-sm text-gray-600">
                    Don't have an account?{' '}
                    <button
                        type="button"
                        onClick={onSwitchToSignup}
                        className="text-blue-600 hover:text-blue-800 font-semibold"
                    >
                        Sign up
                    </button>
                </div>
            </form>
        </Modal>
    );
};

export default LoginModal;

import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui';

const LandingPage = () => {
    const navigate = useNavigate();

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 flex items-center justify-center px-4">
            <div className="max-w-4xl mx-auto text-center">
                {/* Logo/Icon */}
                <div className="mb-8">
                    <svg
                        className="w-24 h-24 mx-auto text-blue-600"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={1.5}
                            d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"
                        />
                    </svg>
                </div>

                {/* Hero Section */}
                <h1 className="text-5xl md:text-6xl font-bold text-gray-900 mb-6">
                    Your Wishlists,
                    <br />
                    <span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                        Beautifully Organized
                    </span>
                </h1>

                <p className="text-xl text-gray-600 mb-12 max-w-2xl mx-auto leading-relaxed">
                    Create, share, and manage your wishlists effortlessly. Perfect for birthdays, holidays,
                    or any occasion. Keep track of what you want, and share it with friends and family.
                </p>

                {/* Single CTA */}
                <div className="mb-12">
                    <Button
                        variant="primary"
                        size="lg"
                        onClick={() => navigate('/dashboard')}
                        className="px-12 py-4 text-lg shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all"
                    >
                        Create Your Wishlist
                    </Button>
                </div>

                {/* Features Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-16">
                    <div className="bg-white p-6 rounded-xl shadow-lg hover:shadow-xl transition">
                        <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                            <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                            </svg>
                        </div>
                        <h3 className="text-lg font-semibold text-gray-900 mb-2">Easy Organization</h3>
                        <p className="text-gray-600 text-sm">
                            Create multiple lists for different occasions and keep everything organized in one place.
                        </p>
                    </div>

                    <div className="bg-white p-6 rounded-xl shadow-lg hover:shadow-xl transition">
                        <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                            <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                            </svg>
                        </div>
                        <h3 className="text-lg font-semibold text-gray-900 mb-2">Share with Ease</h3>
                        <p className="text-gray-600 text-sm">
                            Share your wishlists with friends and family, or keep them private. You're in control.
                        </p>
                    </div>

                    <div className="bg-white p-6 rounded-xl shadow-lg hover:shadow-xl transition">
                        <div className="w-12 h-12 bg-indigo-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                            <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                            </svg>
                        </div>
                        <h3 className="text-lg font-semibold text-gray-900 mb-2">Lightning Fast</h3>
                        <p className="text-gray-600 text-sm">
                            Add items, links, and organize your wishlist in seconds. Simple, fast, and beautiful.
                        </p>
                    </div>
                </div>

                {/* Footer */}
                <div className="mt-16 text-sm text-gray-500">
                    Already have an account?{' '}
                    <button
                        onClick={() => navigate('/dashboard')}
                        className="text-blue-600 hover:text-blue-800 font-semibold"
                    >
                        Sign in
                    </button>
                </div>
            </div>
        </div>
    );
};

export default LandingPage;

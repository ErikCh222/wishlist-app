import React from 'react';
import i18n from '../i18n';
import { Button } from './ui';

class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    handleReload = () => {
        this.setState({ hasError: false });
        window.location.assign('/');
    };

    render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-neutral-100 dark:from-neutral-900 dark:to-neutral-800 px-4">
                    <div className="max-w-md w-full bg-neutral-100 dark:bg-neutral-800 rounded-2xl shadow-xl p-8 text-center">
                        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-error-100 dark:bg-error-900/30 flex items-center justify-center text-error-600 dark:text-error-400">
                            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                        </div>
                        <h1 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-2">
                            {i18n.t('error_boundary.title')}
                        </h1>
                        <p className="text-neutral-600 dark:text-neutral-400 mb-6">
                            {i18n.t('error_boundary.description')}
                        </p>
                        <Button variant="primary" onClick={this.handleReload}>
                            {i18n.t('error_boundary.reload')}
                        </Button>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;

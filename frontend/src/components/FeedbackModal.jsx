import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from './Modal';
import { Button, Input, Alert } from './ui';
import { coreAPI } from '../services/api';

const FeedbackModal = ({ isOpen, onClose }) => {
    const { t } = useTranslation();
    const [message, setMessage] = useState('');
    const [type, setType] = useState('general');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            await coreAPI.submitFeedback({
                message,
                feedback_type: type
            });
            setSuccess(true);
            setTimeout(() => {
                setSuccess(false);
                setMessage('');
                setType('general');
                onClose();
            }, 2000);
        } catch (err) {
            setError(t('feedback.error'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={t('feedback.title')}>
            {success ? (
                <div className="text-center py-8">
                    <div className="w-16 h-16 bg-green-100 dark:bg-green-800 rounded-full flex items-center justify-center mx-auto mb-4">
                        <svg className="w-8 h-8 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                    </div>
                    <h3 className="text-lg font-medium text-neutral-700 dark:text-neutral-200">{t('feedback.success_title')}</h3>
                    <p className="text-neutral-500 dark:text-neutral-400 mt-2">{t('feedback.success_desc')}</p>
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                    {error && <Alert variant="error">{error}</Alert>}

                    <div>
                        <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-200 mb-1">
                            {t('feedback.type_label')}
                        </label>
                        <select
                            value={type}
                            onChange={(e) => setType(e.target.value)}
                            className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 bg-neutral-200 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100"
                        >
                            <option value="general">{t('feedback.types.general')}</option>
                            <option value="bug">{t('feedback.types.bug')}</option>
                            <option value="feature">{t('feedback.types.feature')}</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-200 mb-1">
                            {t('feedback.message_label')}
                        </label>
                        <textarea
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            rows={4}
                            className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 resize-none bg-neutral-200 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100"
                            placeholder={t('feedback.message_placeholder')}
                            required
                        />
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <Button variant="secondary" onClick={onClose} type="button">
                            {t('feedback.cancel')}
                        </Button>
                        <Button variant="primary" type="submit" disabled={loading}>
                            {loading ? t('feedback.submitting') : t('feedback.submit')}
                        </Button>
                    </div>
                </form>
            )}
        </Modal>
    );
};

export default FeedbackModal;

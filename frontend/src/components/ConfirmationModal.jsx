import React from 'react';
import { useTranslation } from 'react-i18next';
import Modal from './Modal';
import { Button } from './ui';

const ConfirmationModal = ({ isOpen, onClose, onConfirm, title, message, loading, confirmLabel }) => {
    const { t } = useTranslation();

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={title}>
            <div className="space-y-4">
                <p className="text-neutral-700 dark:text-neutral-300">{message}</p>
                <div className="flex justify-end gap-3">
                    <Button variant="secondary" onClick={onClose} disabled={loading}>
                        {t('modals.common.cancel')}
                    </Button>
                    <Button variant="danger" onClick={onConfirm} disabled={loading}>
                        {loading ? '...' : (confirmLabel || t('modals.common.delete'))}
                    </Button>
                </div>
            </div>
        </Modal>
    );
};

export default ConfirmationModal;

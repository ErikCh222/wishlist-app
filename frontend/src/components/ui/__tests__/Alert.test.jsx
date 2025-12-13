import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Alert from '../Alert';

describe('Alert Component', () => {
    it('renders with children content', () => {
        render(<Alert>This is an alert</Alert>);
        expect(screen.getByText('This is an alert')).toBeInTheDocument();
    });

    it('applies error variant styles', () => {
        render(<Alert variant="error">Error message</Alert>);
        const alertContainer = screen.getByText('Error message').parentElement;
        // Check for text color instead of background since that's more consistent
        expect(alertContainer).toHaveClass('text-error-700');
    });

    it('applies success variant styles', () => {
        render(<Alert variant="success">Success message</Alert>);
        const alertContainer = screen.getByText('Success message').parentElement;
        expect(alertContainer).toHaveClass('text-success-700');
    });

    it('applies info variant styles by default', () => {
        render(<Alert>Info message</Alert>);
        const alertContainer = screen.getByText('Info message').parentElement;
        expect(alertContainer).toHaveClass('text-info-700');
    });

    it('applies custom className', () => {
        render(<Alert className="custom-alert">Custom</Alert>);
        const alertContainer = screen.getByText('Custom').parentElement;
        expect(alertContainer).toHaveClass('custom-alert');
    });

    it('renders close button when onClose is provided', async () => {
        const user = userEvent.setup();
        const handleClose = vi.fn();
        render(<Alert onClose={handleClose}>Dismissable</Alert>);

        // Find the close button
        const closeButton = screen.getByRole('button');
        expect(closeButton).toBeInTheDocument();

        await user.click(closeButton);
        expect(handleClose).toHaveBeenCalledTimes(1);
    });

    it('does not render close button when onClose is not provided', () => {
        render(<Alert>No close button</Alert>);
        expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });
});

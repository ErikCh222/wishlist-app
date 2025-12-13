import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Input from '../Input';

describe('Input Component', () => {
    it('renders with label', () => {
        render(<Input label="Email" id="email" />);
        // Label text should be visible
        expect(screen.getByText(/Email/)).toBeInTheDocument();
        // Input should be present
        expect(screen.getByRole('textbox')).toBeInTheDocument();
    });

    it('renders with placeholder', () => {
        render(<Input id="test" placeholder="Enter text..." />);
        expect(screen.getByPlaceholderText('Enter text...')).toBeInTheDocument();
    });

    it('handles value changes', async () => {
        const user = userEvent.setup();
        const handleChange = vi.fn();
        render(<Input id="test" onChange={handleChange} />);

        const input = screen.getByRole('textbox');
        await user.type(input, 'Hello');

        expect(handleChange).toHaveBeenCalled();
    });

    it('displays controlled value', () => {
        render(<Input id="test" value="Test value" onChange={() => { }} />);
        const input = screen.getByRole('textbox');
        expect(input).toHaveValue('Test value');
    });

    it('renders as required when required prop is true', () => {
        render(<Input id="test" label="Required Field" required />);
        const input = screen.getByRole('textbox');
        expect(input).toBeRequired();
        // Required indicator (*) should be visible
        expect(screen.getByText('*')).toBeInTheDocument();
    });

    it('applies custom className', () => {
        render(<Input id="test" className="custom-class" />);
        const input = screen.getByRole('textbox');
        expect(input).toHaveClass('custom-class');
    });

    it('renders different input types', () => {
        render(<Input id="test" type="email" />);
        const input = screen.getByRole('textbox');
        expect(input).toHaveAttribute('type', 'email');
    });

    it('renders password type (no role textbox)', () => {
        render(<Input id="test" type="password" data-testid="password-input" />);
        const input = screen.getByTestId('password-input');
        expect(input).toHaveAttribute('type', 'password');
    });

    it('displays error message when error prop is provided', () => {
        render(<Input id="test" error="This field is required" />);
        expect(screen.getByText('This field is required')).toBeInTheDocument();
    });
});

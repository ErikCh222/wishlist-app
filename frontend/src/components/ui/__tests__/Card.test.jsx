import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Card from '../Card';

describe('Card Component', () => {
    it('renders with children content', () => {
        render(<Card>Card content</Card>);
        expect(screen.getByText('Card content')).toBeInTheDocument();
    });

    it('applies custom className', () => {
        render(<Card className="custom-card">Content</Card>);
        const card = screen.getByText('Content').closest('div');
        expect(card).toHaveClass('custom-card');
    });

    it('renders nested elements', () => {
        render(
            <Card>
                <h2>Title</h2>
                <p>Description</p>
            </Card>
        );
        expect(screen.getByRole('heading', { name: 'Title' })).toBeInTheDocument();
        expect(screen.getByText('Description')).toBeInTheDocument();
    });
});

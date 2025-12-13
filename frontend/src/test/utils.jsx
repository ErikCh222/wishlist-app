import React from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/**
 * Custom render function that wraps components with Router
 * For simple component tests that just need routing
 */
export function renderWithRouter(ui, options = {}) {
    const { route = '/', ...renderOptions } = options;

    return {
        ...render(
            <MemoryRouter initialEntries={[route]}>
                {ui}
            </MemoryRouter>,
            renderOptions
        ),
    };
}

// Re-export everything from testing-library
export * from '@testing-library/react';
export { default as userEvent } from '@testing-library/user-event';

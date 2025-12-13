import { http, HttpResponse } from 'msw';

const API_URL = 'http://localhost:8000/api';

// Sample data for tests
export const mockUser = {
    id: 1,
    email: 'test@example.com',
    first_name: 'Test',
    last_name: 'User',
    date_of_birth: '1990-01-01',
    profile_visibility: 'public',
};

export const mockLists = [
    {
        id: 1,
        title: '🎂 Birthday Wishlist',
        description: 'Things for my birthday',
        visibility: 'private',
        items_count: 3,
        created_at: '2024-01-15T10:00:00Z',
        owner: mockUser,
        collaborators: [],
        share_link_enabled: false,
    },
    {
        id: 2,
        title: '🎄 Christmas List',
        description: 'Holiday wishes',
        visibility: 'friends',
        items_count: 5,
        created_at: '2024-02-20T10:00:00Z',
        owner: mockUser,
        collaborators: [],
        share_link_enabled: true,
        share_token: 'abc123',
    },
];

export const mockItems = [
    {
        id: 1,
        content: 'New headphones',
        link: 'https://example.com/headphones',
        is_completed: false,
        taken_by: null,
        created_at: '2024-01-16T10:00:00Z',
    },
    {
        id: 2,
        content: 'Book: Clean Code',
        link: null,
        is_completed: false,
        taken_by: { id: 2, first_name: 'Jane', last_name: 'Doe' },
        created_at: '2024-01-17T10:00:00Z',
    },
    {
        id: 3,
        content: 'Completed item',
        link: null,
        is_completed: true,
        taken_by: null,
        created_at: '2024-01-18T10:00:00Z',
    },
];

export const handlers = [
    // Auth endpoints
    http.post(`${API_URL}/auth/login/`, async ({ request }) => {
        const body = await request.json();
        if (body.email === 'test@example.com' && body.password === 'password123') {
            return HttpResponse.json({ key: 'fake-auth-token' });
        }
        return HttpResponse.json({ detail: 'Invalid credentials' }, { status: 400 });
    }),

    http.post(`${API_URL}/auth/registration/`, async ({ request }) => {
        const body = await request.json();
        if (body.email && body.password1) {
            return HttpResponse.json({ key: 'fake-auth-token' });
        }
        return HttpResponse.json({ detail: 'Registration failed' }, { status: 400 });
    }),

    http.post(`${API_URL}/auth/logout/`, () => {
        return HttpResponse.json({});
    }),

    // Users endpoints
    http.get(`${API_URL}/users/me/`, () => {
        return HttpResponse.json(mockUser);
    }),

    http.patch(`${API_URL}/users/update_profile/`, async ({ request }) => {
        const body = await request.json();
        return HttpResponse.json({ ...mockUser, ...body });
    }),

    http.post(`${API_URL}/users/change_password/`, async ({ request }) => {
        const body = await request.json();
        if (body.old_password === 'oldpassword') {
            return HttpResponse.json({ message: 'Password changed' });
        }
        return HttpResponse.json({ old_password: ['Wrong password'] }, { status: 400 });
    }),

    http.post(`${API_URL}/users/delete_account/`, async ({ request }) => {
        const body = await request.json();
        if (body.password === 'password123') {
            return HttpResponse.json({});
        }
        return HttpResponse.json({ detail: 'Invalid password' }, { status: 400 });
    }),

    // Lists endpoints
    http.get(`${API_URL}/lists/`, () => {
        return HttpResponse.json(mockLists);
    }),

    http.get(`${API_URL}/lists/:id/`, ({ params }) => {
        const list = mockLists.find((l) => l.id === Number(params.id));
        if (list) {
            return HttpResponse.json({ ...list, items: mockItems });
        }
        return HttpResponse.json({ detail: 'Not found' }, { status: 404 });
    }),

    http.post(`${API_URL}/lists/`, async ({ request }) => {
        const body = await request.json();
        const newList = {
            id: Date.now(),
            ...body,
            items_count: 0,
            created_at: new Date().toISOString(),
            owner: mockUser,
            collaborators: [],
        };
        return HttpResponse.json(newList, { status: 201 });
    }),

    http.patch(`${API_URL}/lists/:id/`, async ({ params, request }) => {
        const body = await request.json();
        const list = mockLists.find((l) => l.id === Number(params.id));
        if (list) {
            return HttpResponse.json({ ...list, ...body });
        }
        return HttpResponse.json({ detail: 'Not found' }, { status: 404 });
    }),

    http.delete(`${API_URL}/lists/:id/`, ({ params }) => {
        const list = mockLists.find((l) => l.id === Number(params.id));
        if (list) {
            return new HttpResponse(null, { status: 204 });
        }
        return HttpResponse.json({ detail: 'Not found' }, { status: 404 });
    }),

    http.post(`${API_URL}/lists/:id/add_item/`, async ({ request }) => {
        const body = await request.json();
        const newItem = {
            id: Date.now(),
            ...body,
            is_completed: false,
            taken_by: null,
            created_at: new Date().toISOString(),
        };
        return HttpResponse.json(newItem, { status: 201 });
    }),

    http.post(`${API_URL}/lists/join_via_link/`, async ({ request }) => {
        const body = await request.json();
        if (body.token === 'valid-token') {
            return HttpResponse.json({ id: 1 });
        }
        return HttpResponse.json({ error: 'Invalid or expired link' }, { status: 400 });
    }),

    // Items endpoints
    http.get(`${API_URL}/items/`, () => {
        return HttpResponse.json(mockItems);
    }),

    http.patch(`${API_URL}/items/:id/`, async ({ params, request }) => {
        const body = await request.json();
        const item = mockItems.find((i) => i.id === Number(params.id));
        if (item) {
            return HttpResponse.json({ ...item, ...body });
        }
        return HttpResponse.json({ detail: 'Not found' }, { status: 404 });
    }),

    http.delete(`${API_URL}/items/:id/`, ({ params }) => {
        const item = mockItems.find((i) => i.id === Number(params.id));
        if (item) {
            return new HttpResponse(null, { status: 204 });
        }
        return HttpResponse.json({ detail: 'Not found' }, { status: 404 });
    }),

    http.post(`${API_URL}/items/:id/take/`, ({ params }) => {
        const item = mockItems.find((i) => i.id === Number(params.id));
        if (item) {
            return HttpResponse.json({ ...item, taken_by: mockUser });
        }
        return HttpResponse.json({ detail: 'Not found' }, { status: 404 });
    }),

    http.post(`${API_URL}/items/:id/untake/`, ({ params }) => {
        const item = mockItems.find((i) => i.id === Number(params.id));
        if (item) {
            return HttpResponse.json({ ...item, taken_by: null });
        }
        return HttpResponse.json({ detail: 'Not found' }, { status: 404 });
    }),

    // Core endpoints
    http.post(`${API_URL}/core/feedback/`, () => {
        return HttpResponse.json({ message: 'Feedback submitted' }, { status: 201 });
    }),
];

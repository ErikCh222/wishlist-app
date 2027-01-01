import axios from 'axios';
import { clearAuthToken, getAuthToken } from '../utils/storage';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';
const REQUEST_TIMEOUT_MS = 15000;

export const AUTH_EXPIRED_EVENT = 'efli:auth-expired';

const api = axios.create({
    baseURL: API_BASE_URL,
    timeout: REQUEST_TIMEOUT_MS,
    headers: {
        'Content-Type': 'application/json',
    },
});

api.interceptors.request.use(
    (config) => {
        if (!config.skipAuth) {
            const token = getAuthToken();
            if (token) {
                config.headers.Authorization = `Token ${token}`;
            }
        }
        return config;
    },
    (error) => Promise.reject(error),
);

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401 && !error.config?.skipAuth) {
            const hadToken = Boolean(error.config?.headers?.Authorization || getAuthToken());
            if (hadToken) {
                clearAuthToken();
                if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
                }
            }
        }
        return Promise.reject(error);
    },
);

const buildShareParams = (shareToken) => (shareToken ? { share_token: shareToken } : undefined);

export const authAPI = {
    login: async (email, password) => {
        const response = await api.post(
            '/auth/login/',
            { email, password },
            { skipAuth: true },
        );
        return response.data;
    },

    register: async (userData) => {
        const response = await api.post(
            '/auth/registration/',
            {
                email: userData.email,
                password1: userData.password,
                password2: userData.password,
                first_name: userData.first_name,
                last_name: userData.last_name,
                date_of_birth: userData.date_of_birth,
            },
            { skipAuth: true },
        );
        return response.data;
    },

    logout: async () => {
        try {
            if (getAuthToken()) {
                await api.post('/auth/logout/');
            }
        } catch {
            // Clear local credentials even if server-side token revocation fails.
        } finally {
            clearAuthToken();
        }
    },

    getCurrentUser: async () => {
        const response = await api.get('/users/me/');
        return response.data;
    },

    googleLogin: async (code, redirectUri, codeVerifier) => {
        const payload = {
            code,
            redirect_uri: redirectUri,
        };
        if (codeVerifier) {
            payload.code_verifier = codeVerifier;
        }
        const response = await api.post('/auth/google/', payload, { skipAuth: true });
        return response.data;
    },
};

export const usersAPI = {
    getStats: async ({ signal } = {}) => {
        const response = await api.get('/users/me/stats/', { signal });
        return response.data;
    },

    updateProfile: async (profileData) => {
        const response = await api.patch('/users/update_profile/', profileData);
        return response.data;
    },

    changePassword: async (oldPassword, newPassword) => {
        const response = await api.post('/users/change_password/', {
            old_password: oldPassword,
            new_password: newPassword,
        });
        return response.data;
    },

    deleteAccount: async (confirmation) => {
        const payload =
            typeof confirmation === 'string'
                ? { password: confirmation }
                : confirmation || {};
        const response = await api.post('/users/delete_account/', payload);
        return response.data;
    },
};

export const coreAPI = {
    submitFeedback: async (feedbackData) => {
        const response = await api.post('/core/feedback/', feedbackData);
        return response.data;
    },
};

export const mcpTokensAPI = {
    list: async ({ signal } = {}) => {
        const response = await api.get('/users/me/api-keys/', { signal });
        return response.data;
    },

    create: async (payload) => {
        const response = await api.post('/users/me/api-keys/', payload);
        return response.data;
    },

    revoke: async (id) => {
        await api.delete(`/users/me/api-keys/${id}/`);
    },
};

export const listsAPI = {
    getLists: async ({ signal, scope } = {}) => {
        const response = await api.get('/lists/', {
            params: scope ? { scope } : undefined,
            signal,
        });
        return response.data;
    },

    getList: async (id, { shareToken, signal } = {}) => {
        const response = await api.get(`/lists/${id}/`, {
            params: buildShareParams(shareToken),
            signal,
        });
        return response.data;
    },

    createList: async (listData) => {
        const response = await api.post('/lists/', listData);
        return response.data;
    },

    updateList: async (id, listData) => {
        const response = await api.patch(`/lists/${id}/`, listData);
        return response.data;
    },

    deleteList: async (id) => {
        await api.delete(`/lists/${id}/`);
    },

    addItem: async (listId, itemData) => {
        const response = await api.post(`/lists/${listId}/add_item/`, itemData);
        return response.data;
    },

    addCollaborator: async (listId, collaboratorData) => {
        const response = await api.post(`/lists/${listId}/add_collaborator/`, collaboratorData);
        return response.data;
    },

    removeCollaborator: async (listId, userId) => {
        const response = await api.post(`/lists/${listId}/remove_collaborator/`, { user_id: userId });
        return response.data;
    },

    joinViaLink: async (token, { signal } = {}) => {
        const response = await api.post('/lists/join_via_link/', { token }, { signal });
        return response.data;
    },

    reorderItems: async (listId, itemPositions) => {
        const response = await api.post(`/lists/${listId}/reorder_items/`, { items: itemPositions });
        return response.data;
    },
};

export const itemsAPI = {
    updateItem: async (id, itemData) => {
        const response = await api.patch(`/items/${id}/`, itemData);
        return response.data;
    },

    deleteItem: async (id) => {
        await api.delete(`/items/${id}/`);
    },

    takeItem: async (id, { shareToken } = {}) => {
        const response = await api.post(`/items/${id}/take/`, null, {
            params: buildShareParams(shareToken),
        });
        return response.data;
    },

    untakeItem: async (id, { shareToken } = {}) => {
        const response = await api.post(`/items/${id}/untake/`, null, {
            params: buildShareParams(shareToken),
        });
        return response.data;
    },
};

export default api;

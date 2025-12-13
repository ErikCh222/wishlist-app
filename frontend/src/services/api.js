import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

// Create axios instance with default config
const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Add auth token to requests if available
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('authToken');
        if (token) {
            config.headers.Authorization = `Token ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Auth API
export const authAPI = {
    login: async (email, password) => {
        const response = await axios.post(`${API_BASE_URL}/auth/login/`, {
            email,
            password
        });
        return response.data;
    },

    register: async (userData) => {
        const response = await axios.post(`${API_BASE_URL}/auth/registration/`, {
            email: userData.email,
            password1: userData.password,
            password2: userData.password,
            first_name: userData.first_name,
            last_name: userData.last_name,
            date_of_birth: userData.date_of_birth,
        });
        return response.data;
    },

    logout: async () => {
        try {
            await api.post('/auth/logout/');
        } catch (err) {
            console.error('Logout error:', err);
        } finally {
            localStorage.removeItem('authToken');
            localStorage.removeItem('user');
        }
    },

    getCurrentUser: async () => {
        const response = await api.get('/users/me/');
        return response.data;
    },

    googleLogin: async (code, redirectUri) => {
        const response = await axios.post(`${API_BASE_URL}/auth/google/`, {
            code,
            redirect_uri: redirectUri,
        });
        return response.data;
    },
};

// Users API
export const usersAPI = {
    getUsers: async () => {
        const response = await api.get('/users/');
        return response.data;
    },

    getUser: async (id) => {
        const response = await api.get(`/users/${id}/`);
        return response.data;
    },

    followUser: async (id) => {
        const response = await api.post(`/users/${id}/follow/`);
        return response.data;
    },
    unfollowUser: async (id) => {
        const response = await api.post(`/users/${id}/unfollow/`);
        return response.data;
    },

    getFollowers: async (id) => {
        const response = await api.get(`/users/${id}/followers/`);
        return response.data;
    },

    getFollowing: async (id) => {
        const response = await api.get(`/users/${id}/following/`);
        return response.data;
    },

    updateProfile: async (profileData) => {
        const response = await api.patch('/users/update_profile/', profileData);
        return response.data;
    },

    changePassword: async (oldPassword, newPassword) => {
        const response = await api.post('/users/change_password/', {
            old_password: oldPassword,
            new_password: newPassword
        });
        return response.data;
    },

    deleteAccount: async (password) => {
        const response = await api.post('/users/delete_account/', { password });
        return response.data;
    },
};

// Core API
export const coreAPI = {
    submitFeedback: async (feedbackData) => {
        const response = await api.post(`/core/feedback/`, feedbackData);
        return response.data;
    },
};

// Lists API
export const listsAPI = {
    getLists: async () => {
        const response = await api.get('/lists/');
        return response.data;
    },

    getList: async (id) => {
        const response = await api.get(`/lists/${id}/`);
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

    joinViaLink: async (token) => {
        const response = await api.post('/lists/join_via_link/', { token });
        return response.data;
    },

    reorderItems: async (listId, itemPositions) => {
        const response = await api.post(`/lists/${listId}/reorder_items/`, { items: itemPositions });
        return response.data;
    },
};

// Items API
export const itemsAPI = {
    getItems: async () => {
        const response = await api.get('/items/');
        return response.data;
    },

    getItem: async (id) => {
        const response = await api.get(`/items/${id}/`);
        return response.data;
    },

    createItem: async (itemData) => {
        const response = await api.post('/items/', itemData);
        return response.data;
    },

    updateItem: async (id, itemData) => {
        const response = await api.patch(`/items/${id}/`, itemData);
        return response.data;
    },

    deleteItem: async (id) => {
        await api.delete(`/items/${id}/`);
    },

    takeItem: async (id) => {
        const response = await api.post(`/items/${id}/take/`);
        return response.data;
    },

    untakeItem: async (id) => {
        const response = await api.post(`/items/${id}/untake/`);
        return response.data;
    },
};

export default api;

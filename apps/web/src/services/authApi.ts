import api from './api';

interface AuthResponse {
  token: string;
  user: {
    id: string;
    username: string;
  };
}

export const authApi = {
  register: async (username: string, password: string): Promise<AuthResponse> => {
    const res = await api.post<AuthResponse>('/auth/register', { username, password });
    return res.data;
  },

  login: async (username: string, password: string): Promise<AuthResponse> => {
    const res = await api.post<AuthResponse>('/auth/login', { username, password });
    return res.data;
  },

  getMe: async (): Promise<{ id: string; username: string }> => {
    const res = await api.get<{ id: string; username: string }>('/auth/me');
    return res.data;
  },
};

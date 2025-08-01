import axios from 'axios';

const API_BASE_URL = '/api';

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
});

export const api = {
  getAuthStatus: async () => {
    const { data } = await axiosInstance.get('/auth/status');
    return data;
  },

  getGoogleAuthUrl: async () => {
    const { data } = await axiosInstance.get('/auth/google');
    return data;
  },

  scanPhotos: async (params) => {
    const { data } = await axiosInstance.get('/photos/scan', { params });
    return data;
  },

  getUploadedPhotos: async () => {
    const { data } = await axiosInstance.get('/photos/uploaded');
    return data;
  },

  createJob: async (payload) => {
    const { data } = await axiosInstance.post('/jobs', payload);
    return data;
  },

  getJobs: async (params) => {
    const { data } = await axiosInstance.get('/jobs', { params });
    return data;
  },

  getJob: async (jobId) => {
    const { data } = await axiosInstance.get(`/jobs/${jobId}`);
    return data;
  },

  getJobLogs: async (jobId) => {
    const { data } = await axiosInstance.get(`/jobs/${jobId}/logs`);
    return data;
  },

  getSettings: async () => {
    const { data } = await axiosInstance.get('/settings');
    return data;
  },

  updateSettings: async (settings) => {
    const { data } = await axiosInstance.put('/settings', settings);
    return data;
  },

  testImmichConnection: async (config) => {
    const { data } = await axiosInstance.post('/settings/test-immich', config);
    return data;
  },

  loadMorePhotos: async (offset, limit = 100) => {
    const { data } = await axiosInstance.get('/photos/scan/more', { 
      params: { offset, limit } 
    });
    return data;
  },
};
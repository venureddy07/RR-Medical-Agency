import api from './api.js';

// Helper to convert dataURL (Base64) to Blob for multipart file upload
const dataURLtoBlob = (dataurl) => {
  const arr = dataurl.split(',');
  const mime = arr[0].match(/:(.*?);/)[1];
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  return new Blob([u8arr], { type: mime });
};

export const authService = {
  async login(emailOrBusinessId, password) {
    const response = await api.post('/auth/login', { emailOrBusinessId, password });
    return response.data;
  },

  async register(businessData) {
    const response = await api.post('/auth/register', businessData);
    return response.data;
  },

  async getMe() {
    const response = await api.get('/auth/me');
    return response.data;
  },

  async updateProfile(profileData) {
    const formData = new FormData();
    formData.append('fullName', profileData.fullName || '');
    formData.append('phone', profileData.phone || '');
    formData.append('address', profileData.address || '');

    if (profileData.profilePhoto) {
      if (profileData.profilePhoto.startsWith('data:image/')) {
        const blob = dataURLtoBlob(profileData.profilePhoto);
        const ext = blob.type.split('/')[1] || 'png';
        formData.append('profilePhoto', blob, `profile-photo.${ext}`);
      } else {
        formData.append('profilePhoto', profileData.profilePhoto);
      }
    } else {
      formData.append('profilePhoto', '');
    }

    const response = await api.put('/auth/profile', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
    return response.data;
  },

  async changePassword(oldPassword, newPassword) {
    const response = await api.post('/auth/change-password', { oldPassword, newPassword });
    return response.data;
  }
};

export default authService;

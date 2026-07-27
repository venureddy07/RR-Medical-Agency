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

export const staffService = {
  async getAll() {
    const response = await api.get('/staff');
    return response.data;
  },

  async create(data) {
    const response = await api.post('/staff', data);
    return response.data;
  },

  async update(id, data) {
    const formData = new FormData();
    formData.append('staffName', data.staffName || '');
    formData.append('email', data.email || '');
    formData.append('phone', data.phone || '');
    formData.append('address', data.address || '');
    formData.append('department', data.department || '');
    formData.append('role', data.role || '');
    formData.append('secondaryRole', data.secondaryRole || '');
    formData.append('status', data.status || '');
    formData.append('staffId', data.staffId || '');

    if (data.profilePhoto) {
      if (data.profilePhoto.startsWith('data:image/')) {
        const blob = dataURLtoBlob(data.profilePhoto);
        const ext = blob.type.split('/')[1] || 'png';
        formData.append('profilePhoto', blob, `profile-photo.${ext}`);
      } else {
        formData.append('profilePhoto', data.profilePhoto);
      }
    } else {
      formData.append('profilePhoto', '');
    }

    const response = await api.put(`/staff/${id}`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
    return response.data;
  },

  async resetPassword(id, newPassword) {
    const response = await api.post(`/staff/${id}/reset-password`, { newPassword });
    return response.data;
  },

  async deactivate(id) {
    const response = await api.put(`/staff/${id}/deactivate`);
    return response.data;
  },

  async activate(id) {
    const response = await api.put(`/staff/${id}/activate`);
    return response.data;
  },

  async delete(id) {
    const response = await api.delete(`/staff/${id}`);
    return response.data;
  },

  async toggleAdminAuthority(id, enable) {
    const response = await api.put(`/staff/${id}/admin-authority`, { enable });
    return response.data;
  }
};

export default staffService;

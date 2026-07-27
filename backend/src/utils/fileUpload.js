import fs from 'fs';
import path from 'path';

/**
 * Saves a base64-encoded profile photo to the server disk and deletes the old one.
 * Returns the relative path to be saved in the database, or null if the photo is removed.
 */
export const saveProfilePhoto = (userId, profilePhoto, oldPhotoPath) => {
  // If profilePhoto hasn't changed, return as is
  if (profilePhoto === oldPhotoPath) {
    return profilePhoto;
  }

  // If photo is removed
  if (!profilePhoto) {
    if (oldPhotoPath && oldPhotoPath.startsWith('/uploads/profile-images/')) {
      const oldPath = path.join(process.cwd(), oldPhotoPath);
      if (fs.existsSync(oldPath)) {
        try {
          fs.unlinkSync(oldPath);
        } catch (err) {
          console.warn('Failed to delete old profile photo:', err.message);
        }
      }
    }
    return null;
  }

  // If a new base64 image data-url is provided
  if (profilePhoto.startsWith('data:image/')) {
    const mimeMatch = profilePhoto.match(/^data:image\/(\w+);base64,/);
    if (!mimeMatch) {
      throw new Error('Invalid image format structure.');
    }

    const ext = mimeMatch[1].toLowerCase();
    const allowed = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
    if (!allowed.includes(ext)) {
      throw new Error('Unsupported image format. Allowed: JPG, JPEG, PNG, WEBP, GIF.');
    }

    const base64Data = profilePhoto.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');

    // 5MB Limit Check
    if (buffer.length > 5 * 1024 * 1024) {
      throw new Error('Image size exceeds 5 MB limit.');
    }

    const dir = path.join(process.cwd(), 'uploads/profile-images');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // Delete old profile picture if replacing
    if (oldPhotoPath && oldPhotoPath.startsWith('/uploads/profile-images/')) {
      const oldPath = path.join(process.cwd(), oldPhotoPath);
      if (fs.existsSync(oldPath)) {
        try {
          fs.unlinkSync(oldPath);
        } catch (err) {
          console.warn('Failed to delete old profile photo during replace:', err.message);
        }
      }
    }

    const fileName = `${Date.now()}-${userId}.${ext}`;
    const filePath = path.join(dir, fileName);
    fs.writeFileSync(filePath, buffer);

    return `/uploads/profile-images/${fileName}`;
  }

  // Otherwise, return the string path as is
  return profilePhoto;
};

/**
 * Handles profile photo changes. Supports multipart/form-data upload (Multer)
 * and falls back to Base64 processing if needed.
 */
export const processProfilePhotoUpload = (req, oldPhotoPath) => {
  // 1. Check if Multer populated req.file
  if (req.file) {
    // Delete old file
    if (oldPhotoPath && oldPhotoPath.startsWith('/uploads/profile-images/')) {
      const oldPath = path.join(process.cwd(), oldPhotoPath);
      if (fs.existsSync(oldPath)) {
        try {
          fs.unlinkSync(oldPath);
        } catch (err) {
          console.warn('Failed to delete old profile photo:', err.message);
        }
      }
    }
    // Return relative path
    return `/uploads/profile-images/${req.file.filename}`;
  }

  // 2. Check if user sent an explicit request to remove the photo
  const profilePhotoValue = req.body.profilePhoto;
  if (profilePhotoValue === '' || profilePhotoValue === 'null' || profilePhotoValue === null) {
    if (oldPhotoPath && oldPhotoPath.startsWith('/uploads/profile-images/')) {
      const oldPath = path.join(process.cwd(), oldPhotoPath);
      if (fs.existsSync(oldPath)) {
        try {
          fs.unlinkSync(oldPath);
        } catch (err) {
          console.warn('Failed to delete old profile photo:', err.message);
        }
      }
    }
    return null;
  }

  // 3. Fallback: Check if user sent a base64 string
  if (typeof profilePhotoValue === 'string' && profilePhotoValue.startsWith('data:image/')) {
    return saveProfilePhoto(req.user?.user_id || 'temp', profilePhotoValue, oldPhotoPath);
  }

  // Otherwise, no change, return old path
  return oldPhotoPath;
};

export default saveProfilePhoto;

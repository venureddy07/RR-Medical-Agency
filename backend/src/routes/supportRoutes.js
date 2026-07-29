import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import {
  createTicket,
  getTickets,
  getTicketById,
  addMessage,
  updateTicketStatus,
  assignTicket,
  getSupportDashboardStats,
  exportTicketsCSV
} from '../controllers/supportController.js';
import protect from '../middleware/authMiddleware.js';
import authorize from '../middleware/roleMiddleware.js';

const router = express.Router();

// Configure storage for file uploads
const uploadDir = 'uploads/support';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

// File filter (Max 10MB, formats: JPG, JPEG, PNG, PDF)
const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid format: Only JPG, JPEG, PNG, and PDF are allowed.'), false);
  }
};

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB
  },
  fileFilter: fileFilter
});

// Apply authentication protector
router.use(protect);

// Routes
router.post('/tickets', upload.single('attachment'), createTicket);
router.get('/tickets', getTickets);
router.get('/tickets/export', authorize('SUPER_ADMIN', 'ADMIN'), exportTicketsCSV);
router.get('/tickets/:id', getTicketById);
router.post('/messages', upload.single('attachment'), addMessage);
router.put('/tickets/:id/status', updateTicketStatus);
router.put('/tickets/:id/assign', authorize('SUPER_ADMIN', 'ADMIN'), assignTicket);
router.get('/stats', getSupportDashboardStats);

export default router;

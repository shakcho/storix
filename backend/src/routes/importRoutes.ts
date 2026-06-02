import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { importController } from '../controllers/importController';

const router = Router();

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const PDF_MIME = 'application/pdf';

// Memory storage so the parser can read the buffer directly. Restricted to DOCX/PDF;
// some browsers send application/octet-stream for .docx, so we also accept by extension.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowed =
      file.mimetype === DOCX_MIME ||
      file.mimetype === PDF_MIME ||
      ext === '.docx' ||
      ext === '.pdf';
    if (allowed) {
      cb(null, true);
    } else {
      cb(new Error('Only .docx and .pdf files are supported'));
    }
  },
});

router.post('/parse', upload.single('file'), importController.parseImport);

export default router;

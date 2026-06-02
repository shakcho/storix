import { Response, NextFunction } from 'express';
import path from 'path';
import { AuthenticatedRequest } from '../middleware/auth';
import { logger } from '../utils/logger';
import { parseManuscript, ImportFormat } from '../services/importService';

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const PDF_MIME = 'application/pdf';

function detectFormat(file: Express.Multer.File): ImportFormat | null {
  const ext = path.extname(file.originalname).toLowerCase();
  if (file.mimetype === DOCX_MIME || ext === '.docx') return 'docx';
  if (file.mimetype === PDF_MIME || ext === '.pdf') return 'pdf';
  return null;
}

export const importController = {
  // Parse an uploaded DOCX/PDF into chapters. Stateless — performs no DB writes; the client
  // previews/edits the result and commits via the existing project/chapter create endpoints.
  parseImport: async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const file = req.file;
      if (!file || !file.buffer || file.size === 0) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      const format = detectFormat(file);
      if (!format) {
        return res
          .status(400)
          .json({ error: 'Unsupported file type. Please upload a .docx or .pdf file.' });
      }

      const fallbackTitle =
        path.basename(file.originalname, path.extname(file.originalname)).trim() || 'Untitled';
      // `split=false` (sent as a multipart text field) keeps the document as one chapter.
      const split = req.body?.split !== 'false';
      const result = await parseManuscript(file.buffer, format, fallbackTitle, split);

      if (!result.chapters.length) {
        return res.status(400).json({ error: 'No readable content found in the file.' });
      }

      res.json({ ...result, suggestedTitle: fallbackTitle });
    } catch (error) {
      logger.error('Import parse error:', error);
      next(error);
    }
  },
};

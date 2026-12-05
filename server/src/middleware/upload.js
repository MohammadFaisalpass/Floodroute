import multer from 'multer';

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB (matches the Storage bucket limit)
export const ALLOWED_PHOTO_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

class UploadError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const upload = multer({
  storage: multer.memoryStorage(), // nothing is written to disk; no client-supplied paths exist
  limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 10, fieldSize: 10 * 1024 },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_PHOTO_TYPES[file.mimetype]) {
      return cb(new UploadError(400, 'invalid_file_type', 'Photo must be a JPEG, PNG or WebP image.'));
    }
    return cb(null, true);
  },
});

/** Detect the real image type from magic bytes (the declared MIME type can be spoofed). */
export function detectImageType(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return 'image/png';
  }
  if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

/** Parses an optional single "photo" file from multipart/form-data. JSON requests pass through. */
export function uploadPhoto(req, res, next) {
  upload.single('photo')(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          error: 'file_too_large',
          message: `Photo must be ${MAX_PHOTO_BYTES / (1024 * 1024)} MB or smaller.`,
        });
      }
      if (err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT') {
        return res.status(400).json({
          error: 'invalid_upload',
          message: 'Send at most one file, in the "photo" field.',
        });
      }
      return res.status(400).json({ error: 'invalid_upload', message: 'The upload could not be read.' });
    }

    if (err instanceof UploadError) {
      return res.status(err.status).json({ error: err.code, message: err.message });
    }
    return next(err);
  });
}

/** Rejects files whose bytes do not match an allowed image type or the declared MIME type. */
export function verifyImageSignature(req, res, next) {
  if (!req.file) return next();
  const detected = detectImageType(req.file.buffer);
  if (!detected || detected !== req.file.mimetype) {
    return res.status(400).json({
      error: 'invalid_file_content',
      message: 'The uploaded file is not a valid JPEG, PNG or WebP image.',
    });
  }
  return next();
}

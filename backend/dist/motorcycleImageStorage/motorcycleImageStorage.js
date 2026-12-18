import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
const ALLOWED_MIME_TYPES = new Set([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
]);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
export function validateImageBufferSignature(buffer) {
    if (buffer.length < 12)
        return false;
    // JPEG: FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff)
        return true;
    // PNG: 89 50 4E 47
    if (buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47) {
        return true;
    }
    // WEBP: RIFF....WEBP
    if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP') {
        return true;
    }
    return false;
}
export class MotorcycleImageStorage {
    uploadDir;
    middleware;
    constructor(uploadDir) {
        this.uploadDir = uploadDir;
        fs.mkdirSync(this.uploadDir, { recursive: true });
        const storage = multer.diskStorage({
            destination: (_req, _file, cb) => cb(null, this.uploadDir),
            filename: (_req, file, cb) => {
                const ext = path.extname(file.originalname).toLowerCase();
                const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '.jpg';
                cb(null, `moto-${crypto.randomUUID()}${safeExt}`);
            },
        });
        this.middleware = multer({
            storage,
            limits: { fileSize: 6 * 1024 * 1024 },
            fileFilter: (_req, file, cb) => {
                if (ALLOWED_MIME_TYPES.has(file.mimetype.toLowerCase())) {
                    cb(null, true);
                }
                else {
                    cb(new Error('Only JPEG, PNG, and WEBP images are allowed'));
                }
            },
        });
    }
    verifyUploadedFile(filePath) {
        try {
            const fd = fs.openSync(filePath, 'r');
            const header = Buffer.alloc(16);
            fs.readSync(fd, header, 0, 16, 0);
            fs.closeSync(fd);
            const valid = validateImageBufferSignature(header);
            if (!valid) {
                fs.unlinkSync(filePath);
            }
            return valid;
        }
        catch {
            return false;
        }
    }
    deleteStoredPhoto(photoUrl) {
        if (!photoUrl || !photoUrl.startsWith('/uploads/'))
            return;
        const filename = path.basename(photoUrl);
        const fullPath = path.join(this.uploadDir, filename);
        if (fs.existsSync(fullPath)) {
            try {
                fs.unlinkSync(fullPath);
            }
            catch {
                // Non-fatal cleanup error
            }
        }
    }
}
//# sourceMappingURL=motorcycleImageStorage.js.map
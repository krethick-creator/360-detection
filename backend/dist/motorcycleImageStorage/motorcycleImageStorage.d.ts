import multer from 'multer';
export declare function validateImageBufferSignature(buffer: Buffer): boolean;
export declare class MotorcycleImageStorage {
    private readonly uploadDir;
    readonly middleware: multer.Multer;
    constructor(uploadDir: string);
    verifyUploadedFile(filePath: string): boolean;
    deleteStoredPhoto(photoUrl: string | null): void;
}
//# sourceMappingURL=motorcycleImageStorage.d.ts.map
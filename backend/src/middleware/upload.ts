import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import multer from "multer";
import { env } from "../config/env";
import { ApiError } from "../utils/apiError";

/** Absolute upload directory; every stored file lives directly inside it. */
export const UPLOAD_DIR = path.resolve(process.cwd(), env.uploadDir);

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const EXTENSION_BY_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
  "text/plain": ".txt",
};

const MAX_FILES_PER_REQUEST = 5;

export function isAllowedUpload(mimeType: string): boolean {
  return env.allowedUploadMimeTypes.includes(mimeType);
}

/** Server-generated filename: never trust the client's original name on disk. */
export function buildStoredName(originalName: string, mimeType: string): string {
  const fallbackExtension = path
    .extname(originalName)
    .toLowerCase()
    .replace(/[^.a-z0-9]/g, "");
  return `${crypto.randomUUID()}${EXTENSION_BY_MIME[mimeType] ?? fallbackExtension}`;
}

/** Resolves a stored path and refuses anything escaping the upload directory. */
export function resolveStoredPath(storedName: string): string | null {
  const resolved = path.resolve(UPLOAD_DIR, path.basename(storedName));
  return resolved.startsWith(UPLOAD_DIR + path.sep) ? resolved : null;
}

export function removeUploadedFiles(files: Express.Multer.File[] | undefined): void {
  for (const file of files ?? []) {
    try {
      fs.rmSync(file.path, { force: true });
    } catch {
      // Best-effort cleanup; a leftover file never grants access by itself.
    }
  }
}

const uploader = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, UPLOAD_DIR),
    filename: (_req, file, callback) =>
      callback(null, buildStoredName(file.originalname, file.mimetype)),
  }),
  limits: {
    fileSize: env.maxUploadSizeBytes,
    files: MAX_FILES_PER_REQUEST,
  },
  fileFilter: (_req, file, callback) => {
    if (!isAllowedUpload(file.mimetype)) {
      callback(
        new ApiError(
          400,
          "UNSUPPORTED_FILE_TYPE",
          `Unsupported file type. Allowed types: ${env.allowedUploadMimeTypes.join(", ")}`,
        ),
      );
      return;
    }
    callback(null, true);
  },
}).array("files", MAX_FILES_PER_REQUEST);

/**
 * Runs multer and converts its failures into API errors. Any file already
 * written before a failure is removed so rejected uploads leave no orphans.
 */
export const uploadAttachments: RequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  uploader(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }

    removeUploadedFiles(req.files as Express.Multer.File[] | undefined);

    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        next(
          new ApiError(
            413,
            "FILE_TOO_LARGE",
            `Each file must be at most ${Math.round(env.maxUploadSizeBytes / 1024 / 1024)} MB`,
          ),
        );
        return;
      }
      if (error.code === "LIMIT_FILE_COUNT" || error.code === "LIMIT_UNEXPECTED_FILE") {
        next(new ApiError(400, "TOO_MANY_FILES", `Upload at most ${MAX_FILES_PER_REQUEST} files`));
        return;
      }
    }

    next(error);
  });
};

const AVATAR_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

const avatarUploader = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, UPLOAD_DIR),
    filename: (_req, file, callback) =>
      callback(null, buildStoredName(file.originalname, file.mimetype)),
  }),
  limits: { fileSize: env.maxUploadSizeBytes, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!AVATAR_MIME_TYPES.includes(file.mimetype)) {
      callback(
        new ApiError(400, "UNSUPPORTED_FILE_TYPE", "Profile photos must be JPG, PNG or WebP images"),
      );
      return;
    }
    callback(null, true);
  },
}).single("avatar");

/** Single-image upload for the authenticated user's profile photo. */
export const uploadAvatar: RequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  avatarUploader(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }

    if (req.file) removeUploadedFiles([req.file]);

    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      next(
        new ApiError(
          413,
          "FILE_TOO_LARGE",
          `The image must be at most ${Math.round(env.maxUploadSizeBytes / 1024 / 1024)} MB`,
        ),
      );
      return;
    }

    next(error);
  });
};

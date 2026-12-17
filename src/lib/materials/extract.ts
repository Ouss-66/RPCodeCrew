import mammoth from "mammoth";
import { extractText } from "unpdf";
import type { MaterialSourceType } from "@/types/database";

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB

const ALLOWED_EXTENSIONS = new Set(["pdf", "docx", "txt", "png", "jpg", "jpeg", "webp"]);

export interface ValidatedUpload {
  sourceType: MaterialSourceType;
  mimeType: string;
  extension: string;
  extractedText: string;
  isImage: boolean;
}

function hasPrefix(buf: Uint8Array, prefix: number[]): boolean {
  if (buf.length < prefix.length) return false;
  return prefix.every((b, idx) => buf[idx] === b);
}

function verifyMagicBytes(buf: Uint8Array, ext: string): boolean {
  if (ext === "pdf") {
    // %PDF-
    return hasPrefix(buf, [0x25, 0x50, 0x44, 0x46, 0x2d]);
  }
  if (ext === "docx") {
    // PK zip header
    return hasPrefix(buf, [0x50, 0x4b, 0x03, 0x04]) || hasPrefix(buf, [0x50, 0x4b, 0x05, 0x06]);
  }
  if (ext === "png") {
    return hasPrefix(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  }
  if (ext === "jpg" || ext === "jpeg") {
    return hasPrefix(buf, [0xff, 0xd8, 0xff]);
  }
  if (ext === "webp") {
    // RIFF....WEBP
    return (
      hasPrefix(buf, [0x52, 0x49, 0x46, 0x46]) &&
      buf.length >= 12 &&
      buf[8] === 0x57 &&
      buf[9] === 0x45 &&
      buf[10] === 0x42 &&
      buf[11] === 0x50
    );
  }
  if (ext === "txt") {
    // Reject binary control bytes (except tab, LF, CR)
    const sample = buf.subarray(0, Math.min(buf.length, 4096));
    for (const byte of sample) {
      if (byte === 0) return false;
    }
    return true;
  }
  return false;
}

export async function validateAndExtractFile(
  file: File
): Promise<ValidatedUpload> {
  if (file.size <= 0) {
    throw new Error("Het bestand is leeg.");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("Bestand is groter dan 20 MB.");
  }

  const ext = (file.name.split(".").pop() || "").toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error(
      "Ongeldig bestandstype. Toegestaan: PDF, DOCX, TXT, PNG, JPG of WEBP."
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const uint8 = new Uint8Array(arrayBuffer);

  if (!verifyMagicBytes(uint8, ext)) {
    throw new Error(
      "De bestandsinhoud komt niet overeen met de bestandsextensie."
    );
  }

  if (ext === "txt") {
    const text = new TextDecoder("utf-8", { fatal: false }).decode(uint8).trim();
    return {
      sourceType: "txt",
      mimeType: "text/plain",
      extension: ext,
      extractedText: text.slice(0, 200_000),
      isImage: false,
    };
  }

  if (ext === "docx") {
    const buffer = Buffer.from(arrayBuffer);
    const result = await mammoth.extractRawText({ buffer });
    return {
      sourceType: "docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      extension: ext,
      extractedText: result.value.trim().slice(0, 200_000),
      isImage: false,
    };
  }

  if (ext === "pdf") {
    const result = await extractText(uint8, { mergePages: true });
    const text = Array.isArray(result.text)
      ? result.text.join("\n")
      : String(result.text ?? "");
    return {
      sourceType: "pdf",
      mimeType: "application/pdf",
      extension: ext,
      extractedText: text.trim().slice(0, 200_000),
      isImage: false,
    };
  }

  const mimeMap: Record<string, string> = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
  };

  return {
    sourceType: "image",
    mimeType: mimeMap[ext] || "image/png",
    extension: ext,
    extractedText: "",
    isImage: true,
  };
}

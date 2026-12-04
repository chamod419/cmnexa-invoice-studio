import "server-only";

import { z } from "zod";

const maxLogoBytes = 1024 * 1024;

function isSupportedLogo(logo: string) {
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(logo);

  if (!match || match[2].length % 4 !== 0) return false;

  const bytes = Buffer.from(match[2], "base64");
  if (!bytes.length || bytes.length > maxLogoBytes) return false;

  if (match[1] === "png") {
    return bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a";
  }

  if (match[1] === "jpeg") {
    return bytes.subarray(0, 3).toString("hex") === "ffd8ff";
  }

  return (
    bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
    bytes.subarray(8, 12).toString("ascii") === "WEBP"
  );
}

export const logoInput = z
  .string()
  .max(Math.ceil(maxLogoBytes / 3) * 4 + 32)
  .refine(isSupportedLogo)
  .nullable();

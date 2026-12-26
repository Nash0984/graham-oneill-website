// SPDX-FileCopyrightText: 2026 Applied Policy Systems LLC
// SPDX-License-Identifier: LicenseRef-Proprietary

/**
 * @file Defines the reference data manifest: the archive that holds the large reference files in bucket storage and the SHA-256 and size of every file in it. Reads and checks the manifest text.
 * @module reference_data_storage/reference_manifest
 * @remarks
 * Data handled: file paths, sizes and SHA-256 digests of the reference files; no personal data.
 * Access: none - pure definition; callers decide who may start a download.
 */
import { z } from "zod";
import { DomainError } from "../domain/errors.js";

/** The folders that hold reference data, from the repository root. The manifest lists the files under these folders and no others. */
export const REFERENCE_DATA_ROOTS = [
  "analysis",
  "research",
  "settings/screening",
  "settings/sources",
] as const;

const Sha256 = z
  .string()
  .regex(/^[0-9a-f]{64}$/, "Write 64 lower case hex characters");

const ReferencePath = z
  .string()
  .min(1)
  .refine(
    (p) =>
      !p.includes("\\") &&
      !p.startsWith("/") &&
      p
        .split("/")
        .every((part) => part !== "" && part !== "." && part !== ".."),
    "Write a path from the repository root, with no .. and no leading slash",
  )
  .refine(
    (p) => REFERENCE_DATA_ROOTS.some((root) => p.startsWith(`${root}/`)),
    "The path is outside the reference data folders",
  );

/** Orders paths the same way everywhere (UTF-16 code units), so the manifest file stays stable and a diff of it is short. */
export function comparePaths(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export const ReferenceManifestSchema = z
  .object({
    /** The archive object in the bucket and the size and digest it must have. */
    archive: z.object({
      objectKey: z.string().min(1),
      bytes: z.number().int().positive(),
      sha256: Sha256,
    }),
    /** Every file the archive holds, sorted by path. */
    files: z
      .array(
        z.object({
          path: ReferencePath,
          bytes: z.number().int().nonnegative(),
          sha256: Sha256,
        }),
      )
      .min(1),
  })
  .superRefine((manifest, ctx) => {
    const paths = manifest.files.map((f) => f.path);
    for (let i = 1; i < paths.length; i++) {
      const order = comparePaths(paths[i - 1], paths[i]);
      if (order >= 0) {
        ctx.addIssue({
          code: "custom",
          path: ["files", i, "path"],
          message:
            order === 0
              ? `${paths[i]} is listed twice`
              : `${paths[i]} is out of order; sort the files by path`,
        });
        return;
      }
    }
  });

export type ReferenceManifest = z.infer<typeof ReferenceManifestSchema>;

/** Reads the manifest text. A manifest that does not parse or does not match the schema stops the server: the files it guards cannot be trusted. */
export function parseReferenceManifest(text: string): ReferenceManifest {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new DomainError(
      "reference_manifest_invalid",
      "The reference data manifest is not valid JSON. Rebuild it with npm run reference:manifest.",
      500,
    );
  }
  const parsed = ReferenceManifestSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new DomainError(
      "reference_manifest_invalid",
      `The reference data manifest is not valid: ${issue?.path.join(".") ?? ""} ${issue?.message ?? ""}. Rebuild it with npm run reference:manifest.`,
      500,
    );
  }
  return parsed.data;
}

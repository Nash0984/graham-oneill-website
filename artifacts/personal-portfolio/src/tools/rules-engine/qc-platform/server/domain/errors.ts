// SPDX-FileCopyrightText: 2026 Applied Policy Systems LLC
// SPDX-License-Identifier: LicenseRef-Proprietary

/**
 * @file Defines DomainError, the error type that carries a code, message and HTTP status for expected failures.
 * @module domain/errors
 * @remarks
 * Data handled: none.
 * Access: none - pure definition.
 */
export class DomainError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
    public extra?: unknown,
  ) {
    super(message);
  }
}

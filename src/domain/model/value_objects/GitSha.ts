/**
 * GitSha value object.
 *
 * Immutable SHA-1 hash of a git commit. Enforces 40-character hex format.
 */

export class GitSha {
  private readonly _value: string;

  constructor(value: string) {
    const v = value.trim();
    if (!v) {
      throw new Error("GitSha must not be empty");
    }
    if (v.length !== 40) {
      throw new Error(`GitSha must be exactly 40 characters, got ${v.length}`);
    }
    if (!/^[0-9a-fA-F]{40}$/.test(v)) {
      throw new Error(`GitSha must be a valid hex string: ${v}`);
    }
    this._value = v;
  }

  get value(): string {
    return this._value;
  }

  short(length = 7): string {
    return this._value.substring(0, length);
  }

  equals(other: GitSha): boolean {
    return this._value === other._value;
  }

  toString(): string {
    return this._value;
  }
}

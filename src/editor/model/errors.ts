export type CommandErrorCode =
  | "NOT_FOUND"
  | "LOCKED"
  | "OVERLAP"
  | "INCOMPATIBLE"
  | "OUT_OF_RANGE"
  | "INVALID_ARGUMENT"
  | "INVALID_PROJECT";

/** Thrown by every command on an invalid operation; the input project is never modified. */
export class CommandError extends Error {
  readonly code: CommandErrorCode;

  constructor(code: CommandErrorCode, message: string) {
    super(message);
    this.name = "CommandError";
    this.code = code;
  }
}

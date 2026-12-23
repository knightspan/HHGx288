/** A problem the person can fix. Its message is shown to them as written. */
export class UserError extends Error {
  constructor(message: string, readonly field?: string) { super(message); this.name = "UserError"; }
}
/** Missing and forbidden look the same from outside, so a guessed URL reveals nothing. */
export class NotAllowed extends Error { constructor() { super("Not found"); this.name = "NotAllowed"; } }

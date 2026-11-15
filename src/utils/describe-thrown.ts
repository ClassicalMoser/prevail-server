/**
 * The text a log line carries for a thrown value.
 *
 * `LoggerPort` takes a string, and a value caught from rules or a socket may
 * be anything. An `Error` gives its stack, so the line says where it was
 * thrown; anything else gives its string form.
 *
 * @param error - Whatever was thrown.
 * @returns The stack of an `Error`, or the string form of anything else.
 */
const describeThrown = (error: unknown): string => {
  // A stack names the rules or server frame that failed, which is what a reader
  // of the log needs to find the bug; the message alone often does not.
  if (error instanceof Error) {
    const stack = error.stack ?? error.message;
    return stack;
  }
  const text = String(error);
  return text;
};

export { describeThrown };

/** Thrown by FoodSource.load(). `errors` holds user-readable messages. */
export class SourceError extends Error {
  /** @param {string | string[]} errors */
  constructor(errors) {
    const list = Array.isArray(errors) ? errors : [errors];
    super(list[0]);
    this.name = 'SourceError';
    this.errors = list;
  }
}

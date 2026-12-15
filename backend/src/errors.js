export class Problem extends Error {
  constructor(status, type, title, detail, errors) {
    super(detail);
    this.body = { type: `/problems/${type}`, title, status, detail };
    if (errors) this.body.errors = errors;
  }
}

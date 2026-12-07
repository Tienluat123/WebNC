/** An unexpected dependency failure is not a valid plan or a business-rule violation. */
export class ValidatorDependencyError extends Error {
  /** @param {'group' | 'places' | 'travel' | 'weather' | 'cost'} dependency */
  constructor(dependency) {
    super('Plan validation could not be completed.');
    this.code = 'VALIDATION_UNAVAILABLE';
    this.dependency = dependency;
  }
}

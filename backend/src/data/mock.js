import { createDataReader } from './reader.js';
import { createMockDataset } from './mock/dataset.js';

/** @returns {import('../contracts/types.ts').DataReader} */
export function createMockDataReader() {
  return createDataReader(createMockDataset());
}

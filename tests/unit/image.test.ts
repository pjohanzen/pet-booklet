import { describe, expect, it } from 'vitest';
import { fitWithin } from '../../src/lib/image';

describe('photo size', () => {
  it('shrinks the longest side to the limit and never enlarges', () => {
    expect(fitWithin(4032, 3024, 512)).toEqual({ width: 512, height: 384 });
    expect(fitWithin(3024, 4032, 512)).toEqual({ width: 384, height: 512 });
    expect(fitWithin(300, 200, 512)).toEqual({ width: 300, height: 200 });
    expect(fitWithin(10000, 1, 512)).toEqual({ width: 512, height: 1 });
  });
});

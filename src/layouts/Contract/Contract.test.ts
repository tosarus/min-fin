import { describe, expect, it, vi } from 'vitest';
import { Contract, withCalculatedAmount } from './Contract';

// avoids a loading cycle: the utils import parseTags from this module
vi.mock('../utils', () => ({}));

const contract = (amount: string, detail = '') => ({ amount, detail }) as Contract;

describe('withCalculatedAmount', () => {
  it('calculates the amount and keeps the formula in empty details', () => {
    expect(withCalculatedAmount(contract('100+20'))).toEqual(contract('$120.00', '$100.00 + $20.00'));
  });

  it('keeps details that were already filled', () => {
    expect(withCalculatedAmount(contract('100+20', 'Two parts'))).toEqual(contract('$120.00', 'Two parts'));
  });

  it('leaves details empty for a plain amount', () => {
    expect(withCalculatedAmount(contract('1,200'))).toEqual(contract('$1,200.00'));
  });

  it('never replaces an unfinished amount', () => {
    expect(withCalculatedAmount(contract('5+6+'))).toEqual(contract('5+6+'));
  });
});

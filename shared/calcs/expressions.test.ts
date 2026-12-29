import { describe, expect, it } from 'vitest';
import { calculateAmount, rpn } from './expressions';

const calc = (expression: string) => rpn.eval(rpn.parse(expression));
const print = (expression: string) => rpn.stringify(rpn.parse(expression));

// Scope: + - * / and parentheses, plus printing the expression back. Nothing more.
describe('amount calculator', () => {
  it.each([
    ['5', '$5.00'],
    ['.5', '$0.50'],
    ['$5', '$5.00'],
    ['-5', '-$5.00'],
    ['100+20', '$120.00'],
    ['$100+$20', '$120.00'],
    ['100 - 20', '$80.00'],
    ['100-20', '$80.00'],
    ['(50+50)-20', '$80.00'],
    ['1,200', '$1,200.00'],
    ['1,200+50', '$1,250.00'],
    ['$1,200.50 + 50', '$1,250.50'],
    ['12.99*3', '$38.97'],
    ['3*12.99', '$38.97'],
    ['3x12.99', '$38.97'],
    ['3 X $1,200', '$3,600.00'],
    ['3×(1+2)', '$9.00'],
    ['10/3', '$3.33'],
    ['-5+10', '$5.00'],
    ['0.1+0.2', '$0.30'],
    ['4.35*100', '$435.00'],
    ['21,000,000.01+0.02', '$21,000,000.03'],
    ['2+3*4', '$14.00'],
    ['(2+3)*4', '$20.00'],
    ['10 - 3 - 2', '$5.00'],
    ['10 - (3 - 2)', '$9.00'],
    ['100/4/5', '$5.00'],
    ['100/(4*5)', '$5.00'],
  ])('evaluates %s', (expression, expected) => {
    expect(calc(expression)).toBe(expected);
  });

  it.each([
    ['$1,234,567.89', '$1,234,567.89'],
    ['-$1,200.50', '-$1,200.50'],
    ['$1,200.50+$1,000.00', '$2,200.50'],
    ['$1,200.50-$1,000.00', '$200.50'],
    ['3*$1,200.50', '$3,601.50'],
    ['$1,200.50/2', '$600.25'],
    ['($1,000.00+$200.00)*2-$1,400', '$1,000.00'],
    ['-$1,200.50 + 1,000', '-$200.50'],
  ])('accepts formatted currency anywhere: %s', (expression, expected) => {
    expect(calc(expression)).toBe(expected);
  });

  it('accepts any mix of plain and formatted numbers', () => {
    const styles = ['1200', '$1200', '1,200', '$1,200'];
    for (const x of styles) {
      for (const y of styles) {
        expect(calc(`${x}+${y}`)).toBe('$2,400.00');
        expect(calc(`${x}-${y}`)).toBe('$0.00');
        expect(calc(`${x}*${y}`)).toBe('$1,440,000.00');
        expect(calc(`${x}/${y}`)).toBe('$1.00');
      }
    }
    expect(calc('(1200 + $1200) - 1,200 + $1,200.00')).toBe('$2,400.00');
  });

  it.each([
    '',
    '  ',
    'abc',
    '5 5',
    '100+',
    '*5',
    'x5',
    '5xx5',
    'box',
    '()',
    '(5',
    '5)',
    '2(3)',
    '5 5+',
    '-',
    '10%',
    '10/0',
    '0/0',
    '1.2.3',
    '1,20',
    '.',
    '$',
  ])('rejects "%s"', (expression) => {
    expect(() => calc(expression)).toThrow();
  });

  it.each([
    ['5', '$5.00'],
    ['100+20', '$100.00 + $20.00'],
    ['12.99*3', '$12.99 * $3.00'],
    ['12.99x3', '$12.99 * $3.00'],
    ['(2+3)*4', '($2.00 + $3.00) * $4.00'],
    ['(50+50) - 20', '$50.00 + $50.00 - $20.00'],
    ['10 - (3 - 2)', '$10.00 - ($3.00 - $2.00)'],
    ['100/(4*5)', '$100.00 / ($4.00 * $5.00)'],
  ])('prints %s with only the needed parentheses', (expression, expected) => {
    expect(print(expression)).toBe(expected);
  });

  it.each(['100+20', '1000+200', '12.99*3', '-5+10', '(2+3)*4', '10 - (3 - 2)', '100/(4*5)'])(
    'gets the same result from its printed form: %s',
    (expression) => {
      expect(calc(print(expression))).toBe(calc(expression));
    }
  );
});

describe('calculateAmount', () => {
  it.each([
    ['0', '$0.00'],
    ['12.5', '$12.50'],
    ['-$5.00', '-$5.00'],
    ['$-300', '-$300.00'],
    ['$-1,200.50', '-$1,200.50'],
    ['$1,200', '$1,200.00'],
  ])('formats the plain amount %s', (text, amount) => {
    expect(calculateAmount(text)).toEqual({ amount });
  });

  it('calculates with an amount that has the sign after the $', () => {
    expect(calculateAmount('5+$-3')).toEqual({ amount: '$2.00', formula: '$5.00 + -$3.00' });
  });

  it('returns the formula with the result', () => {
    expect(calculateAmount('1,200+50')).toEqual({ amount: '$1,250.00', formula: '$1,200.00 + $50.00' });
  });

  it.each(['', ' ', '5+6+', '(5+6', 'abc', '10/0', '1.2.3', '$-', '-$-5', '5$-3', '5 $-3'])(
    'has no result for "%s"',
    (text) => {
      expect(calculateAmount(text)).toBeUndefined();
    }
  );
});

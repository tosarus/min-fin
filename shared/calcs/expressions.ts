import currency from 'currency.js';

const operators: {
  [operator: string]:
    | {
        func: (x: currency, y: currency) => currency;
        priority: number;
      }
    | undefined;
} = {
  '+': {
    func: (x, y) => x.add(y),
    priority: 1,
  },
  '-': {
    func: (x, y) => x.subtract(y),
    priority: 1,
  },
  '*': {
    func: (x, y) => x.multiply(y),
    priority: 2,
  },
  '/': {
    func: (x, y) => x.divide(y),
    priority: 2,
  },
};

// digits with optional $, thousands separators and decimals: 5, .5, $1,200.50
const isNumber = (part: string) => /^\$?(\d{1,3}(,\d{3})+|\d+)?(\.\d*)?$/.test(part) && /\d/.test(part);

/**
 * Splits the expression into plain numbers, operators and parentheses, and checks their order.
 */
function tokenize(input: string): string[] {
  const expression = input.replace(/[x×]/gi, '*'); // 3x12.99 is the same as 3*12.99
  const parts = expression.match(/\$-(?=[\d.])|[$\d.,]+|[-+*/()]|\s+/g);
  if (!parts || parts.join('') !== expression) {
    throw new Error("couldn't parse expression");
  }

  const tokens: string[] = [];
  let afterValue = false; // the previous token was a number or a closing parenthesis
  let sign = '';

  for (const part of parts.map((p) => p.trim()).filter((p) => !!p)) {
    if (isNumber(part) && !afterValue) {
      tokens.push(sign + part.replace(/[$,]/g, ''));
      sign = '';
      afterValue = true;
    } else if ((part === '-' || part === '$-') && !afterValue && !sign) {
      // $-300 is the same as -$300
      sign = '-';
    } else if (!sign && (part === '(' ? !afterValue : afterValue && (part === ')' || operators[part]))) {
      tokens.push(part);
      afterValue = part === ')';
    } else {
      throw new Error(`unexpected "${part}"`);
    }
  }

  if (!afterValue) {
    throw new Error('incomplete expression');
  }
  return tokens;
}

/**
 * Shunting yard algorithm: converts infix expression to postfix expression (reverse Polish notation)
 * https://github.com/poteat/shunting-yard-typescript
 */
function shuntingYard(tokens: string[]): string[] {
  const top = (stack: string[]): string => stack[stack.length - 1];

  const output = new Array<string>();
  const operatorStack = new Array<string>();

  for (const token of tokens) {
    if (operators[token] !== undefined) {
      while (
        operatorStack.length > 0 &&
        top(operatorStack) !== '(' &&
        operators[top(operatorStack)!]!.priority >= operators[token]!.priority
      ) {
        output.push(operatorStack.pop()!);
      }
      operatorStack.push(token);
    } else if (token === '(') {
      operatorStack.push(token);
    } else if (token === ')') {
      while (operatorStack.length > 0 && top(operatorStack) !== '(') {
        output.push(operatorStack.pop()!);
      }
      if (operatorStack.length > 0 && top(operatorStack) === '(') {
        operatorStack.pop();
      } else {
        throw new Error('Parentheses mismatch');
      }
    } else {
      output.push(token);
    }
  }

  // Remaining items
  while (operatorStack.length > 0) {
    const operator = top(operatorStack);
    if (operator === '(') {
      throw new Error('Parentheses mismatch');
    } else {
      output.push(operatorStack.pop()!);
    }
  }

  return output;
}

const parseExpression = (expression: string): string[] => {
  const tokens = tokenize(expression);
  return shuntingYard(tokens);
};

const evalExpression = (tokens: string[]): string => {
  const stack: currency[] = [];

  for (const token of tokens) {
    const op = operators[token];

    if (op !== undefined) {
      const right = stack.pop()!;
      const left = stack.pop()!;
      stack.push(op.func(left, right));
    } else {
      stack.push(currency(token));
    }
  }

  if (stack.length !== 1 || !Number.isFinite(stack[0].value)) {
    throw new Error('Invalid expression');
  }

  return stack[0].format();
};

const stringifyExpression = (tokens: string[]): string => {
  const stack: string[] = [];
  const result: string[] = [];

  for (const token of tokens) {
    const op = operators[token];
    if (op !== undefined) {
      let right = result.pop()!;
      const rightPriority = operators[stack.pop()!]?.priority || 100;
      if (rightPriority < op.priority || (rightPriority === op.priority && ['/', '-'].includes(token))) {
        right = `(${right})`;
      }

      let left = result.pop()!;
      const leftPriority = operators[stack.pop()!]?.priority || 100;
      if (leftPriority < op.priority) {
        left = `(${left})`;
      }

      result.push(`${left} ${token} ${right}`);
      stack.push(token);
    } else {
      result.push(currency(token).format());
      stack.push('');
    }
  }

  if (result.length === 1) {
    return result[0];
  } else {
    throw new Error('Invalid expression');
  }
};

export const rpn = {
  parse: parseExpression,
  eval: evalExpression,
  stringify: stringifyExpression,
};

export interface CalculatedAmount {
  amount: string;
  // what was calculated, only when it was more than a plain number
  formula?: string;
}

/** Calculates the text of an amount field, returns undefined for empty, unfinished or wrong text. */
export const calculateAmount = (text: string): CalculatedAmount | undefined => {
  try {
    const tokens = rpn.parse(text);
    const amount = rpn.eval(tokens);
    return tokens.length > 1 ? { amount, formula: rpn.stringify(tokens) } : { amount };
  } catch {
    return undefined;
  }
};

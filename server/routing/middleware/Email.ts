import { createParamDecorator } from '@tosarus/routing-express';

export function Email() {
  return createParamDecorator({
    required: true,
    value: (action) => (action.request as any).email,
  });
}

/** The signed-in user as Google described them, see CheckSession. */
export function SessionUser() {
  return createParamDecorator({
    required: true,
    value: (action) => (action.request as any).user,
  });
}

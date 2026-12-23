import { useReducer } from 'react';

const toggleReducer = (state: boolean, nextValue?: any) => (typeof nextValue === 'boolean' ? nextValue : !state);

export const useToggle = (initialValue: boolean) => {
  return useReducer(toggleReducer, initialValue) as [boolean, (nextValue?: any) => void];
};

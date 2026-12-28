import { createAction } from '@reduxjs/toolkit';
import { WorldUpdate } from '../../types';

/** Merges changes into the loaded data. */
export const applyWorldUpdate = createAction<WorldUpdate>('applyWorldUpdate');
/** Replaces the loaded data, so that nothing is left of what others have deleted. */
export const loadWorld = createAction<WorldUpdate | undefined>('loadWorld');

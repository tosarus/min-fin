import React from 'react';
import { Alert } from '@mui/material';

export const Error = ({ error }: { error: Error }) => <Alert severity="error">{error.message}</Alert>;

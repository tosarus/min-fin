import React from 'react';
import { useDispatch } from 'react-redux';
import { Button } from '@mui/material';
import { Actions } from '../../store';
import { EnvironmentClient } from '../../store/clients';

/** Temporary, to see which variables the host provides. The file includes secrets. */
export const EnvironmentExport = () => {
  const dispatch = useDispatch();

  const handleExport = async () => {
    try {
      const variables = await new EnvironmentClient().getVariables();
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([JSON.stringify(variables, null, 2)]));
      link.download = 'environment.json';
      link.click();
      URL.revokeObjectURL(link.href);
    } catch (error) {
      dispatch(Actions.reportError(`Exporting variables: ${error}`, 5000));
    }
  };

  return (
    <Button sx={{ mx: 2 }} onClick={handleExport}>
      Export environment variables
    </Button>
  );
};

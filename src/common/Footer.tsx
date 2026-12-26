import React from 'react';
import { Box, Link, Typography } from '@mui/material';
import { useAppInfo } from './AppInfo';

export const Footer = ({ copyname, link }: { copyname: string; link: string }) => {
  const { branch, commit, commitUrl } = useAppInfo();
  return (
    <Box sx={{ mt: 'auto', pt: 2, pb: 2 }}>
      <Typography variant="body2" color="text.secondary" align="center">
        {`© ${new Date().getFullYear()} `}
        <Link color="inherit" href={link} underline="hover">
          {copyname}
        </Link>
        {` · v${__APP_VERSION__}`}
        {commit && ' · '}
        {commitUrl ? (
          <Link color="inherit" href={commitUrl} underline="hover" target="_blank" rel="noopener">
            {commit}
          </Link>
        ) : (
          commit
        )}
        {branch && ` · ${branch}`}
      </Typography>
    </Box>
  );
};

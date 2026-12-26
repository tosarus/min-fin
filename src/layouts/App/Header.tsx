import React from 'react';
import CalculateOutlinedIcon from '@mui/icons-material/CalculateOutlined';
import { AppBar, Box, Chip, styled, Toolbar, Typography, useMediaQuery } from '@mui/material';
import { useAuth } from '../../auth';
import { AjaxBackdrop, FlexLink, LoginLogout, useAppInfo } from '../../common';
import { listSystemPages } from '../listViews';

const BrandLink = styled(FlexLink)({
  marginRight: 'auto',
});

interface HeaderProps {
  expanded: boolean;
  title: string;
}

export const Header = ({ expanded, title }: HeaderProps) => {
  const matches = useMediaQuery('(min-width:600px)');
  const { isAuthenticated, isReady } = useAuth();
  const { environment } = useAppInfo();
  const hoverStyle = {
    '&:hover': {
      bgcolor: 'rgb(0,0,0,0.06)',
    },
  };
  const systemPages = listSystemPages(isAuthenticated);

  return (
    <AppBar position="fixed" sx={environment ? { bgcolor: '#B45309' } : undefined}>
      <AjaxBackdrop />
      <Toolbar disableGutters sx={{ alignItems: 'stretch' }}>
        <BrandLink href="/" noActive>
          <CalculateOutlinedIcon sx={{ color: 'white', px: 1, width: 48, boxSizing: 'content-box' }} />
          {expanded && (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: 196 }}>
              <Typography color="white" variant="h5">
                {title}
              </Typography>
              {environment && (
                <Chip label={environment} size="small" sx={{ mr: 2, bgcolor: 'white', color: '#B45309', fontWeight: 700 }} />
              )}
            </Box>
          )}
        </BrandLink>
        {matches &&
          systemPages.map(({ link, route, name }, i) => (
            <FlexLink key={i} href={link} route={route}>
              <Typography color="primary" variant="button" sx={{ px: 4, color: 'inherit' }}>
                {name}
              </Typography>
            </FlexLink>
          ))}
        {isReady && <LoginLogout sx={{ px: 4, color: 'inherit', ...hoverStyle }} />}
      </Toolbar>
    </AppBar>
  );
};

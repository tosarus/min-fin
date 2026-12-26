import React from 'react';
import { Avatar, Tooltip } from 'antd';
import { useSelector } from 'react-redux';
import { Selectors } from '../store';
import { colors } from '../theme';

const getInitials = (name: string) => {
  const words = name.split(/\s+/).filter(Boolean);
  return [words[0], ...words.slice(1).slice(-1)].map((word) => word?.charAt(0).toUpperCase()).join('');
};

const style = { flex: 'none', background: colors.primaryLight, color: colors.primary, fontWeight: 600 };

/** The Google picture of the signed-in user, or the initials when there is none or it can't be loaded. */
export const UserAvatar = ({ size }: { size: number }) => {
  const profile = useSelector(Selectors.profile);
  if (!profile) {
    return null;
  }

  const { email, name, picture } = profile;
  return (
    <Tooltip title={`${name} (${email})`} placement="bottomRight">
      <Avatar alt={name} size={size} src={picture || undefined} style={style}>
        {getInitials(name)}
      </Avatar>
    </Tooltip>
  );
};

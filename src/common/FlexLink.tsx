import React from 'react';
import { Link, useRoute } from 'wouter';
import styles from './FlexLink.module.css';

interface FlexLinkProps {
  'aria-label'?: string;
  children: React.ReactNode;
  className?: string;
  href: string;
  /** The back button skips the page with this link. */
  replace?: boolean;
  /** The link is highlighted on these pages, by default on the one that it opens. */
  route?: string;
  style?: React.CSSProperties;
}

/** Tells if there's a page of the app to go back to. */
export const isOpenedInApp = () => !!window.history.state?.inApp;

export const FlexLink = ({ className = '', route, ...props }: FlexLinkProps) => {
  const [isActive] = useRoute(route ?? props.href);
  return (
    <Link
      className={`${styles.link} ${isActive ? styles.active : ''} ${className}`}
      state={{ inApp: !props.replace || isOpenedInApp() }}
      {...props}
    />
  );
};

/** A line of a list, with the name on the left and the amount on the right. */
export const RoundedLink = ({ className = '', ...props }: FlexLinkProps) => (
  <FlexLink className={`${styles.rounded} ${className}`} {...props} />
);

import React from 'react';
import { Link, useRoute } from 'wouter';
import styles from './FlexLink.module.css';

interface FlexLinkProps {
  children: React.ReactNode;
  className?: string;
  href: string;
  /** The link is highlighted on these pages, by default on the one that it opens. */
  route?: string;
  style?: React.CSSProperties;
}

export const FlexLink = ({ children, className = '', href, route, style }: FlexLinkProps) => {
  const [isActive] = useRoute(route ?? href);
  return (
    <Link className={`${styles.link} ${isActive ? styles.active : ''} ${className}`} href={href} style={style}>
      {children}
    </Link>
  );
};

/** A line of a list, with the name on the left and the amount on the right. */
export const RoundedLink = ({ className = '', ...props }: FlexLinkProps) => (
  <FlexLink className={`${styles.rounded} ${className}`} {...props} />
);

import { useEffect, useState } from 'react';

const STEP_MS = 15 * 1000;

/** The time in milliseconds, for texts like "5 minutes ago". It's up to 15 seconds old. */
export const useNow = () => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), STEP_MS);
    return () => clearInterval(timer);
  }, []);

  return now;
};

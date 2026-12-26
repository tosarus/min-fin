/** Name of a test environment such as PPE, from APP_ENV. Production has none. */
export const getEnvironment = () => process.env.APP_ENV?.trim() || undefined;

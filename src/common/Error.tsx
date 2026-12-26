import React from 'react';
import { Alert } from 'antd';

export const Error = ({ error }: { error: Error }) => <Alert showIcon title={error.message} type="error" />;

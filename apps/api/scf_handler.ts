import serverless from 'serverless-http';
import app from './src/app';

export const main_handler = serverless(app);

// Nested catch-all entrypoint for /api/admin/reports/:id and
// /api/admin/reports/:id/moderate. Keep both actions in one Vercel function
// to stay within the Hobby plan's serverless-function limit.
import { createApp } from '../../../src/app.js';

const app = createApp();

export default app;

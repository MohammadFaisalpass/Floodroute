// Explicit Vercel entrypoint for POST /api/admin/reports/:id/moderate.
// Reuse the shared Express app for CORS, authentication and moderation logic.
import { createApp } from '../../../../src/app.js';

const app = createApp();

export default app;

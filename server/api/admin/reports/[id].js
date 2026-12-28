// Explicit Vercel entrypoint for DELETE /api/admin/reports/:id.
// Reuse the shared Express app for CORS, authentication and deletion logic.
import { createApp } from '../../../src/app.js';

const app = createApp();

export default app;

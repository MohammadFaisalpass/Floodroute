// Explicit Vercel entrypoint for PATCH /api/admin/simulations/:id.
// The shared Express app retains CORS, authentication, authorization and business logic.
import { createApp } from '../../../src/app.js';

const app = createApp();

export default app;

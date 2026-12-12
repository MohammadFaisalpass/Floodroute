// Explicit Vercel function for the Admin user collection endpoint.
// Keep authorization and business logic in the shared Express application.
import { createApp } from '../../src/app.js';

const app = createApp();

export default app;

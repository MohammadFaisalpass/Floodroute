import { checkDatabase, getServiceStatus } from '../services/health.service.js';

export function getHealth(req, res) {
  res.json(getServiceStatus());
}

export async function getDatabaseHealth(req, res) {
  res.json(await checkDatabase());
}

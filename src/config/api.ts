// Both local development and deployments connect to the hosted Django API.
const environment = (import.meta as any).env ?? {};
export const API_BASE_URL = (
  environment.VITE_API_BASE_URL?.trim() || 'https://api.navapacksolutions.com/api'
).replace(/\/+$/, '');

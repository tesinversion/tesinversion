// SEC pilot: disabled unless explicitly configured in Deploy Previews.
// Keep privileged credentials in Netlify server-side environment variables only.
import handler from '../../lib/sec-endpoint.mjs';
export default handler;
export const config = {
  path: '/api/sec-pilot',
  rateLimit: { windowLimit: 12, windowSize: 60, aggregateBy: ['ip', 'domain'] }
};

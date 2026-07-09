/* ============================================================
 * routes/$.tsx — "/*" — catch-all fallback.
 *
 * Any URL that doesn't match /docs/* or /edit/* lands here and
 * is redirected to the default document. In SPA mode the client
 * router handles all navigation, so this only fires on hard
 * refreshes or direct URL access to an unrecognised path.
 * ============================================================ */

import { redirect } from 'react-router';
import { DEFAULT_DOC_PATH } from '../../data/mock';

export async function loader() {
  return redirect(`/docs/${DEFAULT_DOC_PATH}`);
}

/* The loader always redirects; this renders only during the
   redirect transition. Also keeps the client chunk non-empty. */
export default function CatchAllRedirect() {
  return null;
}

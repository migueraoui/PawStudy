/**
 * Firebase web config for the « pawstudy0107 » project. These values are public
 * by design (they identify the project, they do not grant access): the
 * Firestore security rules in firestore.rules are what protect the data.
 */
const BASE_CONFIG = {
  apiKey: 'AIzaSyCcp4bzu6TH2R0iVWEehv5PNVlHuwYcm9c',
  authDomain: 'pawstudy0107.firebaseapp.com',
  projectId: 'pawstudy0107',
  storageBucket: 'pawstudy0107.firebasestorage.app',
  messagingSenderId: '919419441125',
  appId: '1:919419441125:web:c969d333122abbf09f290c',
};

/**
 * On Firebase Hosting, sign-in runs on the app's own domain so Safari's
 * tracking protection never blocks the Google redirect (Hosting serves
 * /__/auth/* there). Elsewhere (GitHub Pages, localhost) use the default.
 */
export function firebaseConfig(hostname = globalThis.location?.hostname ?? '') {
  const own = /(^|\.)pawstudy0107\.(web\.app|firebaseapp\.com)$/.test(hostname);
  return { ...BASE_CONFIG, authDomain: own ? hostname : BASE_CONFIG.authDomain };
}

// The public address of the game, used in share text and dare links from the Android app,
// this computer and the claude.ai page. A copy hosted on its own site links to itself instead.
// tools/publish-site.mjs updates what is there.
export const SHARE_URL = 'https://jahrab22-spec.github.io/cluck-stop/';

// The Firebase project that keeps friends and challenges. These values name the project and are meant to be public:
// what anyone may read or write is set by the security rules in firestore.rules. Empty: friends are off.
export const FIREBASE = {
  apiKey: 'AIzaSyDK0TGN25pXQ0dcbeBZCOo6vZG7g9CHPhk',
  authDomain: 'cluck-stop.firebaseapp.com',
  projectId: 'cluck-stop',
  storageBucket: 'cluck-stop.firebasestorage.app',
  messagingSenderId: '242533172524',
  appId: '1:242533172524:web:3017370d626a007b1f1889',
};

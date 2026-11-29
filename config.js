// config.js - réglages publics de l'appli « À décider » (v5, 24/11/2026).
// Ces valeurs ne sont pas secrètes : Firebase les prévoit pour être lues par la page,
// et l'adresse du script n'ouvre rien sans un code valide.
self.CONFIG_A_DECIDER = {
  // v9 (29/11/2026) : adresse du serveur OVH. Vide : la page parle encore au script Google (v8).
  api: 'https://paraphe-serveur.ap-lfi.fr/',
  script: 'https://script.google.com/macros/s/AKfycbyfJuit8f_1C9fO020FLjghhPZ8scuSBa24t5wVy2r3DpgRhA13WjWdM1l-vOMTURac7Q/exec',
  firebase: {
    apiKey: 'AIzaSyBdLg3EVpEpnGzImKGKjxhufMADA2U12ew',
    authDomain: 'a-decider.firebaseapp.com',
    projectId: 'a-decider',
    storageBucket: 'a-decider.firebasestorage.app',
    messagingSenderId: '854507280904',
    appId: '1:854507280904:web:ae4c04107f2246db060fbd',
  },
  vapid: 'BLR10Vtjeg7kjHJHtyQhdNUeaUvKgUUwAYY8rhWMUiha7rbmWjOuJy8iGSWBw0TNWsLaYt7GrY3noViOH9c3KAM',
};

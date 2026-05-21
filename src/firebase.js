import { initializeApp } from 'firebase/app'
import { getFirestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: 'AIzaSyCts6PLrsT1qzlCTuObkhYYVQkZ4GbSPLs',
  authDomain: 'sam-project-675de.firebaseapp.com',
  projectId: 'sam-project-675de',
  storageBucket: 'sam-project-675de.firebasestorage.app',
  messagingSenderId: '406396979919',
  appId: '1:406396979919:web:b2a3ddcb1dfb964f50c5ba',
}

const app = initializeApp(firebaseConfig)
export const db = getFirestore(app)

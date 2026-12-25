import {createRoot} from 'react-dom/client';
import './lib/i18n';
import App from './App.tsx';
import './index.css';
import { installChunkErrorRecovery } from './utils/safariLifecycle';

installChunkErrorRecovery();

createRoot(document.getElementById('root')!).render(<App />);

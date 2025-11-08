import './style.css';
import { Keyring } from './keyrings';
import { CryptoManager } from './crypto';
import { WebSocketManager } from './websocket';
import { ApiClient } from './api';
import { AuthManager } from './auth';
import { Router } from './routes';
import { Navbar } from './components/navbar';
import { RegisterPage } from './pages/register';
import { LoginPage } from './pages/login';
import { InboxPage } from './pages/inbox';
import { ComposePage } from './pages/compose';
import { SettingsPage } from './pages/settings';

class MxrianaApp {
    private keyring: Keyring;
    private crypto: CryptoManager;
    private api: ApiClient;
    private auth: AuthManager;
    private router: Router;
    private navbar: Navbar;
    private ws: WebSocketManager | null = null;

    constructor() {
        this.keyring = new Keyring();
        this.crypto = new CryptoManager();
        this.api = new ApiClient();
        this.auth = new AuthManager(this.api, this.keyring);
        this.router = new Router();

        const navContainer = document.createElement('div');
        navContainer.id = 'navbar-container';
        document.body.insertBefore(navContainer, document.body.firstChild);
        this.navbar = new Navbar(navContainer);

        this.init();
    }

    private async init() {
        await this.keyring.init();

        // Set API auth token if logged in
        if (this.auth.isAuthenticated()) {
            this.api.setAuthToken(this.auth.getToken());
            this.connectWebSocket();
        }

        // Update navbar
        this.navbar.setUser(this.auth.getUser());

        // Register routes
        this.registerRoutes();

        // Handle logout event
        window.addEventListener('logout', async () => {
            await this.handleLogout();
        });

        // Start router
        this.router.start();
    }

    private registerRoutes() {
        const app = document.getElementById('app');
        if (!app) return;

        // Public routes
        this.router.register('/', () => {
            if (this.auth.isAuthenticated()) {
                this.router.navigate('/inbox');
            } else {
                this.router.navigate('/login');
            }
        });

        this.router.register('/register', () => {
            if (this.auth.isAuthenticated()) {
                this.router.navigate('/inbox');
                return;
            }
            const page = new RegisterPage(app, this.auth, this.router);
            page.render();
        });

        this.router.register('/login', () => {
            if (this.auth.isAuthenticated()) {
                this.router.navigate('/inbox');
                return;
            }
            const page = new LoginPage(app, this.auth, this.router);
            page.render();
        });

        // Protected routes
        this.router.register('/inbox', () => {
            if (!this.auth.isAuthenticated()) {
                this.router.navigate('/login');
                return;
            }
            const page = new InboxPage(app, this.auth, this.api, this.crypto, this.keyring);
            page.render();
        });

        this.router.register('/compose', () => {
            if (!this.auth.isAuthenticated()) {
                this.router.navigate('/login');
                return;
            }
            const page = new ComposePage(app, this.auth, this.api, this.crypto, this.keyring, this.router);
            page.render();
        });

        this.router.register('/settings', () => {
            if (!this.auth.isAuthenticated()) {
                this.router.navigate('/login');
                return;
            }
            const page = new SettingsPage(app, this.auth, this.api, this.keyring);
            page.render();
        });
    }

    private connectWebSocket() {
        if (this.ws) return;

        const deviceId = this.keyring.getDeviceId();
        this.ws = new WebSocketManager(deviceId);

        this.ws.on('new_message', (data: any) => {
            console.log('New message notification:', data);

            // Show notification
            if ('Notification' in window && Notification.permission === 'granted') {
                new Notification('New Message', {
                    body: `From: ${data.from}`,
                    icon: '/favicon.ico'
                });
            }

            // Reload inbox if on inbox page
            if (this.router.getCurrentRoute() === '/inbox') {
                window.location.reload();
            }
        });

        this.ws.on('connected', (data: any) => {
            console.log('WebSocket connected:', data);
        });

        this.ws.connect();
    }

    private async handleLogout() {
        if (this.ws) {
            this.ws.disconnect();
            this.ws = null;
        }

        await this.auth.logout();
        this.api.setAuthToken(null);
        this.navbar.setUser(null);
        this.router.navigate('/login');
    }
}

// Initialize app
new MxrianaApp();

// Request notification permission
if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
}
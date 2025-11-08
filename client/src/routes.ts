export class Router {
    private routes: Map<string, () => void> = new Map();
    private currentRoute: string = '/';

    constructor() {
        window.addEventListener('popstate', () => this.handleRoute());

        // Handle link clicks
        document.addEventListener('click', (e) => {
            const target = e.target as HTMLElement;
            const link = target.closest('a[data-link]');
            if (link) {
                e.preventDefault();
                const href = link.getAttribute('href');
                if (href) {
                    this.navigate(href);
                }
            }
        });
    }

    register(path: string, handler: () => void) {
        this.routes.set(path, handler);
    }

    navigate(path: string) {
        window.history.pushState({}, '', path);
        this.handleRoute();
    }

    private handleRoute() {
        const path = window.location.pathname;
        this.currentRoute = path;

        const handler = this.routes.get(path);
        if (handler) {
            handler();
        } else {
            // Default to 404 or home
            const home = this.routes.get('/');
            if (home) home();
        }
    }

    start() {
        this.handleRoute();
    }

    getCurrentRoute(): string {
        return this.currentRoute;
    }
}
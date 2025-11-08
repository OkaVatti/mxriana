export class ApiClient {
    private baseUrl: string;
    private authToken: string | null = null;

    constructor(baseUrl: string = '/api') {
        this.baseUrl = baseUrl;
    }

    setAuthToken(token: string | null) {
        this.authToken = token;
    }

    async register(data: any): Promise<any> {
        return this.post('/register', data);
    }

    async login(data: any): Promise<any> {
        return this.post('/login', data);
    }

    async logout(token: string): Promise<any> {
        const oldToken = this.authToken;
        this.authToken = token;
        const result = await this.post('/logout', {});
        this.authToken = oldToken;
        return result;
    }

    async getProfile(): Promise<any> {
        return this.get('/user/profile');
    }

    async updateSettings(data: any): Promise<any> {
        return this.put('/user/settings', data);
    }

    async sendMessage(envelope: any): Promise<any> {
        return this.post('/send', envelope);
    }

    async getInbox(since?: number, limit?: number): Promise<any> {
        const params = new URLSearchParams();
        if (since) params.append('since', since.toString());
        if (limit) params.append('limit', limit.toString());
        const query = params.toString();
        return this.get(`/inbox${query ? '?' + query : ''}`);
    }

    async getMessage(msgId: string): Promise<string> {
        const response = await fetch(`${this.baseUrl}/message/${msgId}`, {
            headers: this.getHeaders()
        });
        if (!response.ok) {
            throw new Error(`Failed to get message: ${response.statusText}`);
        }
        return await response.text();
    }

    async uploadChunk(chunk: Uint8Array): Promise<any> {
        const response = await fetch(`${this.baseUrl}/upload-chunk`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/octet-stream',
                ...this.getAuthHeader()
            },
            body: chunk.buffer as ArrayBuffer
        });

        if (!response.ok) {
            throw new Error(`Upload failed: ${response.statusText}`);
        }

        return await response.json();
    }

    async getChunk(hash: string): Promise<Uint8Array> {
        const response = await fetch(`${this.baseUrl}/chunk/${hash}`, {
            headers: this.getHeaders()
        });
        if (!response.ok) {
            throw new Error(`Failed to get chunk: ${response.statusText}`);
        }
        const buffer = await response.arrayBuffer();
        return new Uint8Array(buffer);
    }

    async deleteMessage(msgId: string): Promise<any> {
        const response = await fetch(`${this.baseUrl}/message/${msgId}`, {
            method: 'DELETE',
            headers: this.getHeaders()
        });

        if (!response.ok) {
            throw new Error(`Delete failed: ${response.statusText}`);
        }

        return await response.json();
    }

    private async get(path: string): Promise<any> {
        const response = await fetch(`${this.baseUrl}${path}`, {
            headers: this.getHeaders()
        });
        if (!response.ok) {
            throw new Error(`GET request failed: ${response.statusText}`);
        }
        return await response.json();
    }

    private async post(path: string, data: any): Promise<any> {
        const response = await fetch(`${this.baseUrl}${path}`, {
            method: 'POST',
            headers: this.getHeaders(),
            body: JSON.stringify(data)
        });

        if (!response.ok) {
            throw new Error(`POST request failed: ${response.statusText}`);
        }

        return await response.json();
    }

    private async put(path: string, data: any): Promise<any> {
        const response = await fetch(`${this.baseUrl}${path}`, {
            method: 'PUT',
            headers: this.getHeaders(),
            body: JSON.stringify(data)
        });

        if (!response.ok) {
            throw new Error(`PUT request failed: ${response.statusText}`);
        }

        return await response.json();
    }

    private getHeaders(): HeadersInit {
        const headers: HeadersInit = {
            'Content-Type': 'application/json'
        };

        if (this.authToken) {
            headers['Authorization'] = `Bearer ${this.authToken}`;
        }

        return headers;
    }

    private getAuthHeader(): HeadersInit {
        if (this.authToken) {
            return { 'Authorization': `Bearer ${this.authToken}` };
        }
        return {};
    }
}
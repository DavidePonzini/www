import { act, render, waitFor } from '@testing-library/react';
import useAuth, { AuthProvider } from './useAuth';

const originalFetch = global.fetch;
const session = { username: 'alice', is_admin: true, success: true };
const response = (status, data) => ({ status, ok: status === 200, json: async () => data });
let auth;

function Probe() {
    auth = useAuth();
    return null;
}

beforeEach(() => {
    auth = undefined;
    global.fetch = jest.fn().mockResolvedValueOnce(response(200, session));
    render(<AuthProvider><Probe /></AuthProvider>);
    expect(auth).toBeUndefined();
    return waitFor(() => expect(auth?.userInfo).toEqual({ username: 'alice', isAdmin: true }));
});

afterEach(() => { global.fetch = originalFetch; });

test('concurrent 401s share a refresh and retry once each', async () => {
    fetch.mockResolvedValueOnce(response(401)).mockResolvedValueOnce(response(401))
        .mockResolvedValueOnce(response(200, session)).mockResolvedValue(response(200, 'ok'));
    expect(await Promise.all([auth.apiRequest('/a'), auth.apiRequest('/b')])).toEqual(['ok', 'ok']);
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
        '/api/auth/refresh', '/a', '/b', '/api/auth/refresh', '/a', '/b',
    ]);
});

test('logout waits for refresh and discards stale results', async () => {
    let finish;
    fetch.mockResolvedValueOnce(response(401))
        .mockReturnValueOnce(new Promise(resolve => { finish = resolve; }))
        .mockResolvedValueOnce(response(200));
    const request = auth.apiRequest('/private');
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(3));
    await act(async () => {
        const logout = auth.logout();
        expect(auth.logout()).toBe(logout);
        expect(fetch).toHaveBeenCalledTimes(3);
        finish(response(200, session));
        await expect(request).rejects.toThrow('Session changed');
        await logout;
    });
    expect(auth.isLoggedIn).toBe(false);
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
        '/api/auth/refresh', '/private', '/api/auth/refresh', '/api/auth/logout',
    ]);
});

test('failed logout keeps the current session available to retry', async () => {
    fetch.mockResolvedValueOnce(response(500));
    await expect(auth.logout()).rejects.toThrow('500');
    expect(auth.isLoggedIn).toBe(true);
});

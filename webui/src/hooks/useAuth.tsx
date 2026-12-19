import { language } from '../authLanguage';
import type { PropsWithChildren } from 'react';
import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef, Fragment } from 'react';

type UserInfo = {
    username: string;
    isAdmin: boolean;
};

type ApiRequestOptions = {
    stream?: boolean;
};

type AuthContextValue = {
    isLoggedIn: boolean;
    userInfo: UserInfo | null;
    loadingUser: boolean;
    saveTokens: (data: SessionResponse) => void;
    logout: () => Promise<void>;
    apiRequest: <T = any>(endpoint: string, method?: string, body?: unknown, options?: ApiRequestOptions) => Promise<T | ReadableStream<Uint8Array>>;
};

const AuthContext = createContext<AuthContextValue | null>(null);
const MAX_REQUEST_SIZE = 1024 * 1024 * 20; // 20 MB

class RequestSizeError extends Error {
    size: number;
    maxSize: number;

    constructor(size: number, maxSize: number) {
        super('Request size exceeds the maximum limit.');
        this.size = size;
        this.maxSize = maxSize;
    }
}

class HttpError extends Error {
    status: number;

    constructor(status: number) {
        super(`HTTP error ${status}`);
        this.status = status;
    }
}

type SessionResponse = { success: boolean; username: string; is_admin: boolean };

function AuthProvider({ children }: PropsWithChildren) {
    // undefined means the initial session check is still running.
    const [userInfo, setUserInfo] = useState<UserInfo | null | undefined>(undefined);
    const sessionVersion = useRef(0);
    const version = sessionVersion.current;
    const pendingRefresh = useRef<Promise<SessionResponse | null> | null>(null);
    const pendingLogout = useRef<Promise<void> | null>(null);

    const changeSession = useCallback((data: SessionResponse | null) => {
        sessionVersion.current += 1;
        setUserInfo(data ? { username: data.username, isAdmin: data.is_admin } : null);
    }, []);

    const refresh = useCallback(() => {
        if (!pendingRefresh.current) {
            pendingRefresh.current = fetch('/api/auth/refresh', {
                method: 'POST', credentials: 'include',
            }).then(async response => {
                if (response.status === 401 || response.status === 422) return null;
                if (!response.ok) throw new HttpError(response.status);
                const data = await response.json();
                return data.success ? data : null;
            }).finally(() => { pendingRefresh.current = null; });
        }
        return pendingRefresh.current;
    }, []);

    useEffect(() => {
        let active = true;
        refresh().catch(() => null).then(data => {
            if (active) changeSession(data);
        });
        return () => { active = false; };
    }, [refresh, changeSession]);

    const logout = useCallback(() => {
        if (!pendingLogout.current) {
            pendingLogout.current = (async () => {
                await pendingRefresh.current?.catch(() => {});
                const response = await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
                if (!response.ok) throw new HttpError(response.status);
                changeSession(null);
            })().finally(() => { pendingLogout.current = null; });
        }
        return pendingLogout.current;
    }, [changeSession]);

    const apiRequest = useCallback<AuthContextValue['apiRequest']>(async (
        endpoint, method = 'GET', body = null, { stream = false } = {},
    ) => {
        function checkSession() {
            if (version !== sessionVersion.current || pendingLogout.current) {
                throw new Error('Session changed.');
            }
        }

        checkSession();
        const content = body ? JSON.stringify(body) : null;
        if (content && content.length > MAX_REQUEST_SIZE) throw new RequestSizeError(content.length, MAX_REQUEST_SIZE);
        const send = () => fetch(endpoint, {
            method, credentials: 'include', body: content,
            headers: { 'Content-Type': 'application/json', 'X-Language': language },
        });
        let response = await send();
        checkSession();
        if (response.status === 401 && userInfo) {
            const data = await refresh();
            checkSession();
            if (!data || data.username !== userInfo.username) {
                changeSession(null);
                throw new Error('Session expired.');
            }
            if (data.is_admin !== userInfo.isAdmin) {
                setUserInfo({ username: data.username, isAdmin: data.is_admin });
            }
            response = await send();
            checkSession();
        }
        if (!response.ok) throw new HttpError(response.status);
        if (stream && !response.body) throw new Error('Streaming not supported.');
        const result = stream ? response.body : await response.json();
        checkSession();
        return result;
    }, [version, userInfo, refresh, changeSession]);

    const value = useMemo(() => ({
        isLoggedIn: !!userInfo, userInfo, loadingUser: userInfo === undefined,
        saveTokens: changeSession, logout, apiRequest,
    }), [userInfo, changeSession, logout, apiRequest]);

    return (
        <AuthContext.Provider value={value}>
            {userInfo !== undefined && <Fragment key={version}>{children}</Fragment>}
        </AuthContext.Provider>
    );
}

function useAuth() {
    const context = useContext(AuthContext);
    if (!context) throw new Error('useAuth must be used inside <AuthProvider>.');
    return context;
}

export { AuthProvider, useAuth, RequestSizeError };
export default useAuth;

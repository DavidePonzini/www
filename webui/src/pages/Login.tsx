import { language, tr } from '../authLanguage';
import type { ChangeEvent, FormEvent } from 'react';
import { useState } from 'react';
import useAuth from '../hooks/useAuth';
import AuthShell from '../components/AuthShell';

function Login() {
    const { saveTokens } = useAuth();

    const [usernameInput, setUsernameInput] = useState('');
    const [usernameError, setUsernameError] = useState('');
    const [isUsernameValid, setIsUsernameValid] = useState(false);

    const [passwordInput, setPasswordInput] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [passwordError, setPasswordError] = useState('');
    const [isPasswordValid, setIsPasswordValid] = useState(false);

    const [error, setError] = useState('');
    const [remember, setRemember] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    function checkUsername(username: string) {
        setUsernameInput(username);

        if (!username) {
            setIsUsernameValid(false);
            setUsernameError(tr('Please enter a username.', 'Inserisci il nome utente.'));
            return;
        }

        setIsUsernameValid(true);
        setUsernameError('');
        return true;
    }

    function checkPassword(password: string) {
        setPasswordInput(password);

        if (!password) {
            setIsPasswordValid(false);
            setPasswordError(tr('Please enter a password.', 'Inserisci la password.'));
            return;
        }

        setIsPasswordValid(true);
        setPasswordError('');
        return true;
    }

    async function handleLogin(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (submitting) return;

        const hasUsername = usernameInput.trim();
        const hasPassword = passwordInput.trim();

        if (!hasUsername || !hasPassword) {
            setError(tr('Please fill in both fields.', 'Compila entrambi i campi.'));
            return;
        }

        setSubmitting(true);
        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: {
                    'X-Language': language,
                    'Content-Type': 'application/json'
                },
                credentials: 'include',
                body: JSON.stringify({ username: usernameInput, password: passwordInput, remember_me: remember })
            });

            const data = await response.json();

            if (data.success) {
                setError('');
                saveTokens(data);
            } else {
                setError(data.message || tr('Login failed', 'Accesso non riuscito'));
            }
        } catch (error) {
            setError(tr('Could not connect to the server.', 'Connessione al server non riuscita.'));
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <AuthShell
            title={tr('Sign in', 'Accedi')}
            alternateHref="/register"
            alternateLabel={tr("Don't have an account? Register", 'Non hai un account? Registrati')}
            feedback={error ? (
                <div className="alert alert-danger" role="alert">
                    {error}
                </div>
            ) : null}
        >
            <form onSubmit={handleLogin} noValidate>
                <div className="form-outline mb-4">
                    <label className="form-label" htmlFor="login-username">
                        {tr('Username', 'Nome utente')}
                    </label>
                    <input
                        type="text"
                        id="login-username"
                        className={`form-control form-control-lg ${usernameError ? 'is-invalid' : ''}`}
                        autoComplete="username"
                        value={usernameInput}
                        onChange={(event: ChangeEvent<HTMLInputElement>) => checkUsername(event.currentTarget.value)}
                        autoFocus={true}
                    />
                    {usernameError && (
                        <div className="invalid-feedback">
                            {usernameError}
                        </div>
                    )}
                </div>

                <div className="form-outline mb-4">
                    <label className="form-label" htmlFor="login-password">
                        Password
                    </label>

                    <div className="input-group">
                        <input
                            type={showPassword ? 'text' : 'password'}
                            id="login-password"
                            className={`form-control form-control-lg pe-5 ${passwordError ? 'is-invalid' : ''}`}
                            autoComplete="current-password"
                            value={passwordInput}
                            onChange={(event: ChangeEvent<HTMLInputElement>) => checkPassword(event.currentTarget.value)}
                        />
                        <div
                            className="input-group-text"
                            style={{ cursor: 'pointer' }}
                        >
                            <i
                                className={`fas ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}
                                onClick={() => setShowPassword(!showPassword)}
                                aria-label={showPassword ? tr('Hide password', 'Nascondi password') : tr('Show password', 'Mostra password')}
                                style={{ width: '1.5rem' }}
                            ></i>
                        </div>
                        {passwordError && (
                            <div className="invalid-feedback">
                                {passwordError}
                            </div>
                        )}
                    </div>
                </div>

                <label className="form-check mb-3">
                    <input className="form-check-input" type="checkbox" checked={remember}
                        onChange={event => setRemember(event.target.checked)} />
                    {tr('Remember me', 'Ricordami')}
                </label>
                <div className="pt-1 mb-4">
                    <button
                        className="btn btn-primary btn-lg btn-block w-100"
                        type="submit"
                        disabled={submitting || !isUsernameValid || !isPasswordValid}
                    >
                        {tr('Login', 'Accedi')}
                    </button>
                </div>
            </form>
        </AuthShell>
    );
}

export default Login;

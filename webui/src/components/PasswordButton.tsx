import { useState, type FormEvent } from 'react';
import { Modal } from 'react-bootstrap';
import { tr } from '../authLanguage';
import useAuth from '../hooks/useAuth';

export default function PasswordButton({ username }: { username?: string }) {
    const { apiRequest } = useAuth();
    const [open, setOpen] = useState(false);
    const [pending, setPending] = useState(false);
    const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);
    const label = username ? tr('Reset password', 'Reimposta password') : tr('Change password', 'Cambia password');

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (pending) return;
        const form = new FormData(event.currentTarget);
        const password = form.get('new_password');
        if (password !== form.get('confirm')) {
            setResult({ success: false, message: tr('Passwords do not match.', 'Le password non coincidono.') });
            return;
        }
        setPending(true);
        try {
            const response = await apiRequest(username ? '/api/auth/admin/change-password' : '/api/auth/change-password',
                'POST', { username, old_password: form.get('old_password'), new_password: password });
            setResult(response);
        } catch {
            setResult({ success: false, message: tr('Password update failed.', 'Aggiornamento non riuscito.') });
        } finally {
            setPending(false);
        }
    }

    return (
        <>
            <button type="button" className={username ? 'btn btn-outline-primary btn-sm' : 'btn btn-outline-light mx-1'}
                onClick={() => { setResult(null); setOpen(true); }}>{label}</button>
            <Modal show={open} onHide={() => !pending && setOpen(false)} centered>
                <Modal.Header closeButton>
                    <Modal.Title>{label} {username}</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    {result && <p role="alert" className={result.success ? 'text-success' : 'text-danger'}>{result.message}</p>}
                    {!result?.success && (
                        <form onSubmit={submit}>
                            {!username && (
                                <label className="d-block mb-3">{tr('Current password', 'Password attuale')}
                                    <input className="form-control" type="password" autoComplete="current-password" name="old_password" required />
                                </label>
                            )}
                            <label className="d-block mb-3">{tr('New password', 'Nuova password')}
                                <input className="form-control" type="password" autoComplete="new-password" name="new_password" required />
                            </label>
                            <label className="d-block mb-3">{tr('Confirm password', 'Conferma password')}
                                <input className="form-control" type="password" autoComplete="new-password" name="confirm" required />
                            </label>
                            <button type="submit" className="btn btn-primary" disabled={pending}>{label}</button>
                        </form>
                    )}
                </Modal.Body>
            </Modal>
        </>
    );
}

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import Login from './Login';
import useAuth from '../hooks/useAuth';

jest.mock('../hooks/useAuth');
jest.mock('../components/AuthShell', () => ({ children, feedback }) => <>{feedback}{children}</>);

const originalFetch = global.fetch;
afterEach(() => { global.fetch = originalFetch; });

test('remember me is opt-in and login cannot be submitted twice while pending', async () => {
    const saveTokens = jest.fn();
    useAuth.mockReturnValue({ saveTokens });
    let finish;
    global.fetch = jest.fn(() => new Promise(resolve => { finish = resolve; }));
    render(<Login />);
    const remember = screen.getByRole('checkbox', { name: 'Remember me' });
    expect(remember.checked).toBe(false);
    fireEvent.click(remember);
    fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'alice' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } });
    const button = screen.getByRole('button', { name: 'Login' });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetch.mock.calls[0][1].body).remember_me).toBe(true);
    const session = { success: true, username: 'alice', is_admin: false };
    finish({ json: async () => session });
    await waitFor(() => expect(saveTokens).toHaveBeenCalledWith(session));
});

from unittest.mock import patch

import pytest

from server import create_app
from server.db import auth


def test_short_secret_rejected(monkeypatch):
    monkeypatch.setenv('JWT_SECRET_KEY', 'short')
    with pytest.raises(RuntimeError, match='JWT_SECRET_KEY'):
        create_app()


@pytest.mark.parametrize('remember', [True, False, 'true'])
def test_cookie_lifetime_and_events(client, remember):
    info = {'username': 'alice', 'is_admin': False}
    with patch('server.db.auth.can_login', return_value=True), \
         patch('server.db.users.get_info', return_value=info), \
         patch('server.db.auth.log_event') as event:
        response = client.post('/auth/login', json={
            'username': 'alice', 'password': 'secret', 'remember_me': remember,
        })
        assert response.json == {'success': True, **info}
        event.assert_called_once_with('alice', 'LOGIN')
        access = client.get_cookie('access_token_cookie', path='/api')
        refresh = client.get_cookie('refresh_token_cookie', path='/api/auth/refresh')
        assert access.http_only and access.max_age is None
        assert refresh.http_only and refresh.max_age == (604800 if remember is True else None)
        # Flask test requests omit the /api prefix normally stripped by nginx.
        client.set_cookie('refresh_token_cookie', refresh.value)
        assert client.post('/auth/refresh').json == response.json
        client.set_cookie('access_token_cookie', access.value)
        assert client.post('/auth/logout').json['success']
        event.assert_called_with('alice', 'LOGOUT')
        assert not client.get_cookie('refresh_token_cookie', path='/api/auth/refresh')
        assert not client.get_cookie('access_token_cookie', path='/api')


def test_failed_login_italian(client):
    with patch('server.db.auth.can_login', return_value=False):
        response = client.post('/auth/login', headers={'X-Language': 'it'},
                               json={'username': 'alice', 'password': 'wrong'})
    assert not response.json['success']
    assert 'Accesso' in response.json['message']
    assert 'Set-Cookie' not in response.headers


def test_password_change(authenticated_client):
    with patch('server.db.auth.can_login', side_effect=[False, True]) as verify, \
         patch('server.db.auth.change_password', return_value=True) as update:
        for expected in [False, True]:
            response = authenticated_client.post('/auth/change-password', json={
                'old_password': 'old', 'new_password': 'new',
            })
            assert response.json['success'] is expected
        verify.assert_called_with('alice', 'old')
        update.assert_called_once_with('alice', 'new')


def test_admin_reset(authenticated_client):
    with patch('server.db.users.is_admin', side_effect=[False, True]), \
         patch('server.db.auth.change_password', return_value=True) as update:
        for expected in [False, True]:
            response = authenticated_client.post('/auth/admin/change-password', json={
                'username': 'bob', 'new_password': 'new',
            })
            assert response.json['success'] is expected
        update.assert_called_once_with('bob', 'new')


def test_long_password_and_legacy_hashes():
    prefix = 'é' * 36
    hashed = auth._hash_password(prefix + 'x')
    assert auth._compare_hashed_password(prefix + 'x', hashed)
    assert not auth._compare_hashed_password(prefix + 'y', hashed)
    assert auth._compare_hashed_password(prefix + 'x', auth._hash_password(prefix))

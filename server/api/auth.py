'''This module handles authentication-related endpoints for the API.'''

from jwt.exceptions import InvalidTokenError
from flask_jwt_extended.exceptions import JWTExtendedException
from flask import Blueprint, request, current_app
from flask_jwt_extended import (
    create_access_token,
    decode_token,
    create_refresh_token,
    jwt_required,
    get_jwt_identity,
    set_access_cookies,
    set_refresh_cookies,
    unset_jwt_cookies,
)
from datetime import timedelta

from server import db
from .util import responses

bp = Blueprint('auth', __name__)


REFRESH_LIFETIME = timedelta(days=7)


def result(success, english, italian):
    language = request.headers.get('X-Language') or request.accept_languages.best_match(['en', 'it'])
    return responses.response(success, message=italian if language == 'it' else english)


def fields(*names):
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return None
    if all(isinstance(data.get(key), str) and data[key] for key in names):
        return data
    return None


def invalid_login():
    return result(False, 'Cannot login. Please check your username and password.',
                  'Accesso non riuscito. Controlla nome utente e password.')


def log_event(username, event):
    try:
        db.auth.log_event(username, event)
    except Exception:
        current_app.logger.exception('Could not record authentication event')


def session_response(username, *, remember=None):
    info = db.users.get_info(username)
    if not info:
        return invalid_login()
    resp = responses.response(True, **info)
    token = create_access_token(identity=username, expires_delta=timedelta(minutes=15))
    set_access_cookies(resp, token)
    if remember is not None:
        refresh_token = create_refresh_token(identity=username, expires_delta=REFRESH_LIFETIME)
        max_age = int(REFRESH_LIFETIME.total_seconds()) if remember else None
        set_refresh_cookies(resp, refresh_token, max_age=max_age)
        log_event(username, 'LOGIN')
    return resp


@bp.post('/login')
def login():
    data = fields('username', 'password')
    if not data or not db.auth.can_login(data['username'], data['password']):
        return invalid_login()

    return session_response(data['username'], remember=data.get('remember_me') is True)


@bp.post('/refresh')
@jwt_required(refresh=True)
def refresh():
    return session_response(get_jwt_identity())


@bp.post('/logout')
def logout():
    # An expired access cookie can still identify the logout for the audit log.
    token = request.cookies.get(current_app.config['JWT_ACCESS_COOKIE_NAME'])
    if token:
        try:
            claims = decode_token(token, allow_expired=True)
        except (InvalidTokenError, JWTExtendedException):
            pass
        else:
            if claims['type'] == 'access':
                log_event(claims['sub'], 'LOGOUT')
    resp = responses.response(True)
    unset_jwt_cookies(resp)
    return resp


@bp.post('/register')
def register():
    data = fields('username', 'password')
    if data and db.auth.user_exists(data['username']):
        return result(False, 'Username already exists. Please choose a different username.',
                      'Nome utente già in uso. Scegline un altro.')
    if not data or not db.auth.register_user(data['username'], data['password']):
        return result(False, 'Registration failed. Please try again.', 'Registrazione non riuscita. Riprova.')
    return responses.response(True)


@bp.post('/change-password')
@jwt_required()
def change_password():
    username = get_jwt_identity()
    data = fields('old_password', 'new_password')
    if not data or not db.auth.can_login(username, data['old_password']):
        return result(False, 'Old password is incorrect.', 'La password attuale non è corretta.')
    return update_password(username, data['new_password'])


@bp.post('/admin/change-password')
@jwt_required()
def admin_change_password():
    if not db.users.is_admin(get_jwt_identity()):
        return result(False, 'You do not have permission to perform this action.', 'Operazione non autorizzata.')
    data = fields('username', 'new_password')
    if not data:
        return result(False, 'Username and new password are required.', 'Inserisci nome utente e nuova password.')
    return update_password(data['username'], data['new_password'])


def update_password(username, password):
    if not db.auth.change_password(username, password):
        return result(False, 'User does not exist.', 'Utente inesistente.')
    return result(True, 'Password reset successfully.', 'Password aggiornata.')

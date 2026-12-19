from dav_tools import database
from ._connection import db, SCHEMA

import bcrypt
import hashlib


def _hash_password(password: str) -> str:
    '''Hash a password using bcrypt'''
    encoded = password.encode('utf-8')
    if len(encoded) > 72:
        encoded = hashlib.sha256(encoded).hexdigest().encode('ascii')
        return 'bcrypt-sha256:' + bcrypt.hashpw(encoded, bcrypt.gensalt()).decode('utf-8')
    return bcrypt.hashpw(encoded, bcrypt.gensalt()).decode('utf-8')

def _compare_hashed_password(password: str, hashed: str) -> bool:
    '''Compare a password with a hashed password'''
    encoded = password.encode('utf-8')
    if hashed.startswith('bcrypt-sha256:'):
        encoded = hashlib.sha256(encoded).hexdigest().encode('ascii')
        hashed = hashed.removeprefix('bcrypt-sha256:')
    elif len(encoded) > 72:
        # Preserve verification of legacy bcrypt hashes made with truncation.
        encoded = encoded[:72]
    return bcrypt.checkpw(encoded, hashed.encode('utf-8'))

def user_exists(username: str) -> bool:
    '''Check if a user exists in the database'''

    query = database.sql.SQL('''
        SELECT 1
        FROM {schema}.users
        WHERE username = {username}
    ''').format(
        schema=database.sql.Identifier(SCHEMA),
        username=database.sql.Placeholder('username')
    )
    
    result = db.execute_and_fetch(query, {
        'username': username
    })

    return len(result) > 0

def register_user(username: str, password: str, *, is_admin: bool = False) -> bool:
    '''Register a new user'''

    if user_exists(username):
        return False

    hashed_password = _hash_password(password)

    db.insert(SCHEMA, 'users', {
        'username': username,
        'password_hash': hashed_password,
        'is_admin': is_admin
    })

    return True

def delete_user(username: str) -> None:
    '''Delete a user'''

    query = database.sql.SQL('''
        DELETE FROM {schema}.users
        WHERE username = {username}
    ''').format(
        schema=database.sql.Identifier(SCHEMA),
        username=database.sql.Placeholder('username')
    )

    db.execute(query, {
        'username': username
    })

def can_login(username: str, password: str) -> bool:
    '''Check if a user can log in with the given credentials'''

    query = database.sql.SQL('''
        SELECT password_hash
        FROM
            {schema}.users
        WHERE
            username = {username} AND is_active
    ''').format(
        schema=database.sql.Identifier(SCHEMA),
        username=database.sql.Placeholder('username')
    )

    result = db.execute_and_fetch(query, {
        'username': username
    })

    if not result:
        return False
    
    stored_hash = result[0][0]
    return _compare_hashed_password(password, stored_hash)


def change_password(username: str, new_password: str) -> bool:
    '''Change the password for a user'''

    if not user_exists(username):
        return False

    hashed_new_password = _hash_password(new_password)

    query = database.sql.SQL('''
        UPDATE {schema}.users
        SET password_hash = {new_password}
        WHERE username = {username}
    ''').format(
        schema=database.sql.Identifier(SCHEMA),
        new_password=database.sql.Placeholder('new_password'),
        username=database.sql.Placeholder('username')
    )

    db.execute(query, {
        'new_password': hashed_new_password,
        'username': username
    })

    return True

def log_event(username: str, event: str) -> None:
    db.insert(SCHEMA, 'auth_events', {'username': username, 'event': event})

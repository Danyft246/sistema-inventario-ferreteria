from pydantic import BaseModel, Field

from .common import Input, Password, Username


class Login(BaseModel):
    username: str = Field(min_length=1, max_length=60)
    password: str = Field(min_length=1, max_length=128)


class Credentials(BaseModel):
    password: Password
    confirmation: Password


class PasswordChange(Credentials):
    current_password: str = Field(min_length=1, max_length=128)


class Person(Input):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)


class ProfileChange(Person):
    version: int = Field(gt=0)


class EmployeeInput(Person, Credentials):
    username: Username


class EmployeePatch(Input):
    version: int = Field(gt=0)
    first_name: str | None = Field(default=None, min_length=1, max_length=100)
    last_name: str | None = Field(default=None, min_length=1, max_length=100)
    username: Username | None = None
    active: bool | None = None

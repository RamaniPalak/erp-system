"""
Central place for all environment-driven configuration.
Keeping this separate means no other file ever calls os.getenv() directly -
if we need a new setting later, it goes here and only here.
"""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    DATABASE_URL: str
    CORS_ORIGINS: str = "http://localhost:5173"

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]


# Import `settings` from this module anywhere you need config values.
settings = Settings()

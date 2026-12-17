import json
from typing import Annotated
from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "Controle Financeiro Pessoal"
    DATABASE_URL: str = "sqlite:///./finance.db"
    SECRET_KEY: str = "dev-secret-change-me"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7

    # Annotated + NoDecode: desabilita o JSON-decode do pydantic-settings
    # para este campo, permitindo que o field_validator receba a string crua
    # e faça o split por vírgula (ex: "url1,url2,url3").
    CORS_ORIGINS: Annotated[list[str], NoDecode] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, v):
        if isinstance(v, str):
            # Tenta JSON primeiro: ["url1","url2"]
            try:
                parsed = json.loads(v)
                if isinstance(parsed, list):
                    return parsed
            except (json.JSONDecodeError, TypeError):
                pass
            # Fallback: lista separada por vírgula
            return [s.strip() for s in v.split(",") if s.strip()]
        return v


settings = Settings()